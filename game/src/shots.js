// Screenshot staging: builds real, mid-battle game states for the four
// store shots (?shot=battle|campaign|boss|draft). Every pixel is the
// game's own renderer; units are placed, wounded, statused and the
// active hero is mid-decision with move/attack ranges + forecast shown.
import { CAMPAIGN } from "./data-maps.js";
import { addStatus, alive } from "./engine.js";

function stageBattle(G, launchBattle, mapIndex, setup) {
  G.meta.relics = ["thorncrown", "swiftboots", "ironroot", "wardbanner"];
  G.meta.gold = 214;
  G.meta.squad.forEach((r, i) => { r.level = 3 + (i % 3); r.xp = 40; });
  G.mapIndex = mapIndex;
  launchBattle(CAMPAIGN[mapIndex], "campaign", "shot-" + mapIndex, 1);
  clearTimeout(G.enemyTimer);
  const B = G.B;
  setup(B);
  // Rebuild initiative so the chosen hero acts now, foes queued after.
  const heroes = alive(B, "hero"), foes = alive(B, "foe");
  const active = heroes.find((u) => u.cls === setup.activeCls) || heroes[0];
  const rest = [...heroes.filter((u) => u.id !== active.id), ...foes]
    .sort((a, b) => b.spd - a.spd);
  B.order = [active.id, ...rest.map((u) => u.id)];
  B.turnIdx = 0; B.round = setup.round || 3; B.goldEarned = 46; B.kills = 2;
  G.busy = false; G.focusUnit = active;
  G.hover = { x: setup.hover[0], y: setup.hover[1] };
  G.cursor = { ...G.hover };
  const target = B.units.find((u) => u.x === setup.hover[0] && u.y === setup.hover[1] && u.side === "foe");
  if (target) { G.forecast = target; G.confirmId = target.id; G.focusUnit = target; }
  B.events = [];
  G.toast = null;
}
export function applyShot(G, shot, { launchBattle, makeDraft }) {
  if (shot === "battle") {
    // Map 1 mid-fight: archer on a hill, blue move + red range + forecast.
    const setup = (B) => {
      const place = { knight: [5,5], archer: [6,3], mage: [4,6], cleric: [3,5], rogue: [7,6], lancer: [5,3] };
      for (const u of alive(B, "hero")) { const p = place[u.cls]; if (p) { u.x = p[0]; u.y = p[1]; } u.hp = Math.max(9, u.maxhp - [6,3,8,2,11,5][u.id % 6]); }
      const foes = alive(B, "foe");
      const foePos = [[9,4],[8,6],[10,7],[9,1],[8,3],[11,4]];
      foes.forEach((u, i) => { u.x = foePos[i][0]; u.y = foePos[i][1]; u.hp = Math.max(6, u.maxhp - i * 4); });
      addStatus(B, foes[0], "mark", 2); addStatus(B, foes[1], "poison", 2);
      const rogue = alive(B, "hero").find((u) => u.cls === "rogue");
      if (rogue) addStatus(B, rogue, "haste", 2);
      B.log.unshift({ text: "Wren Hallow shoots from the forest — flanking bonus ready.", color: "#ffe9a8" });
    };
    setup.activeCls = "archer"; setup.hover = [8, 3]; setup.round = 3;
    stageBattle(G, launchBattle, 0, setup);
    // Archer at (6,3) to foe (8,3): distance 2 = in longbow range.
  } else if (shot === "boss") {
    // Final map: squad vs Vael the Hollow Standard, statuses flying.
    const setup = (B) => {
      const place = { knight: [7,5], archer: [5,3], mage: [5,6], cleric: [4,5], rogue: [8,6], lancer: [6,3] };
      for (const u of alive(B, "hero")) { const p = place[u.cls]; if (p) { u.x = p[0]; u.y = p[1]; } u.level = 6; u.hp = Math.max(10, u.maxhp - 9); }
      const foes = alive(B, "foe");
      const foePos = [[10,2],[9,4],[12,3],[11,8],[10,7],[11,5]];
      foes.forEach((u, i) => { u.x = foePos[i][0]; u.y = foePos[i][1]; });
      const boss = foes.find((u) => u.boss);
      if (boss) { boss.hp = Math.round(boss.maxhp * 0.62); addStatus(B, boss, "vulnerable", 1); addStatus(B, boss, "burn", 2); }
      const knight = alive(B, "hero").find((u) => u.cls === "knight");
      if (knight) addStatus(B, knight, "shield", 2);
      B.log.unshift({ text: "Vael, the Hollow Standard, raises the black banner — the squad closes in.", color: "#ff8a80" });
    };
    setup.activeCls = "knight"; setup.hover = [9, 4]; setup.round = 5;
    stageBattle(G, launchBattle, 6, setup);
    // Knight (7,5) to bone knight (9,4) is distance 3: forecast via ability instead.
    const B = G.B, knight = alive(B, "hero").find((u) => u.cls === "knight");
    const target = B.units.find((u) => u.x === 9 && u.y === 4);
    if (knight && target) { knight.x = 8; knight.y = 4; G.forecast = target; G.confirmId = target.id; }
  } else if (shot === "campaign") {
    G.meta.unlocked = 7; G.meta.cleared = ["m1", "m2", "m3", "m4"];
    G.meta.gold = 214; G.meta.relics = ["thorncrown", "swiftboots"];
    G.meta.squad.forEach((r, i) => { r.level = 3 + (i % 3); r.xp = 35 + i * 7; });
    G.screen = "campaign";
    G.mouse = { x: 130 + 6 * 158, y: 300 + Math.sin(6 * 1.35) * 105 };
  } else if (shot === "draft") {
    G.meta.relics = ["thorncrown"]; G.meta.gold = 214; G.meta.wins = 3; G.meta.battles = 4;
    G.B = { mapName: "3 · Mire Mother's Tithe", goldEarned: 118 };
    makeDraft();
    // Guarantee a recruit card in frame for class variety.
    if (!G.draft.some((d) => d.kind === "recruit"))
      G.draft[0] = { kind: "recruit", cls: "druid", name: "Fern Alder" };
    G.mouse = { x: 640, y: 300 };
  }
}
