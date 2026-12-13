// Thornbanner entry point: screen flow (title → campaign → battle → draft),
// mouse/keyboard input, enemy-turn pacing, particles/floating text from
// engine events, save data, and screenshot staging via ?shot=.
import { CLASSES, RELICS, UPGRADES, HERO_NAMES } from "./data-classes.js";
import { CAMPAIGN } from "./data-maps.js";
import { newMeta, heroRecord, startBattle, generateSkirmish, currentUnit, beginActivation,
  endActivation, enemyActivation, checkEnd, reachable, pathTo, unitAt, moveUnit, doAttack,
  doAbility, effectiveRange, alive } from "./engine.js";
import { draw, BOARD, tileCenter } from "./render.js";
import { initAudio, sfx, toggleMute } from "./audio.js";
import { makeRng, dailySeed, manhattan } from "./rng.js";
import { applyShot } from "./shots.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const params = new URLSearchParams(location.search);
function loadMeta() {
  try {
    const raw = localStorage.getItem("thornbanner-save-v1");
    if (raw) { const m = JSON.parse(raw); if (m && Array.isArray(m.squad) && m.squad.length) return m; }
  } catch { /* fresh vale */ }
  return newMeta();
}
export const G = {
  screen: "title", meta: loadMeta(), B: null, mouse: { x: -99, y: -99 }, hover: null,
  cursor: { x: 1, y: 4 }, buttons: [], particles: [], floaters: [], shake: 0,
  time: 0, busy: false, pendingAbility: null, forecast: null, focusUnit: null,
  showThreat: false, help: false, helpPage: "help", muted: false, undoPos: null,
  pathPreview: null, draft: [], draftNote: "", toast: null, mode: "campaign",
  mapIndex: 0, seed: params.get("seed") || "vale-1", enemyTimer: 0, confirmId: null,
};
function save() { try { localStorage.setItem("thornbanner-save-v1", JSON.stringify(G.meta)); } catch { /* private mode */ } }
function toast(text) { G.toast = { text, until: performance.now() + 2600 }; }
function burst(x, y, color, n = 14, speed = 2.6) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = (0.4 + Math.random()) * speed;
    G.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1, r: 2 + Math.random() * 3.5,
      color, life: 34 + Math.random() * 22, maxLife: 56 });
  }
}
function floater(x, y, text, color, size = 20) {
  G.floaters.push({ x, y: y - 26, text, color, size, life: 62 });
}
function drainEvents() {
  if (!G.B) return;
  for (const e of G.B.events.splice(0)) {
    const { px, py } = tileCenter(e.x ?? 7, e.y ?? 5);
    if (e.type === "hit" || e.type === "magic") { burst(px, py, e.crit ? "#ff5252" : "#ffd54f", e.crit ? 24 : 13); floater(px, py, e.text, e.color, e.crit ? 27 : 21); sfx[e.crit ? "crit" : e.type === "magic" ? "magic" : "hit"](); if (e.crit) G.shake = 7; }
    else if (e.type === "miss") { floater(px, py, "MISS", "#b0bec5", 18); sfx.miss(); }
    else if (e.type === "heal") { burst(px, py, "#a5d6a7", 12, 1.8); floater(px, py, e.text, e.color, 19); sfx.heal(); }
    else if (e.type === "death") { burst(px, py, "#ff8a80", 26, 3.2); floater(px, py, "✕ FALLEN", "#ff5252", 20); sfx.death(); G.shake = Math.max(G.shake, 5); }
    else if (e.type === "levelup") { burst(px, py, "#ffd54f", 30, 3); floater(px, py, e.text, e.color, 23); sfx.levelup(); }
    else if (e.type === "ability") { floater(px, py - 14, e.text, e.color, 18); sfx.magic(); }
    else if (e.type === "aoe") burst(px, py, "#ffab91", 9, 2.2);
    else if (e.type === "status") floater(px, py, e.text, e.color, 15);
    else if (e.type === "boss") { floater(px, py - 20, e.text, e.color, 26); sfx.boss(); G.shake = 9; }
    if (e.fromX !== undefined && (e.type === "hit" || e.type === "magic" || e.type === "miss")) {
      const from = tileCenter(e.fromX, e.fromY);
      for (let i = 0; i <= 8; i++) G.particles.push({ x: from.px + (px - from.px) * i / 8, y: from.py - 8 + (py - from.py) * i / 8 - Math.sin(i / 8 * Math.PI) * 22,
        vx: 0, vy: 0, r: 3, color: "#fff6e0", life: 16 + i * 2, maxLife: 34 });
    }
  }
}
function afterBattleCheck() {
  const result = checkEnd(G.B);
  drainEvents();
  if (result && !G.B.rewarded) {
    G.B.rewarded = true;
    if (result === "win") {
      G.meta.gold += G.B.goldEarned; G.meta.wins++;
      if (G.mode === "campaign") {
        const id = CAMPAIGN[G.mapIndex].id;
        if (!G.meta.cleared.includes(id)) G.meta.cleared.push(id);
        G.meta.unlocked = Math.min(CAMPAIGN.length, Math.max(G.meta.unlocked, G.mapIndex + 2));
      }
      sfx.victory();
    } else {
      if (G.mode === "endless") G.meta.bestEndless = Math.max(G.meta.bestEndless, G.B.wave + 1);
      sfx.defeat();
    }
    save();
  }
  return result;
}
function activateCurrent() {
  const B = G.B;
  if (!B || B.result) { G.busy = false; return; }
  const u = currentUnit(B);
  if (!u) { G.busy = false; return; }
  G.focusUnit = u; G.pendingAbility = null; G.forecast = null; G.confirmId = null; G.undoPos = null;
  const canAct = beginActivation(B, u);
  drainEvents();
  if (afterBattleCheck()) { G.busy = false; return; }
  if (!canAct) { endActivation(B, u); setTimeout(activateCurrent, 420); return; }
  if (u.side === "foe") {
    G.busy = true; sfx.enemyTurn();
    G.enemyTimer = setTimeout(() => {
      enemyActivation(B, u);
      drainEvents();
      endActivation(B, u);
      if (!afterBattleCheck()) setTimeout(activateCurrent, 520);
      else G.busy = false;
    }, 680);
  } else {
    G.busy = false; sfx.turn();
    G.cursor = { x: u.x, y: u.y }; G.hover = { x: u.x, y: u.y };
  }
}
export function launchBattle(mapDef, mode, seed, levelBonus = 0) {
  G.mode = mode;
  G.B = startBattle(G.meta, mapDef, { mode, seed, levelBonus });
  G.screen = "battle"; G.showThreat = false; G.particles = []; G.floaters = [];
  G.meta.battles++; save();
  toast(mapDef.objText);
  activateCurrent();
}
function finishHeroActivation() {
  const u = currentUnit(G.B);
  if (!u) return;
  G.pendingAbility = null; G.forecast = null; G.confirmId = null;
  endActivation(G.B, u);
  drainEvents();
  if (!afterBattleCheck()) setTimeout(activateCurrent, 380);
}
function maybeAutoFinish(u) {
  if (u.moved && u.acted) setTimeout(() => { if (currentUnit(G.B)?.id === u.id && !G.B.result) finishHeroActivation(); }, 650);
}
function heroMove(u, x, y) {
  if (!G.undoPos && !u.acted) G.undoPos = { x: u.x, y: u.y };
  moveUnit(G.B, u, x, y);
  sfx.move(); drainEvents();
  if (afterBattleCheck()) return;
  if (u.escaped) { finishHeroActivation(); return; }
  maybeAutoFinish(u);
}
function heroAttack(u, def) {
  doAttack(G.B, u, def, G.pendingAbility || undefined);
  u.acted = true; G.pendingAbility = null; G.forecast = null; G.confirmId = null;
  drainEvents();
  if (!afterBattleCheck()) maybeAutoFinish(u);
}
function heroAbility(u, ability, tx, ty) {
  doAbility(G.B, u, ability, tx, ty);
  u.acted = true; G.pendingAbility = null; G.forecast = null;
  drainEvents();
  if (!afterBattleCheck()) maybeAutoFinish(u);
}
function makeDraft() {
  const rng = makeRng("draft-" + G.meta.wins + "-" + G.meta.battles + "-" + G.seed);
  const choices = [];
  const owned = new Set(G.meta.squad.filter((r) => !r.dead).map((r) => r.cls));
  const missing = Object.keys(CLASSES).filter((c) => !owned.has(c));
  if (missing.length && G.meta.squad.filter((r) => !r.dead).length < 8) {
    const cls = rng.pick(missing);
    choices.push({ kind: "recruit", cls, name: rng.pick(HERO_NAMES[cls]) });
  }
  const relicsLeft = RELICS.filter((r) => !G.meta.relics.includes(r.id));
  if (relicsLeft.length) { const r = rng.pick(relicsLeft); choices.push({ kind: "relic", ...r }); }
  const up = rng.pick(UPGRADES);
  const target = rng.pick(G.meta.squad.filter((r) => !r.dead));
  choices.push({ kind: "upgrade", ...up, targetName: up.id === "healall" || up.id === "gold" ? null : target.name, targetCls: target.cls });
  while (choices.length < 3 && relicsLeft.length > 1) {
    const r = rng.pick(relicsLeft);
    if (!choices.some((c) => c.id === r.id)) choices.push({ kind: "relic", ...r });
    else break;
  }
  G.draft = rng.shuffle(choices).slice(0, 3);
  G.draftNote = "Victory on " + G.B.mapName + " · +" + G.B.goldEarned + " gold banked · choose one reward.";
  G.screen = "draft";
}
function applyDraft(choice) {
  if (choice.kind === "recruit") {
    const rec = heroRecord(choice.cls, Math.floor(Math.random() * 4));
    rec.name = choice.name; rec.level = Math.max(1, Math.round(G.meta.squad.reduce((s, r) => s + r.level, 0) / Math.max(1, G.meta.squad.length)));
    G.meta.squad.push(rec); toast(choice.name + " joins the Thornbanner!");
  } else if (choice.kind === "relic") {
    G.meta.relics.push(choice.id); toast("Relic gained: " + choice.name);
  } else if (choice.id === "gold") { G.meta.gold += 60; toast("+60 gold"); }
  else if (choice.id === "healall") toast("The squad rests and recovers.");
  else {
    const rec = G.meta.squad.find((r) => r.name === choice.targetName) || G.meta.squad[0];
    if (rec) { rec.bonus[choice.id] = (rec.bonus[choice.id] || 0) + (choice.id === "hp" ? 8 : choice.id === "crit" ? 12 : choice.id === "move" ? 1 : 2); toast(rec.name + ": " + choice.name); }
  }
  sfx.coin(); save();
  G.screen = G.mode === "campaign" ? "campaign" : "title";
}
function handleButton(btn) {
  initAudio(); sfx.ui();
  const id = btn.id;
  if (id === "campaign") G.screen = "campaign";
  else if (id === "tomenu") { clearTimeout(G.enemyTimer); G.screen = G.B && G.screen === "battle" ? "campaign" : "title"; if (G.screen === "campaign" && G.mode !== "campaign") G.screen = "title"; }
  else if (id === "skirmish") launchBattle(generateSkirmish(G.seed + "-" + G.meta.battles, 1 + Math.floor(G.meta.wins / 3)), "skirmish", G.seed);
  else if (id === "daily") launchBattle(generateSkirmish(dailySeed(), 2), "daily", dailySeed());
  else if (id === "endless") launchBattle(generateSkirmish("endless-" + G.seed, 2), "endless", "endless-" + G.seed, 1);
  else if (id === "help") { G.help = true; G.helpPage = "help"; }
  else if (id === "codex") { G.help = true; G.helpPage = "codex"; }
  else if (id === "closehelp") G.help = false;
  else if (id === "permadeath") { G.meta.permadeath = !G.meta.permadeath; save(); toast("Permadeath " + (G.meta.permadeath ? "ON — fallen heroes stay fallen" : "off")); }
  else if (id === "map") { G.mapIndex = btn.data; launchBattle(CAMPAIGN[btn.data], "campaign", CAMPAIGN[btn.data].id + "-" + G.seed, btn.data >= 4 ? 1 : 0); }
  else if (id === "draft") makeDraft();
  else if (id === "retry") {
    if (G.mode === "campaign") launchBattle(CAMPAIGN[G.mapIndex], "campaign", CAMPAIGN[G.mapIndex].id + "-retry" + G.meta.battles, G.mapIndex >= 4 ? 1 : 0);
    else if (G.mode === "endless") launchBattle(generateSkirmish("endless-" + G.seed, 2), "endless", "endless-" + G.seed, 1);
    else launchBattle(generateSkirmish(G.seed + "-retry", 2), G.mode, G.seed);
  }
  else if (id === "pick") applyDraft(G.draft[btn.data]);
  else if (id === "skipdraft") { G.meta.gold += 30; save(); G.screen = G.mode === "campaign" ? "campaign" : "title"; }
  else if (id === "wait") { const u = currentUnit(G.B); if (u?.side === "hero") finishHeroActivation(); }
  else if (id === "undo") { const u = currentUnit(G.B); if (u && G.undoPos && !u.acted) { u.x = G.undoPos.x; u.y = G.undoPos.y; u.moved = false; G.undoPos = null; sfx.select(); } }
  else if (id === "threat") G.showThreat = !G.showThreat;
  else if (id === "flee") { clearTimeout(G.enemyTimer); G.screen = G.mode === "campaign" ? "campaign" : "title"; }
  else if (id === "attack") { G.pendingAbility = null; toast("Click a red foe — forecast first, click again to strike."); }
  else if (id === "ability") {
    const u = currentUnit(G.B), ab = btn.data;
    if (!u || u.acted) return;
    if (ab.target === "self") heroAbility(u, ab, u.x, u.y);
    else { G.pendingAbility = ab; G.confirmId = null; toast(ab.name + ": choose a target tile."); sfx.select(); }
  }
}
function boardClick(x, y) {
  const B = G.B; if (!B || B.result || G.busy) return;
  const u = currentUnit(B);
  const occ = unitAt(B, x, y);
  if (occ) { G.focusUnit = occ; }
  if (!u || u.side !== "hero") return;
  // Ability targeting
  if (G.pendingAbility) {
    const ab = G.pendingAbility, d = manhattan(u, { x, y });
    const inRange = d >= ab.range[0] && d <= ab.range[1];
    if (!inRange) { toast(ab.name + " range is " + ab.range.join("-") + " — that tile is " + d + " away."); return; }
    if (ab.target === "enemy" && occ?.side !== "foe") { toast("Choose an enemy target."); return; }
    if (ab.target === "ally" && occ?.side !== "hero") { toast("Choose an allied target."); return; }
    if (ab.target === "enemy" && G.confirmId !== occ.id) { G.forecast = occ; G.confirmId = occ.id; sfx.select(); return; }
    heroAbility(u, ab, x, y); return;
  }
  // Attack a foe in range (forecast, then confirm)
  if (occ?.side === "foe" && !u.acted) {
    const [lo, hi] = effectiveRange(B, u), d = manhattan(u, occ);
    if (d >= lo && d <= hi) {
      if (G.confirmId !== occ.id) { G.forecast = occ; G.confirmId = occ.id; G.focusUnit = occ; sfx.select(); return; }
      heroAttack(u, occ); return;
    }
    toast(occ.name + " is " + d + " tiles away; your range is " + lo + "-" + hi + ". Move closer (blue tiles).");
    return;
  }
  // Move
  if (!u.moved && !occ) {
    const reach = reachable(B, u);
    if (reach.tiles.some((t) => t.x === x && t.y === y)) { heroMove(u, x, y); return; }
    toast("Out of move range — blue tiles only (" + u.move + " Move, terrain costs apply).");
  }
}
function toCanvas(ev) {
  const r = canvas.getBoundingClientRect();
  return { x: (ev.clientX - r.left) * 1280 / r.width, y: (ev.clientY - r.top) * 720 / r.height };
}
canvas.addEventListener("mousemove", (ev) => {
  G.mouse = toCanvas(ev);
  const tx = Math.floor((G.mouse.x - BOARD.x) / BOARD.tile), ty = Math.floor((G.mouse.y - BOARD.y) / BOARD.tile);
  if (G.screen === "battle" && tx >= 0 && tx < 14 && ty >= 0 && ty < 10) {
    G.hover = { x: tx, y: ty }; G.cursor = { x: tx, y: ty };
    updateHoverForecast(tx, ty);
  }
});
function updateHoverForecast(tx, ty) {
  const B = G.B; if (!B) return;
  const u = currentUnit(B), occ = unitAt(B, tx, ty);
  G.pathPreview = null;
  if (!u || u.side !== "hero" || G.busy) return;
  if (occ?.side === "foe" && !u.acted) {
    const [lo, hi] = G.pendingAbility ? G.pendingAbility.range : effectiveRange(B, u);
    const d = manhattan(u, occ);
    if (d >= lo && d <= hi) { G.forecast = occ; G.focusUnit = occ; return; }
  }
  if (G.confirmId === null) G.forecast = null;
  if (!u.moved && !occ) {
    const reach = reachable(B, u);
    if (reach.tiles.some((t) => t.x === tx && t.y === ty)) G.pathPreview = pathTo(reach, tx, ty);
  }
}
canvas.addEventListener("click", (ev) => {
  initAudio();
  G.mouse = toCanvas(ev);
  const btn = [...G.buttons].reverse().find((b) => G.mouse.x >= b.x && G.mouse.x <= b.x + b.w && G.mouse.y >= b.y && G.mouse.y <= b.y + b.h);
  if (btn) { handleButton(btn); return; }
  if (G.screen === "battle" && G.hover) boardClick(G.hover.x, G.hover.y);
});
canvas.addEventListener("contextmenu", (ev) => {
  ev.preventDefault();
  G.pendingAbility = null; G.forecast = null; G.confirmId = null;
});
window.addEventListener("keydown", (ev) => {
  initAudio();
  const k = ev.key.toLowerCase();
  if (k === "m") { G.muted = toggleMute(); toast(G.muted ? "Muted" : "Sound on"); return; }
  if (k === "h") { G.help = !G.help; G.helpPage = "help"; return; }
  if (k === "escape") {
    if (G.help) G.help = false;
    else if (G.pendingAbility) { G.pendingAbility = null; G.forecast = null; G.confirmId = null; }
    else if (G.screen === "battle") { clearTimeout(G.enemyTimer); G.screen = G.mode === "campaign" ? "campaign" : "title"; }
    else G.screen = "title";
    return;
  }
  if (G.screen !== "battle" || !G.B) {
    if (k === "enter" && G.screen === "title") G.screen = "campaign";
    return;
  }
  const moves = { arrowup: [0,-1], w: [0,-1], arrowdown: [0,1], s: [0,1], arrowleft: [-1,0], a: [-1,0], arrowright: [1,0], d: [1,0] };
  if (moves[k]) {
    ev.preventDefault();
    G.cursor.x = Math.max(0, Math.min(13, G.cursor.x + moves[k][0]));
    G.cursor.y = Math.max(0, Math.min(9, G.cursor.y + moves[k][1]));
    G.hover = { ...G.cursor }; updateHoverForecast(G.cursor.x, G.cursor.y);
  } else if (k === "enter") boardClick(G.cursor.x, G.cursor.y);
  else if (k === " " || k === "e") { ev.preventDefault(); const u = currentUnit(G.B); if (u?.side === "hero" && !G.busy) finishHeroActivation(); }
  else if (k === "t") G.showThreat = !G.showThreat;
  else if (k === "tab") {
    ev.preventDefault();
    const units = alive(G.B);
    const i = units.findIndex((u) => u.id === G.focusUnit?.id);
    G.focusUnit = units[(i + 1) % units.length];
    G.cursor = { x: G.focusUnit.x, y: G.focusUnit.y }; G.hover = { ...G.cursor };
  } else if ((k === "1" || k === "2")) {
    const u = currentUnit(G.B);
    if (u?.side === "hero" && !u.acted) {
      const ab = CLASSES[u.cls].abilities[Number(k) - 1];
      if (ab && !(u.cds[ab.id] > 0)) handleButton({ id: "ability", data: ab });
    }
  }
});
function frame(now) {
  G.time = now;
  for (const p of G.particles) { p.x += p.vx; p.y += p.vy; p.vy += 0.05; p.life--; }
  G.particles = G.particles.filter((p) => p.life > 0);
  for (const f of G.floaters) { f.y -= 0.55; f.life--; }
  G.floaters = G.floaters.filter((f) => f.life > 0);
  if (G.B?.units) for (const u of G.B.units) if (u.flash > 0) u.flash--;
  if (G.shake > 0) G.shake *= 0.86;
  draw(G, ctx);
  requestAnimationFrame(frame);
}
// Screenshot staging (?shot=battle|campaign|boss|draft) — real game states,
// canvas flush to the viewport so captures are exactly 1280x720.
if (params.get("shot")) {
  document.getElementById("hint").style.display = "none";
  document.getElementById("stage").style.padding = "0";
  canvas.style.width = "1280px"; canvas.style.height = "720px"; canvas.style.border = "none"; canvas.style.borderRadius = "0";
  applyShot(G, params.get("shot"), { launchBattle, makeDraft });
}
window.__thornbanner = G;
requestAnimationFrame(frame);
