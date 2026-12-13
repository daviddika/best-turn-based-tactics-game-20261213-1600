// Battle engine: initiative order, Dijkstra movement over terrain costs,
// hit/damage forecasting (flanking, height, formation, statuses, relics),
// abilities with cooldowns, counterattacks, objectives and enemy AI.
// Pure logic: render.js draws it, main.js drives it, events feed the FX.
import { CLASSES, ENEMIES, BOSSES, HERO_NAMES, RELICS } from "./data-classes.js";
import { TERRAIN, COLS, ROWS, CAMPAIGN, SKIRMISH_THEMES } from "./data-maps.js";
import { makeRng, clamp, manhattan, key } from "./rng.js";

let nextId = 1;
export const hasRelic = (meta, tag) => meta.relics.some((id) => RELICS.find((r) => r.id === id)?.tag === tag);
export function newMeta() {
  return { gold: 80, relics: [], unlocked: 1, cleared: [], permadeath: false, wins: 0, battles: 0, bestEndless: 0, squad: [
    heroRecord("knight", 0), heroRecord("archer", 0), heroRecord("mage", 0),
    heroRecord("cleric", 0), heroRecord("rogue", 0), heroRecord("lancer", 0)] };
}
export function heroRecord(cls, nameIdx) {
  return { cls, name: HERO_NAMES[cls][nameIdx % HERO_NAMES[cls].length], level: 1, xp: 0, dead: false,
    bonus: { atk: 0, hp: 0, def: 0, spd: 0, move: 0, crit: 0 } };
}
function statsFor(cls, level, bonus = {}) {
  const base = CLASSES[cls] || ENEMIES[cls] || BOSSES[cls];
  const lv = level - 1;
  return { ...base,
    maxhp: base.hp + lv * 3 + (bonus.hp || 0),
    atk: base.atk + Math.floor(lv * 0.9) + (bonus.atk || 0),
    mag: base.mag + Math.floor(lv * 0.9) + (bonus.atk || 0),
    def: base.def + Math.floor(lv * 0.5) + (bonus.def || 0),
    res: base.res + Math.floor(lv * 0.5) + (bonus.def || 0),
    spd: base.spd + (bonus.spd || 0), move: base.move + (bonus.move || 0),
    crit: base.crit + (bonus.crit || 0) };
}
export function makeUnit(side, cls, x, y, level, record, meta) {
  const st = statsFor(cls, level, record?.bonus);
  if (side === "hero" && meta && hasRelic(meta, "hp")) st.maxhp += 6;
  if (side === "hero" && meta && hasRelic(meta, "move")) st.move += 1;
  return { id: nextId++, side, cls, name: record?.name || st.name, x, y, level,
    hp: st.maxhp, maxhp: st.maxhp, atk: st.atk, def: st.def, mag: st.mag, res: st.res,
    spd: st.spd, move: st.move, range: st.range.slice(), crit: st.crit,
    glyph: st.glyph, color: st.color, dark: st.dark || "#333", weapon: st.weapon || st.name,
    desc: st.desc, ai: st.ai || "hero", flying: !!st.flying, boss: !!BOSSES[cls],
    xpValue: st.xp || 0, goldValue: st.gold || 0, record: record || null,
    statuses: {}, cds: {}, moved: false, acted: false, escaped: false, wardUsed: false,
    reviveUsed: false, enraged: false, facing: side === "hero" ? 1 : -1, flash: 0, bob: (x * 7 + y * 13) % 6 };
}
export function terrainAt(B, x, y) { return TERRAIN[B.rows[y][x]] || TERRAIN["."]; }
export function tileChar(B, x, y) { return B.rows[y][x]; }
export const inBounds = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
export function unitAt(B, x, y) { return B.units.find((u) => u.hp > 0 && !u.escaped && u.x === x && u.y === y); }
export const alive = (B, side) => B.units.filter((u) => u.hp > 0 && !u.escaped && (!side || u.side === side));
export function effectiveMove(B, u) {
  let m = u.move;
  if (u.statuses.slow) m -= 2;
  if (u.statuses.haste) m += 2;
  if (u.statuses.root) m = 0;
  return Math.max(0, m);
}
export function effectiveRange(B, u) {
  let [lo, hi] = u.range;
  if (tileChar(B, u.x, u.y) === "H" && hi >= 2) hi += 1; // height extends ranged reach
  return [lo, hi];
}
// Dijkstra over terrain costs; foes block, allies can be passed through.
export function reachable(B, u) {
  const budget = effectiveMove(B, u);
  const dist = new Map([[key(u.x, u.y), 0]]), prev = new Map();
  const queue = [[0, u.x, u.y]];
  while (queue.length) {
    queue.sort((a, b) => a[0] - b[0]);
    const [d, x, y] = queue.shift();
    if (d > (dist.get(key(x, y)) ?? 99)) continue;
    for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      const nx = x + dx, ny = y + dy;
      if (!inBounds(nx, ny)) continue;
      const occ = unitAt(B, nx, ny);
      if (occ && occ.side !== u.side) continue;
      let cost = u.flying ? 1 : terrainAt(B, nx, ny).cost;
      if (u.cls === "druid" && (B.rows[ny][nx] === "F" || B.rows[ny][nx] === "M")) cost = 1; // druid passive: terrain is home
      if (cost >= 99) continue;
      const nd = d + cost;
      if (nd <= budget && nd < (dist.get(key(nx, ny)) ?? 99)) {
        dist.set(key(nx, ny), nd); prev.set(key(nx, ny), key(x, y)); queue.push([nd, nx, ny]);
      }
    }
  }
  const tiles = [];
  for (const [k, d] of dist) {
    const [x, y] = k.split(",").map(Number);
    if (!unitAt(B, x, y) || (x === u.x && y === u.y)) tiles.push({ x, y, cost: d });
  }
  return { tiles, dist, prev };
}
export function pathTo(reach, x, y) {
  const path = []; let k = key(x, y);
  while (k) { const [px, py] = k.split(",").map(Number); path.unshift({ x: px, y: py }); k = reach.prev.get(k); }
  return path;
}
// Tiles a unit could strike after moving (move range + weapon range union).
export function threatTiles(B, u) {
  const set = new Map();
  const [lo, hi] = effectiveRange(B, u);
  for (const t of reachable(B, u).tiles)
    for (let dx = -hi; dx <= hi; dx++) for (let dy = -hi; dy <= hi; dy++) {
      const d = Math.abs(dx) + Math.abs(dy);
      if (d >= lo && d <= hi && inBounds(t.x + dx, t.y + dy)) set.set(key(t.x + dx, t.y + dy), { x: t.x + dx, y: t.y + dy });
    }
  return [...set.values()];
}
export function rangeTiles(B, u, range) {
  const [lo, hi] = range || effectiveRange(B, u), out = [];
  for (let dx = -hi; dx <= hi; dx++) for (let dy = -hi; dy <= hi; dy++) {
    const d = Math.abs(dx) + Math.abs(dy), x = u.x + dx, y = u.y + dy;
    if (d >= lo && d <= hi && inBounds(x, y)) out.push({ x, y });
  }
  return out;
}
export function isFlanking(B, att, def) {
  // An ally of the attacker stands on the opposite side of the defender,
  // or two allies are adjacent to the defender (surrounded).
  const adj = alive(B, att.side).filter((u) => u.id !== att.id && manhattan(u, def) === 1);
  const opposite = adj.some((u) => u.x - def.x === -(att.x - def.x) && u.y - def.y === -(att.y - def.y) && manhattan(att, def) === 1);
  return opposite || adj.length >= 2;
}
export function forecast(B, att, def, ability) {
  const meta = B.meta;
  const magic = ability ? !!ability.magic : (att.mag > att.atk + 2);
  const power = ability ? ability.power : (magic ? att.mag : att.atk);
  const terr = terrainAt(B, def.x, def.y);
  const notes = [];
  let defStat = magic ? def.res : def.def;
  if (!magic) defStat += terr.def + (att.side === "foe" && hasRelic(meta, "terrain") && "FT".includes(tileChar(B, def.x, def.y)) ? 2 : 0);
  // Knight passive: adjacent allies shelter behind the shield (+2 Def).
  if (!magic && def.side === "hero" && def.cls !== "knight" &&
      alive(B, "hero").some((u) => u.cls === "knight" && manhattan(u, def) === 1)) { defStat += 2; notes.push("Knight's shelter +2 Def"); }
  const flank = isFlanking(B, att, def);
  let dmg = power - defStat;
  if (flank) { dmg += 3 + (att.cls === "rogue" ? 2 : 0) + (att.side === "hero" && hasRelic(meta, "flank") ? 4 : 0); notes.push("Flanking +" + (3 + (att.cls === "rogue" ? 2 : 0))); }
  if (att.cls === "lancer" && (att.movedDist || 0) >= 3) { dmg += 2; notes.push("Charge momentum +2"); }
  if (att.cls === "engineer" && def.statuses.mark) { dmg += 3; notes.push("Exploits Marked +3"); }
  if (tileChar(B, att.x, att.y) === "H" && tileChar(B, def.x, def.y) !== "H") { dmg += 2; notes.push("Height +2"); }
  if (att.statuses.weaken) { dmg -= 4; notes.push("Weakened -4"); }
  if (att.statuses.haste) { dmg += 3; notes.push("Haste +3"); }
  if (def.statuses.vulnerable) { dmg += 4; notes.push("Vulnerable +4"); }
  if (def.statuses.mark) dmg += 2;
  if (att.side === "hero" && hasRelic(meta, "desperate") && att.hp <= att.maxhp / 2) { dmg += 3; notes.push("Oathstone +3"); }
  if (att.side === "hero" && hasRelic(meta, "formation") && alive(B, "hero").some((u) => u.id !== att.id && manhattan(u, att) === 1)) { dmg += 2; notes.push("Formation +2"); }
  if (def.statuses.shield) { dmg = Math.ceil(dmg / 2); notes.push("Shield halves"); }
  dmg = Math.max(1, Math.round(dmg));
  let hit = 92 - terr.avoid + (flank ? 10 : 0) + (def.statuses.mark ? 15 : 0);
  if (att.side === "hero" && hasRelic(meta, "ranged") && att.range[1] >= 2) hit += 10;
  if (def.side === "hero" && hasRelic(meta, "evade") && tileChar(B, def.x, def.y) === "F") hit -= 25;
  hit = clamp(hit, 35, 100);
  let crit = att.crit + (flank ? 15 : 0) + (att.side === "hero" && hasRelic(meta, "ranged") && att.range[1] >= 2 ? 10 : 0);
  if (att.cls === "archer" && "FH".includes(tileChar(B, att.x, att.y))) crit += 10; // archer passive: high/covered ground
  if (att.cls === "mage" && magic && def.statuses.burn) crit += 15; // mage passive: feed the flames
  return { dmg, hit, crit: clamp(crit, 0, 80), flank, magic, notes,
    counter: !ability && def.hp > dmg && manhattan(att, def) >= effectiveRange(B, def)[0] && manhattan(att, def) <= effectiveRange(B, def)[1] };
}
function log(B, text, color) { B.log.unshift({ text, color: color || "#cfc4a5" }); B.log = B.log.slice(0, 40); }
function event(B, e) { B.events.push(e); }
export function addStatus(B, u, status, turns) {
  if (!status || u.hp <= 0) return;
  u.statuses[status] = Math.max(u.statuses[status] || 0, turns || 1);
  event(B, { type: "status", x: u.x, y: u.y, text: status, color: "#ffd54f" });
}
function gainXp(B, u, amount) {
  if (u.side !== "hero" || !u.record) return;
  u.record.xp += amount;
  while (u.record.xp >= u.record.level * 60) {
    u.record.xp -= u.record.level * 60; u.record.level++;
    u.level = u.record.level; u.maxhp += 3; u.hp = Math.min(u.maxhp, u.hp + 8);
    u.atk += 1; u.mag += 1; if (u.level % 2 === 0) { u.def += 1; u.res += 1; }
    log(B, `${u.name} reaches level ${u.level}!`, "#ffd54f");
    event(B, { type: "levelup", x: u.x, y: u.y, text: "LEVEL " + u.level, color: "#ffd54f" });
  }
}
export function dealDamage(B, att, def, rawDmg, opts = {}) {
  let dmg = rawDmg;
  if (def.side === "hero" && hasRelic(B.meta, "ward") && !def.wardUsed) { dmg = Math.ceil(dmg / 2); def.wardUsed = true; log(B, "Ward Banner halves the blow!", "#90caf9"); }
  def.hp -= dmg; def.flash = 8;
  event(B, { type: opts.magic ? "magic" : "hit", x: def.x, y: def.y, fromX: att?.x, fromY: att?.y, text: "-" + dmg, color: opts.crit ? "#ff5252" : "#fff3e0", crit: !!opts.crit });
  if (def.hp <= 0) killUnit(B, att, def);
  return dmg;
}
function killUnit(B, att, def) {
  def.hp = 0;
  log(B, `${def.name} falls${att ? " to " + att.name : ""}!`, def.side === "hero" ? "#ff8a80" : "#a5d6a7");
  event(B, { type: "death", x: def.x, y: def.y, text: "✕", color: "#ff5252" });
  if (def.side === "hero" && !B.meta.permadeath && hasRelic(B.meta, "revive") && !def.reviveUsed) {
    def.hp = 1; def.reviveUsed = true; log(B, "Grave Candle: " + def.name + " refuses to fall!", "#fff176");
    event(B, { type: "heal", x: def.x, y: def.y, text: "REVIVED", color: "#fff176" }); return;
  }
  if (def.side === "hero" && def.record && B.meta.permadeath) def.record.dead = true;
  if (att && att.side === "hero" && def.side === "foe") {
    gainXp(B, att, def.xpValue);
    B.goldEarned += Math.round(def.goldValue * (hasRelic(B.meta, "gold") ? 1.4 : 1));
    B.kills++;
    if (hasRelic(B.meta, "lifesteal") && att.hp > 0) { att.hp = Math.min(att.maxhp, att.hp + 5); event(B, { type: "heal", x: att.x, y: att.y, text: "+5", color: "#a5d6a7" }); }
  }
  if (def.boss && def.cls === "hollow" && !def.enraged) { /* handled in checkBossPhase */ }
}
export function healUnit(B, source, target, amount) {
  const boosted = source?.side === "hero" && hasRelic(B.meta, "heal") ? Math.round(amount * 1.5) : amount;
  const healed = Math.min(target.maxhp - target.hp, boosted);
  target.hp += healed;
  event(B, { type: "heal", x: target.x, y: target.y, text: "+" + healed, color: "#a5d6a7" });
  if (source && source.id !== target.id) gainXp(B, source, 12);
  return healed;
}
export function doAttack(B, att, def, ability) {
  const f = forecast(B, att, def, ability);
  att.facing = def.x >= att.x ? 1 : -1;
  const roll = B.rng.next() * 100;
  if (roll > f.hit) {
    log(B, `${att.name} misses ${def.name} (${f.hit}% hit, rolled ${Math.round(roll)}).`, "#b0a888");
    event(B, { type: "miss", x: def.x, y: def.y, fromX: att.x, fromY: att.y, text: "MISS", color: "#b0bec5" });
    return { hit: false };
  }
  const crit = B.rng.next() * 100 < f.crit;
  const dmg = crit ? Math.round(f.dmg * 1.6) : f.dmg;
  log(B, `${att.name} hits ${def.name} for ${dmg}${crit ? " CRIT" : ""}${f.flank ? " (flanking)" : ""}.`, crit ? "#ff8a80" : "#e8dfc8");
  dealDamage(B, att, def, dmg, { crit, magic: f.magic });
  if (ability?.status && def.hp > 0) addStatus(B, def, ability.status, ability.turns);
  if (f.magic && att.side === "hero" && hasRelic(B.meta, "frost") && def.hp > 0) addStatus(B, def, "slow", 1);
  checkBossPhase(B, def);
  // Counterattack: defender strikes back if able and this was a basic attack.
  if (!ability && def.hp > 0 && f.counter) {
    const cf = forecast(B, def, att);
    const always = def.side === "hero" && hasRelic(B.meta, "counter");
    if (always || B.rng.next() * 100 <= cf.hit) {
      log(B, `${def.name} counters for ${cf.dmg}.`, "#cfc4a5");
      dealDamage(B, def, att, cf.dmg, { magic: cf.magic });
      checkBossPhase(B, att);
    } else {
      event(B, { type: "miss", x: att.x, y: att.y, text: "MISS", color: "#b0bec5" });
      log(B, `${def.name}'s counter misses.`, "#b0a888");
    }
  }
  return { hit: true, dmg, crit };
}
function checkBossPhase(B, u) {
  if (!u.boss || u.hp <= 0 || u.enraged || u.hp > u.maxhp / 2) return;
  u.enraged = true; u.atk += 3; u.mag += 3; u.spd += 2;
  log(B, `${u.name} ENRAGES! The banner screams.`, "#ff5252");
  event(B, { type: "boss", x: u.x, y: u.y, text: "ENRAGED!", color: "#ff5252" });
  if (u.cls === "hollow") {
    for (const [dx, dy] of [[-1,0],[0,-1],[0,1]]) {
      const x = u.x + dx, y = u.y + dy;
      if (inBounds(x, y) && !unitAt(B, x, y) && terrainAt(B, x, y).cost < 99) {
        const w = makeUnit("foe", "wraith", x, y, 3, null, B.meta);
        B.units.push(w); insertInOrder(B, w);
        log(B, "A Vale Wraith tears free of the banner!", "#90caf9");
      }
    }
  }
  if (u.cls === "miremother") for (const h of alive(B, "hero")) addStatus(B, h, "root", 1);
  if (u.cls === "ashwolf") addStatus(B, u, "haste", 3);
}
export function doAbility(B, att, ability, tx, ty) {
  const cdCut = att.side === "hero" && hasRelic(B.meta, "cooldown") ? 1 : 0;
  att.cds[ability.id] = Math.max(1, ability.cd - cdCut);
  log(B, `${att.name} uses ${ability.name}!`, "#ffd54f");
  event(B, { type: "ability", x: tx, y: ty, fromX: att.x, fromY: att.y, text: ability.icon + " " + ability.name, color: "#ffd54f" });
  if (ability.kind === "heal") {
    const t = unitAt(B, tx, ty) || att;
    healUnit(B, att, t, ability.power);
    if (ability.status) addStatus(B, t, ability.status, ability.turns);
  } else if (ability.kind === "buff") {
    const t = ability.target === "self" ? att : (unitAt(B, tx, ty) || att);
    addStatus(B, t, ability.status, ability.turns);
    if (ability.extraMove) att.moved = false, att.bonusMove = ability.extraMove;
  } else if (ability.kind === "aoe") {
    const cx = ability.target === "self" ? att.x : tx, cy = ability.target === "self" ? att.y : ty;
    const tiles = [{ x: cx, y: cy }, { x: cx+1, y: cy }, { x: cx-1, y: cy }, { x: cx, y: cy+1 }, { x: cx, y: cy-1 }];
    for (const t of tiles) {
      event(B, { type: "aoe", x: t.x, y: t.y, text: ability.icon, color: "#ffab91" });
      const u = inBounds(t.x, t.y) ? unitAt(B, t.x, t.y) : null;
      if (!u) continue;
      if (u.side !== att.side) {
        const f = forecast(B, att, u, ability);
        if (B.rng.next() * 100 <= f.hit + 10) { dealDamage(B, att, u, f.dmg, { magic: f.magic }); if (ability.status && u.hp > 0) addStatus(B, u, ability.status, ability.turns); checkBossPhase(B, u); }
        else event(B, { type: "miss", x: u.x, y: u.y, text: "MISS", color: "#b0bec5" });
      } else if (ability.id === "dawnnova") healUnit(B, att, u, 6);
    }
  } else { // dmg / dash single target
    const def = unitAt(B, tx, ty);
    if (def) {
      if (ability.kind === "dash") { // land beside the target
        const spots = [[1,0],[-1,0],[0,1],[0,-1]].map(([dx,dy]) => ({ x: def.x+dx, y: def.y+dy }))
          .filter((p) => inBounds(p.x,p.y) && !unitAt(B,p.x,p.y) && terrainAt(B,p.x,p.y).cost < 99)
          .sort((a,b) => manhattan(a,att) - manhattan(b,att));
        if (spots[0]) { att.x = spots[0].x; att.y = spots[0].y; att.moved = true; }
      }
      doAttack(B, att, def, ability);
    }
  }
  if (att.side === "hero" && hasRelic(B.meta, "sun") && (att.cls === "cleric" || att.cls === "druid"))
    for (const h of alive(B, "hero")) if (h.id !== att.id && manhattan(h, att) <= 2) healUnit(B, att, h, 3);
  gainXp(B, att, 6);
}
export function moveUnit(B, u, x, y) {
  u.movedDist = (u.movedDist || 0) + manhattan(u, { x, y });
  u.x = x; u.y = y; u.moved = true;
  const ch = tileChar(B, x, y);
  if (B.objective === "seize" && ch === "G" && u.side === "hero") B.seized = true;
  if (B.objective === "escape" && ch === "X" && u.side === "hero") {
    u.escaped = true; B.escaped++;
    log(B, `${u.name} escapes the fire! (${B.escaped}/3)`, "#81d4fa");
    event(B, { type: "heal", x, y, text: "ESCAPED", color: "#81d4fa" });
  }
}
function tickStatuses(B, u) {
  const dotBonus = hasRelic(B.meta, "dot") ? 2 : 0;
  if (u.statuses.burn) { log(B, `${u.name} burns.`, "#ffab91"); dealDamage(B, null, u, 3 + (u.side === "foe" ? dotBonus : 0), { magic: true }); }
  if (u.hp > 0 && u.statuses.poison) { log(B, `${u.name} suffers poison.`, "#c5e1a5"); dealDamage(B, null, u, 2 + (u.side === "foe" ? dotBonus : 0), {}); }
  if (u.hp > 0 && u.statuses.regen) healUnit(B, null, u, 4);
  const ch = tileChar(B, u.x, u.y);
  if (u.hp > 0 && (ch === "T" || ch === "V")) healUnit(B, null, u, ch === "T" ? 4 : 3);
  if (u.hp > 0 && ch === "S") { healUnit(B, null, u, 6); u.statuses = {}; log(B, `${u.name} is cleansed by the shrine.`, "#ffe9a8"); }
  if (u.hp > 0 && ch === "M" && !u.flying) addStatus(B, u, "poison", 2);
  if (u.hp > 0 && ch === "L" && !u.flying) { log(B, `${u.name} stands in lava!`, "#ff8a65"); dealDamage(B, null, u, 5, { magic: true }); }
}
export function computeOrder(B) {
  const units = alive(B).slice();
  units.sort((a, b) => {
    const sa = a.spd + (a.statuses.haste ? 4 : 0) - (a.statuses.slow ? 4 : 0) + (B.round === 1 && a.side === "hero" && hasRelic(B.meta, "initiative") ? 20 : 0);
    const sb = b.spd + (b.statuses.haste ? 4 : 0) - (b.statuses.slow ? 4 : 0) + (B.round === 1 && b.side === "hero" && hasRelic(B.meta, "initiative") ? 20 : 0);
    return sb - sa || a.id - b.id;
  });
  return units.map((u) => u.id);
}
function insertInOrder(B, u) {
  const pos = Math.min(B.order.length, B.turnIdx + 2);
  B.order.splice(pos, 0, u.id);
}
export function currentUnit(B) {
  while (B.turnIdx < B.order.length) {
    const u = B.units.find((x) => x.id === B.order[B.turnIdx]);
    if (u && u.hp > 0 && !u.escaped) return u;
    B.turnIdx++;
  }
  // Everyone left in the order died or escaped: roll into the next round
  // (unless the battle is already decided, which checkEnd reports).
  if (alive(B, "hero").length === 0 || (B.mode !== "endless" && alive(B, "foe").length === 0)) return null;
  endRound(B);
  return currentUnit(B);
}
export function beginActivation(B, u) {
  u.moved = false; u.acted = false; u.bonusMove = 0; u.movedDist = 0;
  // Cleric passive: dawn-light mends adjacent allies at her turn start.
  if (u.cls === "cleric" && u.hp > 0)
    for (const h of alive(B, "hero")) if (h.id !== u.id && manhattan(h, u) === 1 && h.hp < h.maxhp) healUnit(B, u, h, 2);
  tickStatuses(B, u);
  for (const id in u.cds) if (u.cds[id] > 0) u.cds[id]--;
  if (u.hp > 0 && u.statuses.stun) {
    log(B, `${u.name} is stunned and loses the turn!`, "#fff176");
    event(B, { type: "status", x: u.x, y: u.y, text: "STUNNED", color: "#fff176" });
    return false;
  }
  return u.hp > 0 && !u.escaped;
}
export function endActivation(B, u) {
  for (const s in u.statuses) { u.statuses[s]--; if (u.statuses[s] <= 0) delete u.statuses[s]; }
  B.turnIdx++;
  if (B.turnIdx >= B.order.length) endRound(B);
}
function endRound(B) {
  B.round++;
  log(B, `— Round ${B.round} —`, "#8a9bb5");
  if (B.objective === "defend") {
    const shrine = findTile(B, "S");
    const occupier = shrine && unitAt(B, shrine.x, shrine.y);
    if (occupier && occupier.side === "foe") { B.result = "lose"; B.resultText = "The Hollow host took the shrine."; }
    if (B.round === 3) spawnReinforcements(B);
  }
  if (B.mode === "endless" && alive(B, "foe").length === 0) spawnWave(B);
  B.order = computeOrder(B); B.turnIdx = 0;
}
export function findTile(B, ch) {
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if (B.rows[y][x] === ch) return { x, y };
  return null;
}
function spawnReinforcements(B) {
  const spots = [[13,1],[13,8],[0,1],[0,8]];
  const kinds = ["imp", "hound", "cultist", "boar"];
  spots.forEach(([x, y], i) => {
    if (!unitAt(B, x, y)) { const u = makeUnit("foe", kinds[i], x, y, 2, null, B.meta); B.units.push(u); }
  });
  log(B, "Reinforcements pour in from the dark!", "#ff8a80");
  event(B, { type: "boss", x: 7, y: 0, text: "REINFORCEMENTS!", color: "#ff8a80" });
}
function spawnWave(B) {
  B.wave++;
  const kinds = ["imp","hound","cultist","gloomarcher","boar","witch","boneknight","hexer","wraith","ogre","mender","brute"];
  const n = Math.min(4 + B.wave, 9);
  for (let i = 0; i < n; i++) {
    const x = 10 + B.rng.int(0, 3), y = B.rng.int(0, 9);
    if (unitAt(B, x, y) || terrainAt(B, x, y).cost >= 99) continue;
    B.units.push(makeUnit("foe", kinds[(B.wave * 2 + i) % kinds.length], x, y, 1 + Math.floor(B.wave / 2), null, B.meta));
  }
  for (const h of alive(B, "hero")) healUnit(B, null, h, 6);
  log(B, `Endless wave ${B.wave + 1} arrives! Squad heals 6.`, "#ffd54f");
}
export function checkEnd(B) {
  if (B.result) return B.result;
  const heroes = alive(B, "hero"), foes = alive(B, "foe");
  if (heroes.length === 0 && B.escaped === 0) { B.result = "lose"; B.resultText = "The Thornbanner falls. The Vale goes dark."; }
  else if (B.objective === "escape" && B.escaped >= 3) { B.result = "win"; B.resultText = "Three heroes escape the Ash Wolf's fire."; }
  else if (B.objective === "escape" && heroes.length === 0) { B.result = B.escaped >= 3 ? "win" : "lose"; B.resultText = "The fire takes the rest."; }
  else if (B.seized) { B.result = "win"; B.resultText = "The gate is seized! The ford is yours."; }
  else if (B.objective === "defend" && B.round > (B.defendRounds || 6)) { B.result = "win"; B.resultText = "The relief horn sounds. Emberwatch stands!"; }
  else if (B.mode !== "endless" && foes.length === 0) {
    B.result = "win";
    B.resultText = B.objective === "boss" ? "The great foe is destroyed. The Vale breathes again." : "Every foe is defeated. The map is yours.";
  }
  if (B.result === "win") { B.goldEarned += B.mapGold || 40; }
  return B.result;
}
// ---- Enemy AI: pick the activation (move + action) with the best score ----
export function enemyActivation(B, u) {
  const heroes = alive(B, "hero");
  if (!heroes.length) return;
  const reach = reachable(B, u);
  const [lo, hi] = effectiveRange(B, u);
  // Healers mend the most wounded ally in reach.
  if (u.ai === "healer") {
    const wounded = alive(B, "foe").filter((f) => f.hp < f.maxhp * 0.75).sort((a, b) => a.hp / a.maxhp - b.hp / b.maxhp)[0];
    if (wounded) {
      let best = null;
      for (const t of reach.tiles) if (manhattan(t, wounded) <= 3 && (!best || manhattan(t, wounded) < manhattan(best, wounded))) best = t;
      if (best) { moveUnit(B, u, best.x, best.y); healUnit(B, u, wounded, 12); log(B, `${u.name} mends ${wounded.name}.`, "#fff176"); return; }
    }
  }
  let bestPlan = null;
  for (const t of reach.tiles) {
    const ghost = { ...u, x: t.x, y: t.y };
    for (const h of heroes) {
      const d = manhattan(t, h);
      if (d < lo || d > hi) continue;
      const f = forecast(B, ghost, h);
      let score = f.dmg * (f.hit / 100) + (f.dmg >= h.hp ? 40 : 0) + (h.hp < h.maxhp * 0.4 ? 8 : 0);
      if (u.ai === "hunter") score += (h.maxhp - h.hp) * 0.3;
      if (tileChar(B, t.x, t.y) === "F" || tileChar(B, t.x, t.y) === "T") score += 3;
      if (tileChar(B, t.x, t.y) === "H") score += 3;
      if (f.counter) score -= 4;
      // Casters sometimes curse instead: weaken/mark the strongest hero.
      if (!bestPlan || score > bestPlan.score) bestPlan = { score, tile: t, target: h };
    }
  }
  if (bestPlan) {
    moveUnit(B, u, bestPlan.tile.x, bestPlan.tile.y);
    const curse = (u.ai === "caster" || u.ai === "boss") && B.rng.chance(0.3) && !bestPlan.target.statuses.weaken;
    if (curse) {
      addStatus(B, bestPlan.target, B.rng.chance(0.5) ? "weaken" : "mark", 2);
      log(B, `${u.name} curses ${bestPlan.target.name}!`, "#ba68c8");
      event(B, { type: "magic", x: bestPlan.target.x, y: bestPlan.target.y, fromX: u.x, fromY: u.y, text: "CURSED", color: "#ba68c8" });
    } else if (u.boss && B.rng.chance(0.35)) {
      const ab = { id: "bossaoe", name: u.cls === "miremother" ? "Root Maelstrom" : "Banner Shockwave", icon: "✺", kind: "aoe", range: [1, 3], power: 12, cd: 3, radius: 1, target: "tile", magic: u.mag > u.atk, status: u.cls === "miremother" ? "root" : "vulnerable", turns: 1 };
      doAbility(B, u, ab, bestPlan.target.x, bestPlan.target.y);
    } else {
      doAttack(B, u, bestPlan.target);
    }
    return;
  }
  // No attack in reach: advance toward the objective / nearest hero,
  // preferring defensive terrain and (on defend maps) the shrine.
  let goal = heroes.slice().sort((a, b) => manhattan(u, a) - manhattan(u, b))[0];
  if (B.objective === "defend" && B.rng.chance(0.6)) goal = findTile(B, "S") || goal;
  let bestTile = { x: u.x, y: u.y }, bestScore = -1e9;
  for (const t of reach.tiles) {
    let score = -manhattan(t, goal) * 4 + terrainAt(B, t.x, t.y).def * 2 + terrainAt(B, t.x, t.y).avoid * 0.05;
    if (tileChar(B, t.x, t.y) === "L" || tileChar(B, t.x, t.y) === "M") score -= 12;
    if (u.ai === "archer" || u.ai === "caster") score -= Math.max(0, 3 - manhattan(t, goal)) * 6;
    if (score > bestScore) { bestScore = score; bestTile = t; }
  }
  moveUnit(B, u, bestTile.x, bestTile.y);
  log(B, `${u.name} advances.`, "#8a9bb5");
}
export function startBattle(meta, mapDef, opts = {}) {
  const rng = makeRng(opts.seed || mapDef.id);
  const B = { meta, rng, mode: opts.mode || "campaign", mapId: mapDef.id, mapName: mapDef.name,
    rows: mapDef.rows, objective: mapDef.objective, objText: mapDef.objText,
    defendRounds: mapDef.rounds || 6, units: [], round: 1, order: [], turnIdx: 0,
    log: [], events: [], result: null, resultText: "", goldEarned: 0, kills: 0,
    escaped: 0, seized: false, wave: 0, mapGold: 40 + (opts.levelBonus || 0) * 15,
    intro: mapDef.intro || "", startedAtRound: 1 };
  const squad = meta.squad.filter((r) => !r.dead).slice(0, 6);
  squad.forEach((rec, i) => {
    const [x, y] = mapDef.spawns[i % mapDef.spawns.length];
    B.units.push(makeUnit("hero", rec.cls, x, y, rec.level, rec, meta));
  });
  for (const [kind, x, y] of mapDef.foes) {
    const lvl = 1 + (opts.levelBonus || 0) + (BOSSES[kind] ? 1 : 0);
    B.units.push(makeUnit("foe", kind, x, y, lvl, null, meta));
  }
  B.order = computeOrder(B);
  log(B, mapDef.objText + ".", "#ffd54f");
  log(B, "Round 1 — initiative decides the order above.", "#8a9bb5");
  return B;
}
export function generateSkirmish(seed, difficulty = 1) {
  const rng = makeRng(seed);
  const theme = rng.pick(SKIRMISH_THEMES);
  const rows = [];
  for (let y = 0; y < ROWS; y++) {
    let row = "";
    for (let x = 0; x < COLS; x++) {
      if (x < 3 || x > 10) row += rng.chance(0.82) ? "." : rng.pick(["F", "H", "V"]);
      else row += rng.chance(0.45) ? "." : rng.pick(theme.pal);
    }
    rows.push(row);
  }
  // Carve a guaranteed path and clear spawn columns.
  const pathY = rng.int(3, 6);
  rows[pathY] = rows[pathY].split("").map((c, x) => (c === "~" ? "B" : c === "#" || c === "L" ? "." : c)).join("");
  const kinds = ["imp","hound","cultist","gloomarcher","boar","witch","boneknight","hexer","mender","brute","wraith","ogre"];
  const foes = [];
  const n = 5 + difficulty;
  for (let i = 0; i < n; i++) foes.push([kinds[rng.int(0, Math.min(kinds.length - 1, 3 + difficulty * 2))], 10 + rng.int(0, 3), rng.int(0, 9)]);
  return { id: "skirmish-" + seed, name: theme.name, objective: "rout",
    objText: "Rout the enemy: defeat every foe", intro: "A chance meeting in the Vale. No banner, no mercy — just ground, steel and turn order.",
    rows, spawns: [[1,4],[1,5],[0,4],[0,6],[2,5],[1,3]], foes };
}
export { CAMPAIGN };
