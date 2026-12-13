# Thornbanner: Ashes of the Vale

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/daviddika/best-turn-based-tactics-game-20261213-1600/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/daviddika/best-turn-based-tactics-game-20261213-1600/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

Six banners burned in one night. The seventh learned to walk. Raise the
Thornbanner, command your squad across the Vale, and destroy Vael, the
Hollow Standard — before it eats every oath you have left.

**Thornbanner** is a complete turn-based tactics game in the browser:
a 14×10 grid, individual initiative turn order, move/attack range overlays,
damage forecasts that explain themselves, and an enemy force to defeat on
every map. Everything is drawn in code on a 1280×720 canvas and every sound
is synthesized with WebAudio. No assets, no network, no build step.

## The campaign

- **7 handcrafted maps** with different objectives: rout the Thornwood
  ambush, seize the Drowned Ford gate, slay the Mire Mother, defend
  Emberwatch's shrine for 6 rounds, escape Cindermaw the Ash Wolf, break
  the Bone Procession, and face **Vael, the Hollow Standard** — a boss who
  enrages at half health and summons wraiths. Two earlier bosses root your
  whole squad or hunt your slowest hero.
- **8 hero classes**, each with distinct silhouette, weapon, stats and two
  cooldown abilities: Knight (shieldwall, banner charge), Archer (pinning
  shot, volley), Mage (fireball, frostbind), Cleric (mend, dawn nova),
  Rogue (venom, smoke step), Lancer (trample, sweep), Druid (entangling
  roots, grove's gift), Engineer (shock snare, overcharge).
- **12 enemy kinds** with different AI — hunters focus the wounded, archers
  and casters keep their distance and curse, grave menders heal, wraiths fly
  over rivers, brutes hold ground, and everyone prefers forest, hill and fort.
- **Terrain that changes the plan**: forest (+2 Def, 20% avoid), hills
  (+damage and +1 ranged reach), forts/villages/shrines (healing, cleansing),
  rivers and mountains (impassable), marsh (poison), lava (burn), bridges,
  roads, gates and escape tiles — all with movement costs in the pathfinder.
- **Class passives** that reward positioning: knights shelter adjacent allies,
  archers crit from forest/hill, mages feed on Burning foes, clerics mend
  neighbours each turn, rogues flank harder, lancers gain charge momentum,
  druids ignore forest/marsh costs, engineers exploit Marked targets.
- **Positioning with teeth**: flanking (+damage/hit/crit), height, formation
  bonuses for adjacent allies, counterattacks, and 11 status effects —
  Burn, Poison, Stun, Root, Slow, Haste, Shield, Weaken, Vulnerable,
  Regen and Marked.
- **Between battles, draft one of three**: a new recruit, a hero upgrade, or
  one of **20 relics** (Thorn Crown, Dawn Bell, Grave Candle, War Horn…)
  that bend flanking, healing, cooldowns, initiative and more. Heroes gain
  XP and level up; optional **permadeath** makes every loss permanent.
- **More modes**: seeded **Skirmish** on six terrain themes, a shared
  **Daily** battle, and **Endless** waves that scale until the banner falls.
  Progress saves in your browser.

## How to play

Units act one at a time in **initiative order** (the bar at the top; Haste
acts sooner, Slow later). On a hero's turn: click a **blue tile** to move,
then click a **red foe** — the forecast shows damage, hit%, crit%, whether
they counter, and *why* — and click again to strike. Or use an ability
(purple tiles), then Wait. Press **T** to reveal the enemy threat zone
before ending a turn in the open.

### Controls

- **Mouse** — move, attack, abilities, menus; hover anything to inspect it.
- **WASD / arrows + Enter** — grid cursor and confirm. **Tab** — inspect next unit.
- **1 / 2** — abilities. **Space** — wait/end turn. **T** — threat zone.
- **H** — help. **M** — mute. **Esc** — cancel / menu. Right-click cancels targeting.

## Running it

Open `game/index.html` in a browser, or serve the folder:

```sh
node serve.ts          # http://localhost:8080/
```

Add `?seed=your-seed` for deterministic skirmishes, or stage the showcase
scenes with `?shot=battle`, `?shot=boss`, `?shot=campaign`, `?shot=draft`.

## Layout

- `game/` — the static game (`index.html`, `style.css`, `src/` modules:
  seeded RNG, class/ability/relic data, terrain + campaign maps, battle
  engine with AI, canvas renderer, synthesized audio, input/flow, staging).
- `main.ts` — packages `game/` and `screenshots/` into the output directory
  and writes the dossier.
- `serve.ts` — tiny standard-library static server for local play.
