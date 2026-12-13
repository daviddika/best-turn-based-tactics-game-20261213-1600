// Unit classes, abilities, statuses, relics and drafting content for
// Thornbanner. Eight hero classes, twelve enemy kinds, three bosses.
// Ability kinds understood by engine.js: dmg, aoe, heal, buff, debuff,
// drain, dash (move+strike), summon-free zone control via status tiles.
export const CLASSES = {
  knight: { name: "Knight", glyph: "K", color: "#e8b34b", dark: "#7a5a16", weapon: "Oathblade", hp: 34, atk: 11, def: 7, mag: 2, res: 4, spd: 6, move: 4, range: [1, 1], crit: 5, desc: "Armoured anchor. Holds forts, taunts the line, shields allies.",
    abilities: [
      { id: "shieldwall", name: "Shieldwall", icon: "⛨", kind: "buff", range: [0, 0], power: 0, cd: 3, status: "shield", turns: 2, target: "self", desc: "Gain Shield (halves next hits) for 2 rounds." },
      { id: "bannercharge", name: "Banner Charge", icon: "⚑", kind: "dash", range: [2, 3], power: 13, cd: 3, status: "vulnerable", turns: 1, target: "enemy", desc: "Charge 2-3 tiles: heavy blow, target Vulnerable." }] },
  archer: { name: "Archer", glyph: "A", color: "#7fd069", dark: "#2f5d27", weapon: "Yew Longbow", hp: 24, atk: 10, def: 3, mag: 2, res: 3, spd: 9, move: 5, range: [2, 3], crit: 15, desc: "Long-range skirmisher. Hills extend her reach; dead up close.",
    abilities: [
      { id: "pinning", name: "Pinning Shot", icon: "➹", kind: "dmg", range: [2, 4], power: 8, cd: 2, status: "root", turns: 1, target: "enemy", desc: "Range 4 shot that Roots the target in place." },
      { id: "volley", name: "Thorn Volley", icon: "✦", kind: "aoe", range: [2, 3], power: 7, cd: 4, radius: 1, target: "tile", desc: "Rain arrows on a tile and its neighbours." }] },
  mage: { name: "Mage", glyph: "M", color: "#b388ff", dark: "#4a2d7a", weapon: "Ember Tome", hp: 22, atk: 3, def: 2, mag: 13, res: 7, spd: 7, move: 4, range: [1, 2], crit: 10, desc: "Glass cannon. Fire spreads Burn; frost steals turns.",
    abilities: [
      { id: "fireball", name: "Fireball", icon: "✺", kind: "aoe", range: [1, 3], power: 11, cd: 3, radius: 1, status: "burn", turns: 2, target: "tile", magic: true, desc: "Blast a cross of tiles and set them Burning." },
      { id: "frostbind", name: "Frostbind", icon: "❄", kind: "dmg", range: [1, 3], power: 8, cd: 3, status: "slow", turns: 2, target: "enemy", magic: true, desc: "Chilling bolt: damage, Slow and -Move." }] },
  cleric: { name: "Cleric", glyph: "C", color: "#ffe9a8", dark: "#8a6d2f", weapon: "Dawn Mace", hp: 26, atk: 7, def: 4, mag: 10, res: 8, spd: 7, move: 4, range: [1, 1], crit: 5, desc: "Healer and cleanser. Her dawn-light breaks curses and bones.",
    abilities: [
      { id: "mend", name: "Mend", icon: "✚", kind: "heal", range: [0, 3], power: 14, cd: 1, target: "ally", desc: "Restore 14 HP to an ally within 3 tiles." },
      { id: "dawnnova", name: "Dawn Nova", icon: "☀", kind: "aoe", range: [0, 0], power: 8, cd: 4, radius: 1, status: "weaken", turns: 1, target: "self", magic: true, desc: "Burst around her: hurts and Weakens foes, heals allies 6." }] },
  rogue: { name: "Rogue", glyph: "R", color: "#ff8a65", dark: "#6e2b18", weapon: "Thorn Daggers", hp: 25, atk: 10, def: 3, mag: 2, res: 3, spd: 12, move: 6, range: [1, 1], crit: 25, desc: "Fastest blade in the Vale. Flanking hits crit and poison.",
    abilities: [
      { id: "venom", name: "Venom Kiss", icon: "☠", kind: "dmg", range: [1, 1], power: 7, cd: 2, status: "poison", turns: 3, target: "enemy", desc: "Poisoned cut: damage over 3 rounds." },
      { id: "smoke", name: "Smoke Step", icon: "≋", kind: "buff", range: [0, 0], power: 0, cd: 3, status: "haste", turns: 2, target: "self", extraMove: 3, desc: "Haste + move again up to 3 tiles." }] },
  lancer: { name: "Lancer", glyph: "L", color: "#6ec6ff", dark: "#1d4e6e", weapon: "Vale Lance", hp: 30, atk: 11, def: 5, mag: 2, res: 3, spd: 8, move: 6, range: [1, 2], crit: 10, desc: "Mounted reach. Strikes over the front line, tramples through.",
    abilities: [
      { id: "trample", name: "Trample", icon: "♞", kind: "dash", range: [2, 4], power: 10, cd: 3, status: "slow", turns: 1, target: "enemy", desc: "Gallop 2-4 tiles through a foe, Slowing it." },
      { id: "sweep", name: "Lance Sweep", icon: "↯", kind: "aoe", range: [1, 1], power: 8, cd: 3, radius: 1, target: "tile", desc: "Sweep every foe beside the chosen tile." }] },
  druid: { name: "Druid", glyph: "D", color: "#4db6ac", dark: "#17554e", weapon: "Rootstaff", hp: 27, atk: 6, def: 4, mag: 11, res: 7, spd: 6, move: 5, range: [1, 2], crit: 5, desc: "Terrain is her weapon: roots, thorns and sudden groves.",
    abilities: [
      { id: "entangling", name: "Entangling Roots", icon: "❀", kind: "aoe", range: [1, 3], power: 6, cd: 3, radius: 1, status: "root", turns: 1, target: "tile", magic: true, desc: "Roots burst over a cross: damage + Root." },
      { id: "grove", name: "Grove's Gift", icon: "♣", kind: "heal", range: [0, 2], power: 9, cd: 3, status: "regen", turns: 3, target: "ally", desc: "Heal 9 and grant Regen for 3 rounds." }] },
  engineer: { name: "Engineer", glyph: "E", color: "#ffb74d", dark: "#7a4a12", weapon: "Spark Crossbow", hp: 27, atk: 9, def: 5, mag: 6, res: 4, spd: 7, move: 4, range: [1, 3], crit: 10, desc: "Traps, turrets of thought, and a very loud crossbow.",
    abilities: [
      { id: "snare", name: "Shock Snare", icon: "⚡", kind: "dmg", range: [1, 3], power: 7, cd: 2, status: "stun", turns: 1, target: "enemy", desc: "Bolt that may Stun: target loses its next turn." },
      { id: "overcharge", name: "Overcharge", icon: "⚙", kind: "buff", range: [0, 2], power: 0, cd: 4, status: "haste", turns: 2, target: "ally", desc: "Ally gains Haste and +3 damage for 2 rounds." }] },
};
export const HERO_NAMES = {
  knight: ["Ser Branna", "Ser Corin", "Ser Odile", "Ser Tam"],
  archer: ["Wren Hallow", "Fen Arroway", "Syl Marrow", "Ivo Fen"],
  mage: ["Maelis Vorn", "Pell Ashworth", "Odessa Quill", "Rurik Vale"],
  cleric: ["Sister Ansel", "Brother Lio", "Mother Sefa", "Padre Wynn"],
  rogue: ["Nix Underbough", "Vex Marlow", "Tansy Quick", "Joss Fenwick"],
  lancer: ["Dame Rhosyn", "Cas Vale", "Mira Thorn", "Ser Aldous"],
  druid: ["Old Mossbeard", "Fern Alder", "Briar Song", "Hazel Root"],
  engineer: ["Tilda Sparks", "Bram Cogsworth", "Nessa Volt", "Otto Rivet"],
};
// Enemy kinds: ai = rusher | archer | caster | healer | brute | hunter | boss
export const ENEMIES = {
  imp:     { name: "Thorn Imp", glyph: "i", color: "#e57373", hp: 18, atk: 8, def: 2, mag: 4, res: 2, spd: 10, move: 5, range: [1, 1], crit: 10, xp: 18, gold: 6, ai: "hunter", desc: "Quick, spiteful, everywhere." },
  hound:   { name: "Ash Hound", glyph: "h", color: "#ff7043", hp: 20, atk: 9, def: 2, mag: 2, res: 2, spd: 11, move: 6, range: [1, 1], crit: 10, xp: 20, gold: 5, ai: "rusher", desc: "Runs down the wounded." },
  cultist: { name: "Hollow Acolyte", glyph: "a", color: "#9575cd", hp: 20, atk: 5, def: 2, mag: 9, res: 5, spd: 7, move: 4, range: [1, 2], crit: 5, xp: 24, gold: 10, ai: "caster", desc: "Chants for the Hollow Standard." },
  gloomarcher: { name: "Gloom Archer", glyph: "g", color: "#81c784", hp: 20, atk: 9, def: 2, mag: 2, res: 2, spd: 8, move: 5, range: [2, 3], crit: 15, xp: 24, gold: 9, ai: "archer", desc: "Shoots from forest and hill." },
  brute:   { name: "Stone Brute", glyph: "B", color: "#a1887f", hp: 44, atk: 13, def: 6, mag: 1, res: 2, spd: 4, move: 3, range: [1, 1], crit: 5, xp: 38, gold: 16, ai: "brute", desc: "Slow wall of spite and granite." },
  witch:   { name: "Mire Witch", glyph: "w", color: "#4db6ac", hp: 22, atk: 4, def: 2, mag: 11, res: 6, spd: 7, move: 4, range: [1, 3], crit: 10, xp: 32, gold: 14, ai: "caster", desc: "Poisons, roots, cackles." },
  boneknight: { name: "Bone Knight", glyph: "b", color: "#e0e0e0", hp: 34, atk: 11, def: 6, mag: 3, res: 4, spd: 6, move: 4, range: [1, 1], crit: 10, xp: 36, gold: 15, ai: "brute", desc: "An oath that outlived its knight." },
  boar:    { name: "War Boar", glyph: "o", color: "#ffb74d", hp: 28, atk: 10, def: 4, mag: 1, res: 2, spd: 8, move: 6, range: [1, 1], crit: 10, xp: 26, gold: 8, ai: "rusher", desc: "Charges first, thinks never." },
  hexer:   { name: "Hexbinder", glyph: "x", color: "#ba68c8", hp: 21, atk: 4, def: 2, mag: 10, res: 6, spd: 8, move: 4, range: [1, 3], crit: 5, xp: 30, gold: 13, ai: "caster", desc: "Weakens before the kill." },
  mender:  { name: "Grave Mender", glyph: "+", color: "#fff176", hp: 22, atk: 6, def: 3, mag: 9, res: 6, spd: 7, move: 4, range: [1, 2], crit: 0, xp: 30, gold: 12, ai: "healer", desc: "Stitches the Hollow host back together." },
  wraith:  { name: "Vale Wraith", glyph: "W", color: "#90caf9", hp: 24, atk: 6, def: 2, mag: 12, res: 8, spd: 10, move: 6, range: [1, 2], crit: 15, xp: 40, gold: 18, ai: "hunter", desc: "Crosses water and walls of men alike.", flying: true },
  ogre:    { name: "Banner Ogre", glyph: "O", color: "#ff8a65", hp: 52, atk: 14, def: 5, mag: 1, res: 3, spd: 5, move: 4, range: [1, 2], crit: 10, xp: 48, gold: 22, ai: "brute", desc: "Carries a banner. And a tree." },
};
export const BOSSES = {
  hollow: { name: "Vael, the Hollow Standard", glyph: "V", color: "#ff5252", hp: 110, atk: 15, def: 7, mag: 14, res: 8, spd: 8, move: 4, range: [1, 3], crit: 15, xp: 200, gold: 150, ai: "boss", desc: "The banner that ate a kingdom. At half health it enrages and summons wraiths." },
  miremother: { name: "The Mire Mother", glyph: "M", color: "#26a69a", hp: 86, atk: 9, def: 5, mag: 15, res: 9, spd: 6, move: 3, range: [1, 3], crit: 10, xp: 140, gold: 100, ai: "boss", desc: "She roots the whole marsh to her will." },
  ashwolf: { name: "Cindermaw, Ash Wolf", glyph: "C", color: "#ff7043", hp: 78, atk: 16, def: 4, mag: 6, res: 4, spd: 12, move: 7, range: [1, 1], crit: 25, xp: 130, gold: 90, ai: "boss", desc: "It hunts the slowest first. Do not be slowest." },
};
export const STATUSES = {
  burn: { name: "Burn", icon: "🔥", color: "#ff7043", desc: "3 damage at turn start." },
  poison: { name: "Poison", icon: "☠", color: "#9ccc65", desc: "2 damage at turn start, ignores armour." },
  stun: { name: "Stun", icon: "✶", color: "#fff176", desc: "Loses next activation." },
  root: { name: "Root", icon: "❀", color: "#66bb6a", desc: "Cannot move." },
  slow: { name: "Slow", icon: "❄", color: "#81d4fa", desc: "-2 Move, acts later." },
  haste: { name: "Haste", icon: "≋", color: "#ffd54f", desc: "+2 Move, +3 damage, acts sooner." },
  shield: { name: "Shield", icon: "⛨", color: "#90caf9", desc: "Halves incoming damage." },
  weaken: { name: "Weaken", icon: "▽", color: "#b39ddb", desc: "-4 damage dealt." },
  vulnerable: { name: "Vulnerable", icon: "◎", color: "#ff8a80", desc: "+4 damage taken." },
  regen: { name: "Regen", icon: "✚", color: "#a5d6a7", desc: "Heals 4 at turn start." },
  mark: { name: "Marked", icon: "⌖", color: "#ff5252", desc: "+15% to be hit, +2 damage taken." },
};
export const RELICS = [
  { id: "thorncrown", name: "Thorn Crown", icon: "♛", desc: "Flanking hits deal +4 damage.", tag: "flank" },
  { id: "dawnbell", name: "Dawn Bell", icon: "🔔", desc: "Healing is +50% stronger.", tag: "heal" },
  { id: "ironroot", name: "Ironroot Charm", icon: "♣", desc: "Units in forest/fort gain +2 defence.", tag: "terrain" },
  { id: "swiftboots", name: "Vale Runner Boots", icon: "➤", desc: "Every hero gains +1 Move.", tag: "move" },
  { id: "emberheart", name: "Ember Heart", icon: "♥", desc: "Burn and Poison tick for +2.", tag: "dot" },
  { id: "oathstone", name: "Oathstone", icon: "◆", desc: "Heroes below half HP deal +3 damage.", tag: "desperate" },
  { id: "glasslens", name: "Glass Lens", icon: "◎", desc: "+10% hit and +10% crit for ranged heroes.", tag: "ranged" },
  { id: "wardbanner", name: "Ward Banner", icon: "⚑", desc: "First hit each battle is halved for every hero.", tag: "ward" },
  { id: "bloodthorn", name: "Bloodthorn", icon: "✿", desc: "Kills heal the killer for 5 HP.", tag: "lifesteal" },
  { id: "stormcoil", name: "Storm Coil", icon: "⚡", desc: "Abilities cool down 1 round faster (min 1).", tag: "cooldown" },
  { id: "gravecandle", name: "Grave Candle", icon: "🕯", desc: "Fallen heroes return at 1 HP once per battle (not permadeath).", tag: "revive" },
  { id: "goldenacorn", name: "Golden Acorn", icon: "●", desc: "+40% gold from every battle.", tag: "gold" },
  { id: "moonmirror", name: "Moon Mirror", icon: "☾", desc: "Counterattacks always hit.", tag: "counter" },
  { id: "ashcloak", name: "Ash Cloak", icon: "≋", desc: "Heroes in forest are 25% harder to hit.", tag: "evade" },
  { id: "warhorn", name: "War Horn", icon: "♫", desc: "Your squad acts first in round 1.", tag: "initiative" },
  { id: "stoneheart", name: "Stoneheart", icon: "■", desc: "Every hero gains +6 max HP.", tag: "hp" },
  { id: "frostbrand", name: "Frostbrand Sigil", icon: "❄", desc: "Magic hits also Slow for 1 round.", tag: "frost" },
  { id: "sunseal", name: "Sun Seal", icon: "☀", desc: "Cleric/Druid abilities heal allies nearby for 3.", tag: "sun" },
  { id: "trapkit", name: "Trapmaster Kit", icon: "⚙", desc: "Engineer/Rogue abilities gain +1 range.", tag: "range" },
  { id: "bannerofvale", name: "Banner of the Vale", icon: "⚐", desc: "Adjacent allies give each other +2 damage (formation).", tag: "formation" },
];
export const UPGRADES = [
  { id: "atk", name: "Sharpened Arms", icon: "⚔", desc: "Chosen hero +2 Attack/Magic." },
  { id: "hp", name: "Hardened", icon: "♥", desc: "Chosen hero +8 max HP and heal 8." },
  { id: "def", name: "Fitted Armour", icon: "⛨", desc: "Chosen hero +2 Defence/Resistance." },
  { id: "spd", name: "Quickened", icon: "≋", desc: "Chosen hero +2 Speed (acts sooner)." },
  { id: "move", name: "Pathfinder", icon: "➤", desc: "Chosen hero +1 Move." },
  { id: "crit", name: "Keen Eye", icon: "◎", desc: "Chosen hero +12% crit." },
  { id: "healall", name: "Field Hospital", icon: "✚", desc: "Heal the whole squad to full." },
  { id: "gold", name: "War Chest", icon: "●", desc: "Gain 60 gold." },
];
export const EPITHETS = ["the Unbowed", "of the Vale", "Thornfriend", "the Patient", "Banner-Bearer", "the Scarred", "of Ashes", "the Swift", "Oathkeeper", "the Quiet"];
export function classOf(unit) { return CLASSES[unit.cls] || ENEMIES[unit.cls] || BOSSES[unit.cls]; }
