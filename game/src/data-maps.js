// Terrain rules and the seven handcrafted campaign maps of the Vale, plus
// skirmish/daily/endless generation parameters. Legend:
// . plain  F forest  H hill  ~ water  # mountain  T fort  = road
// M marsh  S shrine  B bridge  L lava  V village  G gate(seize)  X escape
export const TERRAIN = {
  ".": { name: "Plain", cost: 1, def: 0, avoid: 0, color: "#5d7a45", dark: "#4a6336", desc: "Open ground." },
  "=": { name: "Road", cost: 1, def: 0, avoid: 0, color: "#9a8a68", dark: "#7d7054", desc: "Fast marching." },
  "F": { name: "Forest", cost: 2, def: 2, avoid: 20, color: "#2e5d3a", dark: "#21452b", desc: "+2 Def, 20% avoid, costs 2 Move." },
  "H": { name: "Hill", cost: 2, def: 1, avoid: 10, color: "#8a7a4d", dark: "#6e613c", desc: "+1 Def, +1 range & damage from height, costs 2." },
  "~": { name: "River", cost: 99, def: 0, avoid: 0, color: "#2b5f8a", dark: "#1f4a6e", desc: "Impassable except flying units." },
  "#": { name: "Mountain", cost: 99, def: 0, avoid: 0, color: "#6b6f7a", dark: "#4c5058", desc: "Impassable. Blocks nothing but feet." },
  "T": { name: "Fort", cost: 1, def: 3, avoid: 15, color: "#7d7466", dark: "#5e574b", desc: "+3 Def, heals 4 HP each round." },
  "M": { name: "Marsh", cost: 2, def: 0, avoid: 0, color: "#4d6b5a", dark: "#3a5345", desc: "Costs 2 Move; ending here Poisons." },
  "S": { name: "Shrine", cost: 1, def: 1, avoid: 10, color: "#a08c5a", dark: "#7d6e45", desc: "Heals 6 HP, cleanses statuses." },
  "B": { name: "Bridge", cost: 1, def: 0, avoid: 0, color: "#8a6a45", dark: "#6e5436", desc: "A narrow crossing. Hold it." },
  "L": { name: "Lava", cost: 2, def: 0, avoid: 0, color: "#b34a26", dark: "#8a3519", desc: "Costs 2; ending here Burns for 5." },
  "V": { name: "Village", cost: 1, def: 2, avoid: 10, color: "#97785a", dark: "#755d44", desc: "+2 Def, heals 3 HP each round." },
  "G": { name: "Gate", cost: 1, def: 2, avoid: 10, color: "#8a2f3a", dark: "#66222b", desc: "Seize this tile to win." },
  "X": { name: "Escape", cost: 1, def: 0, avoid: 0, color: "#3a7d8a", dark: "#2b5f68", desc: "Reach here to escape." },
};
export const COLS = 14, ROWS = 10;
// spawns: hero start tiles (left), foes: [kind, x, y, levelBonus]
export const CAMPAIGN = [
  { id: "m1", name: "1 · Thornwood Ambush", objective: "rout", objText: "Rout the enemy: defeat every foe",
    intro: "Thorn imps have cut the Vale road. Wren saw their banner — black thorns on ash. Drive them from the wood.",
    rows: ["....FF....FF..","..F....HH...F.","....F......~..",".V...FF...~~..","....F....B....","..HH....~~.F..","....F..~~...T.",".F.....B...F..","...FF....HH...","....F.....F..."],
    spawns: [[1,4],[1,5],[0,4],[0,6],[2,5],[1,3]], foes: [["imp",11,2],["imp",12,5],["hound",10,7],["gloomarcher",12,1],["imp",9,4],["cultist",13,4]] },
  { id: "m2", name: "2 · The Drowned Ford", objective: "seize", objText: "Seize the Gate (red tile) with any hero",
    intro: "The river took the bridge toll and the toll-keeper both. Cross under fire and take the far gatehouse.",
    rows: ["....F..~~..F..","..HH...~~.HH..",".......~~.....",".F.....B...F..","....F..~~..T..","..V....~~.....",".......B...G..",".HH....~~..F..","....F..~~.....","..F....~~..F.."],
    spawns: [[1,3],[1,6],[0,4],[0,5],[2,4],[1,5]], foes: [["gloomarcher",11,2],["cultist",10,4],["boar",9,6],["imp",10,7],["gloomarcher",12,8],["boneknight",11,6]] },
  { id: "m3", name: "3 · Mire Mother's Tithe", objective: "boss", objText: "Defeat the Mire Mother",
    intro: "Villages pay the marsh in grain, then in names. The Mother has come to collect in person.",
    rows: ["..M..F....M...",".M...MM..F..M.","....M....S....",".F..MM..M...F.","....M......M..","..V...MM..F...",".M....M....M..","....F..MM.....","..M......F..M.","...F..M....F.."],
    spawns: [[1,4],[1,5],[0,3],[0,6],[2,5],[1,7]], foes: [["witch",10,2],["imp",9,5],["imp",11,7],["hexer",12,4],["mender",12,6],["miremother",12,5]] },
  { id: "m4", name: "4 · Hold Emberwatch", objective: "defend", rounds: 6, objText: "Defend the Shrine for 6 rounds",
    intro: "Emberwatch fort is the Vale's last bell-tower. Hold the shrine until the relief horn sounds — six rounds.",
    rows: ["..F....HH..F..","....T......T..",".HH...FF......","....F....F.HH.","..V...S...F...","....F....F....",".HH...FF...HH.","....T......T..","..F....HH..F..","......F......."],
    spawns: [[5,4],[6,4],[6,5],[5,3],[7,4],[6,6]], foes: [["hound",12,1],["imp",12,4],["boar",12,8],["cultist",13,4],["gloomarcher",11,2],["hound",1,1],["imp",1,8],["boar",0,4]] },
  { id: "m5", name: "5 · Ash Wolf Run", objective: "escape", objText: "Escape: get 3 heroes to the blue tiles",
    intro: "Cindermaw hunts the column through burning pines. You cannot kill smoke — run, and cover each other.",
    rows: ["..F..L....F.X.",".F...LL..F..X.","....F..L...F..","..HH...F..HH..",".F..L.....F.X.","....LL..F.....","..F...L...F...",".HH..F..L..HH.","....F....L....","..F....F...F.."],
    spawns: [[0,4],[0,5],[1,4],[1,6],[0,3],[2,5]], foes: [["ashwolf",7,4],["hound",6,2],["hound",8,7],["imp",9,4],["gloomarcher",10,2],["cultist",10,7]] },
  { id: "m6", name: "6 · The Bone Procession", objective: "rout", objText: "Rout the procession: defeat every foe",
    intro: "Dead knights march the old king's road, banners high, eyes empty. Break the procession before it reaches the Vale.",
    rows: ["..F..====..F..","....F====F....",".HH..====..HH.",".....====.....","..V..====..T..",".....====.....",".F...====...F.","....F====F....","..HH.====.HH..",".....====..F.."],
    spawns: [[1,4],[1,5],[0,3],[0,6],[2,4],[2,6]], foes: [["boneknight",8,2],["boneknight",9,5],["mender",11,4],["hexer",10,7],["wraith",9,1],["ogre",11,5],["gloomarcher",12,3]] },
  { id: "m7", name: "7 · The Hollow Standard", objective: "boss", objText: "Destroy Vael, the Hollow Standard",
    intro: "At the Vale's heart the black banner stands planted in ash. Every oath it ate marches behind it. End it.",
    rows: ["..F..#....#F..","....F..TT..F..",".HH....S...HH.","....F..L..F...","..V...L.L...T.","....F.LLL.F...",".HH....L...HH.","....F..TT..F..","..F....#....F.",".....F....F..."],
    spawns: [[1,4],[1,5],[0,3],[0,6],[2,5],[1,7]], foes: [["wraith",10,2],["boneknight",9,4],["mender",12,4],["hexer",11,7],["ogre",10,6],["hollow",12,5]] },
];
export const BOSS_KIND = { miremom: "miremom", ashwolf: "ashwolf", hollow: "hollow" };
export const SKIRMISH_THEMES = [
  { name: "Thornwood Skirmish", pal: ["F","F","F","H","."] },
  { name: "River Crossing", pal: ["~","B","F","H","."] },
  { name: "Ashen Fields", pal: ["L","H","F",".","T"] },
  { name: "Mire Ambush", pal: ["M","M","F","S","."] },
  { name: "Village Defence", pal: ["V","F","T","H","."] },
  { name: "Highland Pass", pal: ["#","H","H","F","."] },
];
export const ENDLESS_WAVES = [
  "Wave of Thorns", "Hounds of Ash", "The Chanting Dark", "Bone and Banner",
  "Witches' Tithe", "The Procession Returns", "Wraith Weather", "Vael's Shadow",
];
export const LORE = [
  "The Vale kept seven banners. Six burned in one night; the seventh learned to walk.",
  "A thornbanner is planted, never carried. Whoever pulls it up commands the Vale — or feeds it.",
  "Clerics of the Dawn ring bells at graves so the dead remember which way is down.",
  "Forest, hill and fort are the oldest soldiers. They never rout; they only wait.",
  "Flank a foe and even a dagger becomes a verdict. Formation is a wall that walks.",
  "The Mire Mother collects names. Pay in grain, pay in gold — never, ever pay in names.",
  "Engineers of Emberwatch swear a snare is just a prayer with a spring in it.",
  "Vael was a standard-bearer who would not drop the banner. The banner noticed.",
];
