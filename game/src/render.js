// Canvas renderer: hand-drawn terrain, distinct class silhouettes, move /
// attack / threat overlays, initiative turn-order bar, forecast panel,
// campaign map, drafting cards, title art and all HUD. No image assets.
import { CLASSES, ENEMIES, BOSSES, STATUSES, RELICS } from "./data-classes.js";
import { TERRAIN, CAMPAIGN, COLS, ROWS, LORE } from "./data-maps.js";
import { terrainAt, tileChar, unitAt, alive, reachable, rangeTiles, threatTiles, forecast, currentUnit, effectiveMove, effectiveRange } from "./engine.js";

export const BOARD = { x: 16, y: 66, tile: 50 };
export const W = 1280, H = 720;
const GOLD = "#e8b34b", PARCH = "#e8dfc8", DIM = "#b9ac8d", PANEL = "rgba(18,23,38,0.92)", INK = "#101623";
export function tileCenter(x, y) { return { px: BOARD.x + x * BOARD.tile + 25, py: BOARD.y + y * BOARD.tile + 25 }; }
function rr(c, x, y, w, h, r) { c.beginPath(); c.roundRect(x, y, w, h, r); }
function panel(c, x, y, w, h, fill = PANEL, stroke = "rgba(232,179,75,0.45)") {
  rr(c, x, y, w, h, 10); c.fillStyle = fill; c.fill(); c.strokeStyle = stroke; c.lineWidth = 1.5; c.stroke();
}
function text(c, s, x, y, size = 16, color = PARCH, align = "left", bold = false, font = "Georgia") {
  c.fillStyle = color; c.font = (bold ? "bold " : "") + size + "px " + font + ", serif";
  c.textAlign = align; c.textBaseline = "middle"; c.fillText(String(s), x, y);
}
function wrap(c, s, x, y, maxW, size = 15, color = PARCH, lh = 20, align = "left") {
  c.font = size + "px Georgia, serif";
  const tx = align === "center" ? x + maxW / 2 : x;
  const words = String(s).split(" "); let line = "", yy = y;
  for (const w of words) {
    if (c.measureText(line + " " + w).width > maxW && line) { text(c, line, tx, yy, size, color, align); line = w; yy += lh; }
    else line = line ? line + " " + w : w;
  }
  if (line) text(c, line, tx, yy, size, color, align);
  return yy + lh;
}
function pseudo(x, y, n) { let h = (x * 374761393 + y * 668265263 + n * 2246822519) >>> 0; h = (h ^ (h >> 13)) >>> 0; return ((h * 1274126177) >>> 0) / 4294967296; }
export function button(G, c, id, x, y, w, h, label, opts = {}) {
  const hover = G.mouse.x >= x && G.mouse.x <= x + w && G.mouse.y >= y && G.mouse.y <= y + h;
  const dis = opts.disabled;
  rr(c, x, y, w, h, 8);
  c.fillStyle = dis ? "rgba(60,64,78,0.85)" : hover ? (opts.color || "#8a2f3a") : (opts.fill || "rgba(38,48,74,0.95)");
  c.fill(); c.strokeStyle = hover && !dis ? GOLD : "rgba(232,179,75,0.55)"; c.lineWidth = hover ? 2.5 : 1.5; c.stroke();
  text(c, label, x + w / 2, y + h / 2 - (opts.sub ? 9 : 0), opts.size || 17, dis ? "#8a8fa3" : "#fff6e0", "center", true);
  if (opts.sub) text(c, opts.sub, x + w / 2, y + h / 2 + 14, 12, DIM, "center");
  if (!dis) G.buttons.push({ id, x, y, w, h, data: opts.data });
  return hover;
}
// ---------- terrain ----------
function drawTile(c, B, x, y, time) {
  const px = BOARD.x + x * 50, py = BOARD.y + y * 50, ch = B.rows[y][x], t = TERRAIN[ch];
  const checker = (x + y) % 2 === 0;
  c.fillStyle = checker ? t.color : t.dark; c.fillRect(px, py, 50, 50);
  // ground texture flecks
  c.fillStyle = "rgba(0,0,0,0.13)";
  for (let i = 0; i < 3; i++) c.fillRect(px + 5 + pseudo(x, y, i) * 40, py + 5 + pseudo(y, x, i + 3) * 40, 3, 2);
  c.save(); c.translate(px, py);
  if (ch === "F") {
    for (const [tx, ty, s] of [[13,30,1],[27,22,1.25],[38,34,0.9]]) {
      c.fillStyle = "#4a3520"; c.fillRect(tx - 2, ty, 4, 9);
      c.fillStyle = "#173d24"; c.beginPath(); c.moveTo(tx, ty - 20 * s); c.lineTo(tx - 10 * s, ty + 2); c.lineTo(tx + 10 * s, ty + 2); c.fill();
      c.fillStyle = "#256b3c"; c.beginPath(); c.moveTo(tx, ty - 20 * s); c.lineTo(tx - 6 * s, ty - 4); c.lineTo(tx + 6 * s, ty - 4); c.fill();
    }
  } else if (ch === "H") {
    c.strokeStyle = "rgba(60,48,24,0.7)"; c.lineWidth = 3;
    c.beginPath(); c.arc(25, 38, 17, Math.PI, 0); c.stroke();
    c.beginPath(); c.arc(25, 38, 10, Math.PI, 0); c.stroke();
    text(c, "▲", 25, 14, 15, "#e8d9a8", "center", true);
  } else if (ch === "~") {
    c.strokeStyle = "rgba(180,225,255,0.75)"; c.lineWidth = 2.5;
    for (let r = 0; r < 3; r++) { c.beginPath();
      for (let i = 0; i <= 4; i++) c.lineTo(4 + i * 11, 13 + r * 13 + Math.sin(time / 500 + x + i) * 2.5);
      c.stroke(); }
  } else if (ch === "#") {
    c.fillStyle = "#565b66"; c.beginPath(); c.moveTo(4, 44); c.lineTo(25, 6); c.lineTo(46, 44); c.fill();
    c.fillStyle = "#e8ecf2"; c.beginPath(); c.moveTo(18, 19); c.lineTo(25, 6); c.lineTo(32, 19); c.lineTo(27, 23); c.lineTo(23, 19); c.fill();
  } else if (ch === "T" || ch === "G") {
    c.fillStyle = ch === "G" ? "#6e2731" : "#665e50"; c.fillRect(7, 14, 36, 30);
    c.fillStyle = ch === "G" ? "#8a2f3a" : "#857b69";
    for (let i = 0; i < 4; i++) c.fillRect(7 + i * 10, 7, 7, 9);
    c.fillStyle = "#2b2118"; c.fillRect(20, 28, 10, 16);
    if (ch === "G") text(c, "⚑", 25, 20, 17, GOLD, "center", true);
  } else if (ch === "M") {
    c.strokeStyle = "#2e4a3a"; c.lineWidth = 2.5;
    for (const rx of [12, 22, 33, 41]) { c.beginPath(); c.moveTo(rx, 44); c.lineTo(rx + 3, 22); c.stroke(); }
    c.fillStyle = "rgba(160,220,190,0.35)"; c.beginPath(); c.ellipse(25, 36, 15, 6, 0, 0, 7); c.fill();
  } else if (ch === "S") {
    c.fillStyle = "#d9c98f"; c.fillRect(11, 38, 28, 6); c.fillRect(15, 14, 5, 24); c.fillRect(30, 14, 5, 24); c.fillRect(10, 8, 30, 7);
    text(c, "☀", 25, 27, 18, "#fff3b0", "center", true);
  } else if (ch === "B") {
    c.fillStyle = "#2b5f8a"; c.fillRect(0, 0, 50, 9); c.fillRect(0, 41, 50, 9);
    c.fillStyle = "#9a7448"; c.fillRect(0, 10, 50, 30);
    c.strokeStyle = "#6e5436"; c.lineWidth = 2;
    for (let i = 1; i < 5; i++) { c.beginPath(); c.moveTo(i * 10, 10); c.lineTo(i * 10, 40); c.stroke(); }
  } else if (ch === "L") {
    c.strokeStyle = "#ffb74d"; c.lineWidth = 2.5;
    c.beginPath(); c.moveTo(4, 34); c.lineTo(18, 24); c.lineTo(30, 32); c.lineTo(46, 18); c.stroke();
    c.fillStyle = "#ffcc80"; c.beginPath(); c.arc(15 + pseudo(x,y,9) * 20, 16, 3.5, 0, 7); c.fill();
  } else if (ch === "V") {
    c.fillStyle = "#c9b18c"; c.fillRect(12, 24, 26, 18);
    c.fillStyle = "#8a4a32"; c.beginPath(); c.moveTo(8, 25); c.lineTo(25, 10); c.lineTo(42, 25); c.fill();
    c.fillStyle = "#ffe9a8"; c.fillRect(21, 30, 7, 8);
  } else if (ch === "X") {
    text(c, "»»", 25, 25, 24, "#b2ebf2", "center", true);
  } else if (ch === "=") {
    c.fillStyle = "rgba(255,246,220,0.25)";
    for (let i = 0; i < 4; i++) c.beginPath(), c.ellipse(9 + i * 12, 16 + (i % 2) * 18, 5, 3.5, 0, 0, 7), c.fill();
  }
  c.restore();
  c.strokeStyle = "rgba(10,14,22,0.35)"; c.lineWidth = 1; c.strokeRect(px + 0.5, py + 0.5, 49, 49);
}
// ---------- units: distinct silhouettes per class ----------
export function drawUnitFigure(c, u, cx, cy, s = 1, time = 0) {
  const bob = Math.sin(time / 420 + u.bob) * 1.6 * s;
  cy += bob;
  c.save(); c.translate(cx, cy); c.scale(s * (u.facing || 1), s);
  // shadow + side ring
  c.fillStyle = "rgba(0,0,0,0.35)"; c.beginPath(); c.ellipse(0, 19, 16, 5.5, 0, 0, 7); c.fill();
  // cloak / body
  const grad = c.createLinearGradient(0, -18, 0, 20);
  grad.addColorStop(0, u.color); grad.addColorStop(1, u.dark || "#333");
  c.fillStyle = grad;
  c.beginPath(); c.moveTo(0, -13); c.lineTo(13, 18); c.lineTo(5, 15); c.lineTo(0, 19); c.lineTo(-6, 15); c.lineTo(-13, 18); c.closePath(); c.fill();
  c.strokeStyle = "rgba(0,0,0,0.45)"; c.lineWidth = 1.4; c.stroke();
  // belt / chest emblem
  c.fillStyle = "rgba(255,246,220,0.9)"; c.fillRect(-7, 4, 14, 3);
  // head + helm/hood
  c.fillStyle = "#e8c39a"; c.beginPath(); c.arc(0, -16, 7.5, 0, 7); c.fill();
  const cls = u.cls;
  c.fillStyle = u.dark || "#333";
  if (cls === "knight" || cls === "boneknight" || cls === "hollow") {
    c.fillStyle = cls === "hollow" ? "#1a1a22" : "#c9ced6";
    c.beginPath(); c.arc(0, -17, 8.5, Math.PI, 0); c.fill(); c.fillRect(-8.5, -17, 17, 4);
    c.fillStyle = cls === "hollow" ? "#ff5252" : GOLD; c.fillRect(-1.5, -29, 3, 9); // plume
    if (cls === "hollow") { c.strokeStyle = "#e8dfc8"; c.lineWidth = 2.5;
      c.beginPath(); c.moveTo(-8, -22); c.lineTo(-15, -30); c.moveTo(8, -22); c.lineTo(15, -30); c.stroke(); }
  } else if (["mage","witch","hexer","cultist","miremother","druid"].includes(cls)) {
    c.beginPath(); c.moveTo(-10, -15); c.lineTo(1, -31); c.lineTo(10, -15); c.fill();
    c.fillRect(-11, -16, 22, 3.5);
  } else if (["archer","gloomarcher","rogue","imp","wraith"].includes(cls)) {
    c.beginPath(); c.arc(0, -16, 9, Math.PI * 0.95, Math.PI * 2.05); c.fill();
    c.lineTo(9, -8); c.lineTo(-9, -8); c.fill();
  } else if (["brute","ogre","boar","hound","ashwolf"].includes(cls)) {
    c.fillStyle = u.color;
    c.beginPath(); c.moveTo(-9, -20); c.lineTo(-13, -29); c.lineTo(-4, -23); c.moveTo(9, -20); c.lineTo(13, -29); c.lineTo(4, -23); c.fill();
  } else { c.beginPath(); c.arc(0, -17, 8.5, Math.PI, 0); c.fill(); }
  // eyes
  c.fillStyle = u.side === "foe" ? "#ff3d3d" : "#26314a";
  c.fillRect(1.5, -17, 2.4, 2.4); c.fillRect(-4.5, -17, 2.4, 2.4);
  // weapon by class (right hand)
  c.strokeStyle = "#e8ecf2"; c.lineWidth = 3; c.lineCap = "round";
  const W2 = (x1,y1,x2,y2,col,w=3) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(x1,y1); c.lineTo(x2,y2); c.stroke(); };
  if (["knight","boneknight","hollow"].includes(cls)) { W2(11,2,22,-14,"#e8ecf2",3.5); W2(8,-3,15,3,GOLD,3);
    c.fillStyle = u.side === "hero" ? "#7a2f3a" : "#2b2b36"; c.beginPath(); c.moveTo(-11,-4); c.lineTo(-20,-4); c.lineTo(-19,10); c.lineTo(-15,15); c.lineTo(-11,10); c.fill();
    text(c, "⚑", -15.5, 4, 11, GOLD, "center", true); }
  else if (["archer","gloomarcher","engineer"].includes(cls)) { c.strokeStyle = "#7a5230"; c.lineWidth = 3;
    c.beginPath(); c.arc(15, -2, 15, -1.2, 1.2); c.stroke(); W2(20,-15,20,11,"#e8dfc8",1.4); W2(8,-2,24,-2,"#c9a86a",2); }
  else if (["mage","witch","hexer","cultist","druid","cleric","mender","miremother"].includes(cls)) {
    W2(11,12,16,-20,"#6e4a2a",3.5);
    c.fillStyle = cls === "cleric" || cls === "mender" ? "#ffe9a8" : u.color;
    c.beginPath(); c.arc(16, -23, 5.5, 0, 7); c.fill();
    c.fillStyle = "rgba(255,255,255,0.75)"; c.beginPath(); c.arc(14.5, -25, 2, 0, 7); c.fill(); }
  else if (cls === "rogue" || cls === "imp") { W2(11,4,20,-4,"#e8ecf2",3); W2(-11,4,-19,-2,"#e8ecf2",3); }
  else if (cls === "lancer") { W2(8,14,24,-22,"#c9a86a",3.5); c.fillStyle = "#6ec6ff";
    c.beginPath(); c.moveTo(24,-22); c.lineTo(17,-18); c.lineTo(23,-13); c.fill(); }
  else if (["brute","ogre"].includes(cls)) { W2(12,4,23,-12,"#6e4a2a",6); }
  else if (["hound","boar","ashwolf"].includes(cls)) { c.fillStyle = "#fff";
    c.beginPath(); c.moveTo(2,-9); c.lineTo(5,-4); c.lineTo(8,-9); c.fill(); }
  c.restore();
}
function drawUnitOnBoard(G, c, B, u, time) {
  const { px, py } = tileCenter(u.x, u.y);
  const isCurrent = currentUnit(B)?.id === u.id;
  if (isCurrent) {
    c.strokeStyle = GOLD; c.lineWidth = 3.5;
    c.beginPath(); c.arc(px, py + 2, 22 + Math.sin(time / 180) * 2.5, 0, 7); c.stroke();
    text(c, "▼", px, py - 36, 17, GOLD, "center", true);
  }
  c.strokeStyle = u.side === "hero" ? "rgba(232,179,75,0.95)" : "rgba(255,82,82,0.95)";
  c.lineWidth = 2.5; c.beginPath(); c.ellipse(px, py + 19, 17, 6, 0, 0, 7); c.stroke();
  const scale = u.boss ? 1.28 : 1;
  if (u.flash > 0) { c.fillStyle = "rgba(255,255,255,0.55)"; c.beginPath(); c.arc(px, py, 23, 0, 7); c.fill(); }
  drawUnitFigure(c, u, px, py + 1, scale, time);
  // glyph badge + level
  c.fillStyle = u.side === "hero" ? "#26314a" : "#4a1f24";
  rr(c, px - 24, py - 27, 17, 17, 4); c.fill(); c.strokeStyle = u.color; c.lineWidth = 1.5; c.stroke();
  text(c, u.glyph, px - 15.5, py - 18, 12, "#fff6e0", "center", true);
  if (u.level > 1) text(c, "Lv" + u.level, px + 17, py - 19, 10.5, GOLD, "center", true);
  // HP bar with numbers
  const pct = Math.max(0, u.hp / u.maxhp);
  c.fillStyle = "rgba(8,10,16,0.85)"; rr(c, px - 21, py + 21, 42, 10, 3); c.fill();
  c.fillStyle = pct > 0.5 ? "#7fd069" : pct > 0.25 ? "#ffb74d" : "#ff5252";
  if (pct > 0) { rr(c, px - 20, py + 22, 40 * pct, 8, 3); c.fill(); }
  text(c, u.hp + "/" + u.maxhp, px, py + 26.5, 9.5, "#fff", "center", true);
  // status icons
  const sts = Object.keys(u.statuses);
  sts.slice(0, 4).forEach((s, i) => text(c, STATUSES[s].icon, px + 12 + i * 11, py - 30, 11, STATUSES[s].color, "center", true));
  if (u.side === "hero" && u.acted && !isCurrent) { c.fillStyle = "rgba(10,14,22,0.35)"; c.fillRect(BOARD.x + u.x * 50, BOARD.y + u.y * 50, 50, 50); }
}
// ---------- turn order bar ----------
function drawTurnOrder(G, c, B, time) {
  panel(c, 8, 6, 1264, 54, "rgba(14,18,30,0.95)");
  text(c, "⚑ THORNBANNER", 22, 24, 19, GOLD, "left", true);
  text(c, B.mapName + "  ·  Round " + B.round + (B.mode === "endless" ? "  ·  Wave " + (B.wave + 1) : ""), 22, 46, 13.5, DIM);
  text(c, "TURN ORDER →", 330, 33, 13, DIM, "left", true);
  const cur = currentUnit(B);
  const upcoming = [];
  for (let i = B.turnIdx; i < B.order.length && upcoming.length < 14; i++) {
    const u = B.units.find((x) => x.id === B.order[i]);
    if (u && u.hp > 0 && !u.escaped) upcoming.push(u);
  }
  // wrap into next round preview
  if (upcoming.length < 10) for (const id of B.order) {
    if (upcoming.length >= 12) break;
    const u = B.units.find((x) => x.id === id);
    if (u && u.hp > 0 && !u.escaped && !upcoming.includes(u)) upcoming.push(u);
  }
  upcoming.slice(0, 13).forEach((u, i) => {
    const x = 440 + i * 62, isCur = cur && u.id === cur.id;
    rr(c, x, isCur ? 9 : 13, 54, isCur ? 48 : 42, 8);
    c.fillStyle = u.side === "hero" ? "rgba(38,58,38,0.95)" : "rgba(74,31,36,0.95)"; c.fill();
    c.strokeStyle = isCur ? GOLD : u.side === "hero" ? "#7fd069" : "#ff8a80"; c.lineWidth = isCur ? 3.5 : 1.6; c.stroke();
    drawUnitFigure(c, { ...u, facing: 1, bob: 0 }, x + 16, isCur ? 34 : 35, 0.52, 0);
    text(c, u.glyph, x + 40, 24, 15, "#fff6e0", "center", true);
    text(c, u.hp + "", x + 40, 43, 11.5, u.hp <= u.maxhp * 0.3 ? "#ff8a80" : "#cfe8c9", "center", true);
    if (isCur) text(c, "NOW", x + 27, 52, 9.5, GOLD, "center", true);
  });
}
// ---------- right panel ----------
function drawUnitCard(G, c, B, u, x, y, w) {
  panel(c, x, y, w, 196);
  const cls = CLASSES[u.cls] || ENEMIES[u.cls] || BOSSES[u.cls];
  drawUnitFigure(c, { ...u, facing: 1 }, x + 52, y + 62, 1.55, G.time);
  text(c, u.name, x + 104, y + 28, 23, u.side === "hero" ? "#fff6e0" : "#ffc9c9", "left", true);
  text(c, (cls.name || "") + "  ·  Lv " + u.level + (u.boss ? "  ·  BOSS" : "") + "  ·  " + u.weapon, x + 104, y + 52, 15, GOLD);
  wrap(c, u.desc, x + 104, y + 74, w - 118, 13.5, DIM, 17);
  const pct = Math.max(0, u.hp / u.maxhp);
  c.fillStyle = "rgba(8,10,16,0.9)"; rr(c, x + 104, y + 102, w - 122, 17, 5); c.fill();
  c.fillStyle = pct > 0.5 ? "#7fd069" : pct > 0.25 ? "#ffb74d" : "#ff5252";
  if (pct > 0) { rr(c, x + 105, y + 103, (w - 124) * pct, 15, 5); c.fill(); }
  text(c, "HP " + u.hp + " / " + u.maxhp, x + 104 + (w - 122) / 2, y + 111, 13.5, "#fff", "center", true);
  const [lo, hi] = effectiveRange(B, u);
  const stats = [["ATK", u.atk], ["MAG", u.mag], ["DEF", u.def], ["RES", u.res], ["SPD", u.spd], ["MOVE", effectiveMove(B, u)], ["RANGE", lo + "-" + hi], ["CRIT", u.crit + "%"]];
  stats.forEach(([k, v], i) => {
    const sx = x + 18 + (i % 4) * ((w - 36) / 4), sy = y + 140 + Math.floor(i / 4) * 27;
    text(c, k, sx, sy, 12, DIM, "left", true);
    text(c, v, sx + 52, sy, 16, "#fff6e0", "left", true);
  });
  const sts = Object.entries(u.statuses);
  if (sts.length) text(c, sts.map(([s, t]) => STATUSES[s].icon + " " + STATUSES[s].name + " " + t).join("   "), x + 18, y + 186, 13, "#ffd54f");
  else text(c, "Terrain: " + terrainAt(B, u.x, u.y).name + " — " + terrainAt(B, u.x, u.y).desc, x + 18, y + 186, 13, DIM);
}
function drawForecast(G, c, B, att, def, ability) {
  const x = 728, y = 438, w = 536;
  panel(c, x, y, w, 118, "rgba(46,26,30,0.95)", "rgba(255,138,128,0.6)");
  const f = forecast(B, att, def, ability);
  text(c, "⚔ FORECAST — " + att.name + " → " + def.name + (ability ? " · " + ability.name : ""), x + 16, y + 22, 16.5, "#ffc9c9", "left", true);
  text(c, "Damage  " + f.dmg + (f.dmg >= def.hp ? "  ☠ LETHAL" : ""), x + 16, y + 50, 19, "#fff6e0", "left", true);
  text(c, "Hit  " + f.hit + "%", x + 248, y + 50, 19, "#fff6e0", "left", true);
  text(c, "Crit  " + f.crit + "%", x + 356, y + 50, 19, "#ffd54f", "left", true);
  text(c, "Counter  " + (f.counter ? "YES" : "no"), x + 452, y + 50, 15, f.counter ? "#ff8a80" : DIM, "left", true);
  const why = [...f.notes, terrainAt(B, def.x, def.y).name + " terrain", f.magic ? "magic vs RES " + def.res : "physical vs DEF " + def.def].join(" · ");
  wrap(c, "Why: " + why + ".  Click the target again to strike, right-click / Esc to cancel.", x + 16, y + 78, w - 32, 13.5, DIM, 18);
}
function drawBattle(G, c) {
  const B = G.B, time = G.time;
  // backdrop
  const bg = c.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, "#1b2438"); bg.addColorStop(1, "#0d1119");
  c.fillStyle = bg; c.fillRect(0, 0, W, H);
  drawTurnOrder(G, c, B, time);
  const cur = currentUnit(B);
  const heroTurn = cur && cur.side === "hero" && !G.busy;
  // board frame + tiles
  c.fillStyle = "#0a0e16"; rr(c, BOARD.x - 6, BOARD.y - 6, COLS * 50 + 12, ROWS * 50 + 12, 10); c.fill();
  c.strokeStyle = "rgba(232,179,75,0.6)"; c.lineWidth = 2; c.stroke();
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) drawTile(c, B, x, y, time);
  // threat overlay (enemy danger zone)
  if (G.showThreat) {
    c.fillStyle = "rgba(255,112,67,0.20)";
    const seen = new Set();
    for (const foe of alive(B, "foe")) for (const t of threatTiles(B, foe)) {
      const k = t.x + "," + t.y; if (seen.has(k)) continue; seen.add(k);
      c.fillRect(BOARD.x + t.x * 50 + 2, BOARD.y + t.y * 50 + 2, 46, 46);
    }
    text(c, "ENEMY THREAT ZONE", BOARD.x + 8, BOARD.y + 14, 13, "#ffab91", "left", true);
  }
  // move / attack / ability overlays for the active hero
  if (heroTurn && cur) {
    if (!cur.moved || G.mode === "move") {
      for (const t of reachable(B, cur).tiles) {
        if (t.x === cur.x && t.y === cur.y) continue;
        c.fillStyle = "rgba(66,165,245,0.30)"; c.fillRect(BOARD.x + t.x * 50 + 2, BOARD.y + t.y * 50 + 2, 46, 46);
        c.fillStyle = "rgba(187,222,251,0.85)"; c.beginPath(); c.arc(BOARD.x + t.x * 50 + 25, BOARD.y + t.y * 50 + 25, 3.5, 0, 7); c.fill();
        c.strokeStyle = "rgba(144,202,249,0.9)"; c.lineWidth = 1.6; c.strokeRect(BOARD.x + t.x * 50 + 2.5, BOARD.y + t.y * 50 + 2.5, 45, 45);
      }
    }
    const ability = G.pendingAbility;
    const range = ability ? ability.range : effectiveRange(B, cur);
    if (!cur.acted || ability) {
      for (const t of rangeTiles(B, cur, range)) {
        const occ = unitAt(B, t.x, t.y);
        const isTarget = ability
          ? (ability.target === "ally" ? occ?.side === "hero" : ability.target === "tile" ? true : ability.target === "self" ? t.x === cur.x && t.y === cur.y : occ?.side === "foe")
          : occ?.side === "foe";
        c.fillStyle = isTarget ? "rgba(255,60,60,0.45)" : ability ? "rgba(186,104,200,0.28)" : "rgba(255,90,90,0.22)";
        c.fillRect(BOARD.x + t.x * 50 + 7, BOARD.y + t.y * 50 + 7, 36, 36);
        if (isTarget) { c.strokeStyle = "#ff5252"; c.lineWidth = 2.5; c.strokeRect(BOARD.x + t.x * 50 + 4.5, BOARD.y + t.y * 50 + 4.5, 41, 41);
          text(c, "◎", BOARD.x + t.x * 50 + 25, BOARD.y + t.y * 50 + 12, 15, "#fff", "center", true); }
      }
    }
    if (G.pathPreview?.length > 1) {
      c.strokeStyle = "#fff6e0"; c.lineWidth = 3.5; c.setLineDash([7, 6]); c.beginPath();
      G.pathPreview.forEach((p, i) => { const { px, py } = tileCenter(p.x, p.y); i ? c.lineTo(px, py) : c.moveTo(px, py); });
      c.stroke(); c.setLineDash([]);
    }
  }
  // hover / keyboard cursor
  const hov = G.hover;
  if (hov) { c.strokeStyle = "#fff6e0"; c.lineWidth = 3; c.strokeRect(BOARD.x + hov.x * 50 + 2, BOARD.y + hov.y * 50 + 2, 46, 46); }
  // units sorted by row for overlap
  for (const u of alive(B).slice().sort((a, b) => a.y - b.y)) drawUnitOnBoard(G, c, B, u, time);
  // objective banner over board bottom-left
  panel(c, BOARD.x, BOARD.y + ROWS * 50 - 34, 470, 30, "rgba(10,14,22,0.82)", "rgba(232,179,75,0.35)");
  text(c, "🎯 " + B.objText + (B.objective === "defend" ? "  (round " + Math.min(B.round, B.defendRounds) + "/" + B.defendRounds + ")" : "") +
    (B.objective === "escape" ? "  (" + B.escaped + "/3 escaped)" : ""), BOARD.x + 12, BOARD.y + ROWS * 50 - 19, 14.5, "#ffe9a8", "left", true);
  // right column: objective + counts, unit card, abilities/forecast, log
  panel(c, 728, 66, 536, 58);
  text(c, "🎯 " + B.objText, 744, 86, 17, "#ffe9a8", "left", true);
  text(c, "Heroes " + alive(B, "hero").length + "  ·  Foes " + alive(B, "foe").length + "  ·  Gold +" + B.goldEarned + "  ·  Kills " + B.kills +
    "  ·  " + (cur ? (cur.side === "hero" ? "Your move: " + cur.name : "Enemy: " + cur.name) : ""), 744, 110, 14.5, DIM);
  const focus = G.focusUnit && G.focusUnit.hp > 0 ? G.focusUnit : cur;
  if (focus) drawUnitCard(G, c, B, focus, 728, 132, 536);
  // abilities row
  const ay = 336;
  if (cur && cur.side === "hero") {
    const cls = CLASSES[cur.cls];
    button(G, c, "attack", 728, ay, 168, 54, "⚔ Attack", { sub: "range " + effectiveRange(B, cur).join("-") + " · click foe", disabled: cur.acted, color: "#8a2f3a" });
    cls.abilities.forEach((ab, i) => {
      const cd = cur.cds[ab.id] || 0;
      button(G, c, "ability", 904 + i * 182, ay, 174, 54, ab.icon + " " + ab.name,
        { sub: cd ? "cooldown " + cd : ab.desc.slice(0, 34) + "…", disabled: cur.acted || cd > 0, data: ab, color: "#4a2d7a" });
    });
    text(c, G.pendingAbility ? "Choose a target for " + G.pendingAbility.name + " (purple/red tiles) — Esc cancels."
      : cur.moved && !cur.acted ? "Moved. Now attack, use an ability, or Wait."
      : "Blue tiles = move (" + effectiveMove(B, cur) + ") · red = attack range · then strike.", 728, ay + 72, 14.5, "#cfe8ff");
  } else if (cur) {
    panel(c, 728, ay, 536, 54, "rgba(74,31,36,0.9)", "rgba(255,138,128,0.5)");
    text(c, "Enemy turn — " + cur.name + " is acting… watch the turn order above.", 744, ay + 27, 16, "#ffc9c9");
  }
  if (G.forecast && cur && cur.side === "hero") drawForecast(G, c, B, cur, G.forecast, G.pendingAbility);
  else {
    panel(c, 728, 438, 536, 118);
    text(c, "BATTLE LOG", 744, 458, 14, GOLD, "left", true);
    B.log.slice(0, 4).forEach((l, i) => text(c, "· " + l.text, 744, 482 + i * 19, 13.5, l.color));
  }
  // bottom action bar
  panel(c, 16, 578, 700, 126);
  const canAct = heroTurn;
  button(G, c, "wait", 32, 594, 150, 52, "⏳ Wait", { sub: "Space · end turn", disabled: !canAct });
  button(G, c, "undo", 192, 594, 150, 52, "↩ Undo Move", { sub: "before acting", disabled: !canAct || !G.undoPos });
  button(G, c, "threat", 352, 594, 170, 52, G.showThreat ? "🔥 Threat ON" : "🔥 Threat", { sub: "T · enemy danger" });
  button(G, c, "help", 532, 594, 80, 52, "? Help", { sub: "H" });
  button(G, c, "flee", 622, 594, 80, 52, "Menu", { sub: "Esc" });
  const hovTerr = hov ? terrainAt(B, hov.x, hov.y) : null;
  const hovUnit = hov ? unitAt(B, hov.x, hov.y) : null;
  text(c, hov ? ("Cursor " + (hov.x + 1) + "," + (hov.y + 1) + " · " + hovTerr.name + " — " + hovTerr.desc +
    (hovUnit ? "  ·  " + hovUnit.name + " HP " + hovUnit.hp + "/" + hovUnit.maxhp : "")) : "Hover the grid to inspect terrain and units.",
    32, 668, 14.5, DIM);
  text(c, "Keys: WASD/arrows cursor · Enter confirm · Tab inspect next · 1/2 abilities · Space wait · T threat · M mute" + (G.muted ? " (muted)" : ""), 32, 690, 13, "#8a9bb5");
  // relics strip right-bottom
  panel(c, 728, 566, 536, 138);
  text(c, "RELICS  ·  Gold " + G.meta.gold + (G.meta.permadeath ? "  ·  ☠ PERMADEATH" : ""), 744, 586, 14, GOLD, "left", true);
  if (!G.meta.relics.length) text(c, "No relics yet — win battles and draft them between fights.", 744, 612, 14, DIM);
  G.meta.relics.slice(0, 8).forEach((id, i) => {
    const r = RELICS.find((x) => x.id === id);
    const rx = 744 + (i % 4) * 130, ry = 606 + Math.floor(i / 4) * 44;
    rr(c, rx, ry, 122, 38, 7); c.fillStyle = "rgba(58,44,20,0.9)"; c.fill(); c.strokeStyle = "rgba(232,179,75,0.6)"; c.stroke();
    text(c, r.icon + " " + r.name, rx + 61, ry + 19, 11.5, "#ffe9a8", "center", true);
  });
  drawFx(G, c);
  if (B.result) drawResult(G, c);
}
function drawResult(G, c) {
  const B = G.B, win = B.result === "win";
  c.fillStyle = "rgba(6,8,14,0.72)"; c.fillRect(0, 0, W, H);
  panel(c, 340, 150, 600, 400, "rgba(18,23,38,0.97)", win ? GOLD : "#ff5252");
  text(c, win ? "⚑ VICTORY" : "☠ DEFEAT", 640, 215, 54, win ? GOLD : "#ff8a80", "center", true);
  wrap(c, B.resultText, 380, 268, 520, 18, PARCH, 24, "center");
  text(c, "Rounds " + B.round + "   ·   Kills " + B.kills + "   ·   Gold earned +" + B.goldEarned, 640, 330, 18, "#ffe9a8", "center", true);
  const fallen = B.units.filter((u) => u.side === "hero" && u.hp <= 0 && !u.escaped).map((u) => u.name);
  text(c, fallen.length ? "Fallen: " + fallen.join(", ") + (G.meta.permadeath ? " (permadeath — gone)" : " (they recover, scarred)") : "The whole squad stands.", 640, 364, 15, DIM, "center");
  if (win) button(G, c, "draft", 470, 400, 340, 58, "✦ Draft Rewards →", { sub: "recruit · upgrade · relic", size: 20 });
  else button(G, c, "retry", 470, 400, 340, 58, "↻ Try Again", { sub: "same map, wiser banner", size: 20 });
  button(G, c, "tomenu", 510, 472, 260, 46, "Campaign Map", {});
}
export function drawFx(G, c) {
  for (const p of G.particles) {
    c.globalAlpha = Math.max(0, p.life / p.maxLife);
    c.fillStyle = p.color; c.beginPath(); c.arc(p.x, p.y, p.r, 0, 7); c.fill();
  }
  c.globalAlpha = 1;
  for (const f of G.floaters) {
    c.globalAlpha = Math.min(1, f.life / 30);
    text(c, f.text, f.x, f.y, f.size || 20, f.color, "center", true);
  }
  c.globalAlpha = 1;
}
// ---------- title / campaign / draft / help ----------
function drawBackdrop(G, c) {
  const sky = c.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, "#141c30"); sky.addColorStop(0.55, "#3a2f3f"); sky.addColorStop(0.78, "#8a4a32"); sky.addColorStop(1, "#1c2418");
  c.fillStyle = sky; c.fillRect(0, 0, W, H);
  // sun + mountains + vale hills + pine silhouettes
  c.fillStyle = "#f4c46a"; c.beginPath(); c.arc(1010, 190, 58, 0, 7); c.fill();
  c.fillStyle = "rgba(244,196,106,0.25)"; c.beginPath(); c.arc(1010, 190, 92, 0, 7); c.fill();
  c.fillStyle = "#2b3350"; c.beginPath(); c.moveTo(0, 430);
  for (const [x, y] of [[140,300],[280,410],[430,270],[590,400],[760,300],[920,420],[1080,320],[1280,430]]) c.lineTo(x, y);
  c.lineTo(1280, 720); c.lineTo(0, 720); c.fill();
  c.fillStyle = "#22331f"; c.beginPath(); c.moveTo(0, 540);
  for (let x = 0; x <= 1280; x += 80) c.lineTo(x, 520 + Math.sin(x / 140) * 34);
  c.lineTo(1280, 720); c.lineTo(0, 720); c.fill();
  for (let i = 0; i < 26; i++) {
    const x = pseudo(i, 3, 1) * 1280, y = 545 + pseudo(i, 7, 2) * 130, s = 0.7 + pseudo(i, 9, 3);
    c.fillStyle = "#14240f"; c.beginPath(); c.moveTo(x, y - 46 * s); c.lineTo(x - 15 * s, y); c.lineTo(x + 15 * s, y); c.fill();
  }
  // the thornbanner itself
  const bx = 150, by = 560;
  c.strokeStyle = "#0e0c0a"; c.lineWidth = 7; c.beginPath(); c.moveTo(bx, by); c.lineTo(bx, by - 300); c.stroke();
  const wave = Math.sin(G.time / 380) * 10;
  c.fillStyle = "#7a1f2b"; c.beginPath(); c.moveTo(bx, by - 300);
  c.quadraticCurveTo(bx + 95, by - 292 + wave, bx + 185, by - 268 + wave);
  c.quadraticCurveTo(bx + 95, by - 238 + wave, bx, by - 222); c.fill();
  c.strokeStyle = GOLD; c.lineWidth = 3; c.stroke();
  text(c, "⚑", bx + 62, by - 262 + wave / 2, 44, GOLD, "center", true);
}
function drawTitle(G, c) {
  drawBackdrop(G, c);
  text(c, "THORNBANNER", 700, 118, 82, "#fff6e0", "center", true);
  text(c, "A S H E S   O F   T H E   V A L E", 700, 168, 26, GOLD, "center", true);
  wrap(c, "Turn-based tactics: eight classes, living terrain, flanking, abilities and an initiative order you can plan around. Seven campaign maps, a boss who eats banners — then skirmish, daily and endless modes.",
    320, 208, 760, 17, "#e8dfc8", 23, "center");
  // hero line-up silhouettes
  const showcase = ["knight","archer","mage","cleric","rogue","lancer","druid","engineer"];
  showcase.forEach((cls, i) => {
    const base = CLASSES[cls];
    drawUnitFigure(c, { cls, color: base.color, dark: base.dark, side: "hero", facing: 1, bob: i }, 405 + i * 82, 330, 1.35, G.time);
    text(c, base.name, 405 + i * 82, 372, 12.5, DIM, "center", true);
  });
  const bx = 520, bw = 360;
  button(G, c, "campaign", bx, 402, bw, 56, "⚔  Campaign — 7 Maps + Boss", { size: 20 });
  button(G, c, "skirmish", bx, 466, bw, 48, "♞  Skirmish (seeded)", {});
  button(G, c, "daily", bx - 185, 522, 175, 48, "☀ Daily", {});
  button(G, c, "endless", bx + 370, 522, 175, 48, "∞ Endless", {});
  button(G, c, "help", bx, 522, 175, 48, "? How to Play", {});
  button(G, c, "codex", bx + 185, 522, 175, 48, "📖 Codex", {});
  button(G, c, "permadeath", bx, 578, bw, 42, G.meta.permadeath ? "☠ Permadeath: ON" : "Permadeath: off", { sub: "fallen heroes stay fallen" });
  text(c, "Gold " + G.meta.gold + " · Squad " + G.meta.squad.filter((r) => !r.dead).length + " heroes · Campaign " +
    G.meta.cleared.length + "/7 cleared · Wins " + G.meta.wins + (G.meta.bestEndless ? " · Best endless wave " + G.meta.bestEndless : ""),
    700, 648, 15, DIM, "center");
  text(c, "Mouse + keyboard · progress saves in your browser · M mute" + (G.muted ? " (muted)" : ""), 700, 674, 13.5, "#9aa3b8", "center");
  drawFx(G, c);
}
function drawCampaign(G, c) {
  drawBackdrop(G, c);
  c.fillStyle = "rgba(10,14,22,0.55)"; c.fillRect(0, 0, W, H);
  text(c, "⚑ The Vale Campaign", 48, 52, 40, "#fff6e0", "left", true);
  text(c, "Gold " + G.meta.gold + "  ·  Cleared " + G.meta.cleared.length + "/7  ·  Draft a reward after every victory", 48, 88, 16, DIM);
  button(G, c, "tomenu", 1090, 30, 150, 46, "← Title", {});
  // winding path of map nodes
  const nodes = CAMPAIGN.map((m, i) => ({ m, x: 130 + i * 158, y: 300 + Math.sin(i * 1.35) * 105 }));
  c.strokeStyle = "rgba(232,179,75,0.65)"; c.lineWidth = 4; c.setLineDash([10, 9]); c.beginPath();
  nodes.forEach((n, i) => i ? c.lineTo(n.x, n.y) : c.moveTo(n.x, n.y)); c.stroke(); c.setLineDash([]);
  nodes.forEach((n, i) => {
    const unlocked = i < G.meta.unlocked, cleared = G.meta.cleared.includes(n.m.id);
    const hover = Math.hypot(G.mouse.x - n.x, G.mouse.y - n.y) < 52;
    c.fillStyle = cleared ? "#2e5d3a" : unlocked ? "#7a2f3a" : "#333a4a";
    c.beginPath(); c.arc(n.x, n.y, hover && unlocked ? 50 : 44, 0, 7); c.fill();
    c.strokeStyle = hover && unlocked ? "#fff6e0" : GOLD; c.lineWidth = hover ? 4 : 2.5; c.stroke();
    text(c, cleared ? "✓" : unlocked ? String(i + 1) : "🔒", n.x, n.y - 8, 30, "#fff6e0", "center", true);
    text(c, n.m.objective.toUpperCase(), n.x, n.y + 20, 11.5, GOLD, "center", true);
    wrap(c, n.m.name.replace(/^\d+ · /, ""), n.x - 75, n.y + 66, 150, 14.5, "#fff6e0", 17, "center");
    if (unlocked) G.buttons.push({ id: "map", x: n.x - 52, y: n.y - 52, w: 104, h: 104, data: i });
    if (hover && unlocked) {
      panel(c, Math.min(760, Math.max(30, n.x - 210)), 96, 440, 118, "rgba(14,18,30,0.97)");
      text(c, n.m.name, Math.min(760, Math.max(30, n.x - 210)) + 18, 120, 19, GOLD, "left", true);
      text(c, "🎯 " + n.m.objText, Math.min(760, Math.max(30, n.x - 210)) + 18, 146, 14.5, "#ffe9a8");
      wrap(c, n.m.intro, Math.min(760, Math.max(30, n.x - 210)) + 18, 170, 404, 13.5, DIM, 17);
    }
  });
  // squad cards
  text(c, "YOUR SQUAD", 48, 512, 16, GOLD, "left", true);
  G.meta.squad.slice(0, 8).forEach((r, i) => {
    const x = 48 + i * 152, base = CLASSES[r.cls];
    panel(c, x, 532, 140, 150, r.dead ? "rgba(40,30,34,0.92)" : PANEL);
    drawUnitFigure(c, { cls: r.cls, color: base.color, dark: base.dark, side: "hero", facing: 1, bob: i }, x + 70, 578, 1.15, G.time);
    text(c, r.dead ? "☠ " + r.name : r.name, x + 70, 622, 13.5, r.dead ? "#ff8a80" : "#fff6e0", "center", true);
    text(c, base.name + " · Lv " + r.level, x + 70, 642, 12.5, GOLD, "center");
    text(c, "XP " + r.xp + "/" + r.level * 60, x + 70, 660, 11.5, DIM, "center");
  });
  drawFx(G, c);
}
function drawDraft(G, c) {
  drawBackdrop(G, c);
  c.fillStyle = "rgba(10,14,22,0.68)"; c.fillRect(0, 0, W, H);
  text(c, "✦ Spoils of War — Draft One", 640, 84, 42, "#fff6e0", "center", true);
  text(c, G.draftNote || "Choose a recruit, an upgrade, or a relic. The Vale rewards the prepared.", 640, 126, 17, DIM, "center");
  G.draft.forEach((choice, i) => {
    const x = 170 + i * 330, y = 180, w = 300, h = 380;
    const hover = G.mouse.x >= x && G.mouse.x <= x + w && G.mouse.y >= y && G.mouse.y <= y + h;
    panel(c, x, y, w, h, hover ? "rgba(58,44,20,0.97)" : "rgba(18,23,38,0.97)", hover ? "#fff6e0" : GOLD);
    text(c, choice.kind.toUpperCase(), x + w / 2, y + 36, 14, GOLD, "center", true);
    if (choice.kind === "recruit") {
      const base = CLASSES[choice.cls];
      drawUnitFigure(c, { cls: choice.cls, color: base.color, dark: base.dark, side: "hero", facing: 1, bob: i }, x + w / 2, y + 130, 2.1, G.time);
      text(c, choice.name, x + w / 2, y + 200, 24, "#fff6e0", "center", true);
      text(c, base.name + " · " + base.weapon, x + w / 2, y + 230, 15, GOLD, "center");
      wrap(c, base.desc, x + 24, y + 258, w - 48, 14.5, PARCH, 19, "center");
      text(c, "HP " + base.hp + " · Move " + base.move + " · Range " + base.range.join("-"), x + w / 2, y + 306, 14, DIM, "center");
    } else {
      text(c, choice.icon, x + w / 2, y + 125, 84, GOLD, "center", true);
      text(c, choice.name, x + w / 2, y + 205, 24, "#fff6e0", "center", true);
      wrap(c, choice.desc, x + 24, y + 245, w - 48, 15.5, PARCH, 21, "center");
      if (choice.targetName) text(c, "→ " + choice.targetName, x + w / 2, y + 306, 15, "#a5d6a7", "center", true);
    }
    button(G, c, "pick", x + 55, y + h - 58, w - 110, 44, "Take It", { data: i });
    G.buttons.push({ id: "pick", x, y, w, h: h - 66, data: i });
  });
  button(G, c, "skipdraft", 540, 600, 200, 46, "Skip (+30 gold)", {});
  drawFx(G, c);
}
function drawHelp(G, c) {
  c.fillStyle = "rgba(6,8,14,0.86)"; c.fillRect(0, 0, W, H);
  panel(c, 190, 56, 900, 608, "rgba(18,23,38,0.98)");
  text(c, G.helpPage === "codex" ? "📖 Codex of the Vale" : "? How to Play Thornbanner", 640, 100, 34, "#fff6e0", "center", true);
  const lines = G.helpPage === "codex" ? [
    ...LORE.map((l) => "· " + l),
    "", "CLASSES: Knight (anchor/taunt) · Archer (range 2-3, hills extend) · Mage (fire/frost AoE) ·",
    "Cleric (heal/cleanse) · Rogue (fast, flanking poison) · Lancer (reach 1-2, trample) ·",
    "Druid (roots/regen) · Engineer (stun snare, overcharge). Draft the ones you lack.",
    "FOES: imps, hounds, acolytes, gloom archers, brutes, mire witches, bone knights, war boars,",
    "hexbinders, grave menders, wraiths (fly over rivers) and banner ogres — plus three bosses.",
  ] : [
    "TURN ORDER: units act one at a time by Speed (bar at top). Haste acts sooner, Slow later.",
    "MOVE: click a blue tile (terrain costs: forest/hill/marsh 2, river/mountain impassable).",
    "ATTACK: click a red foe. The forecast shows damage / hit% / crit% / counter — and WHY.",
    "FLANKING: an ally opposite your foe (or two allies beside it) gives +3 damage, +10 hit, +15 crit.",
    "HEIGHT & TERRAIN: hills give +2 damage and +1 ranged reach; forest +2 Def & 20% avoid;",
    "forts/villages/shrines heal; marsh poisons, lava burns. Formation: adjacent allies +2 damage.",
    "ABILITIES: two per class with cooldowns — AoE crosses, heals, roots, stuns, charges, buffs.",
    "STATUS: Burn/Poison tick, Root/Slow/Stun steal movement or turns, Shield halves, Mark invites hits.",
    "OBJECTIVES: rout, seize the gate, defend the shrine 6 rounds, escape 3 heroes, slay the boss.",
    "BETWEEN BATTLES: draft a recruit, upgrade or relic; heroes level up; gold buys nothing but glory.",
    "KEYS: WASD/arrows + Enter, Tab inspect, 1/2 abilities, Space wait, T threat zone, H help, M mute.",
    "Press T to see the enemy threat zone before you end a hero's turn in the open. The Vale is fair, not kind.",
  ];
  lines.forEach((l, i) => text(c, l, 640, 152 + i * 30, 16.5, i % 2 ? PARCH : "#e8dfc8", "center"));
  button(G, c, "closehelp", 520, 590, 240, 50, "Back", { size: 18 });
}
export function draw(G, c) {
  G.buttons = [];
  c.save();
  if (G.shake > 0) c.translate((Math.random() - 0.5) * G.shake, (Math.random() - 0.5) * G.shake);
  if (G.screen === "title") drawTitle(G, c);
  else if (G.screen === "campaign") drawCampaign(G, c);
  else if (G.screen === "draft") drawDraft(G, c);
  else drawBattle(G, c);
  if (G.help) drawHelp(G, c);
  if (G.toast && G.toast.until > performance.now()) {
    panel(c, 390, 646, 500, 44, "rgba(14,18,30,0.95)", GOLD);
    text(c, G.toast.text, 640, 668, 16, "#ffe9a8", "center", true);
  }
  c.restore();
}
