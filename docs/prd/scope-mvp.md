# Sufob — MVP Scope

> Agreed scope baseline. This is the reference on which the PRD will be written.
> Supersedes any prior version discussed in conversation. If something is not here, it is not agreed.

---

## 1. Problem Framing

### Core Player Pain Point

A solo player who wants a self-contained, screen-based tactical turn‑based RPG experience has no satisfying zero‑paywall alternative. Commercial tactical RPGs in the DOFUS tradition either lock progression behind monetization, require persistent online accounts/network connectivity, or bundle crafting and profession systems that add grind rather than tactical depth. Players who want to explore connected screen‑maps, trigger visible overworld monsters into grid combat, and progress a single character through leveling, stat allocation, spell learning, and equipment—without multiplayer obligations, crafting chores, or pay‑to‑win friction—have no focused single‑player product that respects their time.

### Current Alternatives & Limitations

- **Commercial MMORPG‑style tactical RPGs:** Offer overworld exploration and grid combat but require online accounts, network connectivity, and often monetize progression, cosmetics, or convenience. _Limitation:_ Violates the single‑player, offline‑first, zero‑paywall requirement; introduces account/auth state and data‑loss risk out of scope for a solo MVP.
- **Single‑player CRPGs and tactics games:** Provide deep tactical combat and character progression but are typically premium, paid products with fixed scope and no mod‑friendly, engine‑replaceable simulation kernel. _Limitation:_ Not an open, extensible, self‑contained project a full‑stack engineer can own end‑to‑end; cost and licensing barriers apply.
- **RO‑style or RO‑private‑server emulators:** Single‑player‑adaptable but built around multiplayer server architecture, crafting economies, and account systems. _Limitation:_ Inherits multiplayer netcode, crafting/professions, and monetization surface area that must be stripped before a solo MVP can ship.
- **Generic tactical‑combat prototypes:** Focus on combat grids without connected overworld maps, visible monster encounters, or persistent character progression. _Limitation:_ Missing the screen‑map → monster → encounter → progression loop that defines the DOFUS‑inspired experience.

---

## 2. Target Player & Boundaries

### Primary Target Player Profile

- **Solo full‑stack builder/player:** A developer who wants to build and play a self‑contained single‑player tactical RPG, owning the full stack (simulation kernel, rendering, persistence) end‑to‑end. Values headless‑testable combat math, replaceable view layer, and local save files over online services.
- **DOFUS‑style tactical RPG fan:** Wants screen/zone‑based maps with visible overworld monsters that trigger turn‑based grid combat using Action Points (AP / PA) and Movement Points (MP / PM), plus single‑character progression (leveling, stat allocation, spell learning, equipment).

### Explicit Non‑Goals (Out of Scope for MVP)

- **Multiplayer / MMO / networking:** No real‑time or turn‑based multiplayer, no accounts, no authentication, no server‑authoritative state, no netcode, no PvP or co‑op. SUFOB is strictly single‑player and offline by design.
- **Monetization / paywalls / pay‑to‑win:** No in‑app purchases, no premium currency, no battle passes, no gated content, no ads, no billing. The game is free and complete as a single‑player experience.
- **Crafting / professions (métiers):** No gathering, crafting, recipe, or profession economy. Character power comes from leveling, stats, spells, and equipment only—not from crafting grind.
- **Mobile‑only or mobile‑first distribution:** MVP targets a browser‑native or desktop‑wrapped web build; dedicated mobile UX, touch controls, and app‑store packaging are deferred.

### Edge Cases & Open Questions (Resolve Before Locking Implementation)

- **Exact tech stack:** Decided (ADR-001, accepted 2026-12-04; ADR-002, accepted 2026-12-04/05). Renderer: PixiJS v8 with an HTML/CSS/React HUD overlay. Desktop wrapper (ADR-003) remains open. No renderer or framework choice remains open for the MVP view layer.
- **Save / persistence mechanism:** Not yet decided. Options include browser localStorage, IndexedDB, or local file saves via a Tauri Rust capability layer. The contract is "local, single‑player save files"; the implementation is open.
- **Combat grid geometry:** Decided (ADR-002, accepted 2026-12-04/05). MVP: orthogonal square grid (integer `(x, y)` cells, origin top-left, x east, y south, row-major storage index, 4-way movement, Manhattan heuristic, step cost 1 MP). Diamond isometric is deferred. The decision is now locked before map/art tooling is committed. Grid geometry directly affects map tooling (Tiled vs LDtk), pathfinding, and line‑of‑sight (Supercover LoS) implementation; implementation follows the locked decision.
- **Map transition semantics:** Screen‑to‑screen zone connections (DOFUS‑style) vs seamless open‑world movement. MVP assumes connected screen/zone maps with explicit transitions; the exact transition UI and loading behavior are open.
- **Monster group spawning and encounter triggers:** Visible overworld monsters initiate combat on contact or proximity; spawn rules, respawn timers, and group composition are not yet specified and require design validation.
- **Progression curve:** XP per level, stat‑point allocation per level, spell‑unlock levels, and equipment stat budgets are open design parameters requiring balance tuning via headless simulation tests.

---

## 3. MVP Scope & MoSCoW Prioritization

### Must Have (Release Requirements)

- **[Must Have] Single playable character core loop:** One player character that levels up by gaining XP, allocates stat points on level‑up, learns/unlocks spells, and equips/unequips items. Character state persists locally between sessions.
- **[Must Have] Connected screen/zone maps:** DOFUS‑style discrete screens or zones connected by exits/transitions. Maps are navigable on foot; no seamless open world.
- **[Must Have] Visible overworld monsters:** Creatures/monsters are placed visibly on the map. Contact or proximity with a monster initiates a turn‑based encounter, transitioning from exploration to combat.
- **[Must Have] Turn‑based grid combat with AP / MP:** Combat occurs on a grid. Each combatant has Action Points (AP / PA) and Movement Points (MP / PM) per turn. Spending AP on spells/attacks and MP on movement is the core tactical loop. Combat ends when all enemies are defeated or the player flees/wins, returning to the map with loot/XP rewards.

### Should Have / Could Have (Strictly Scrutinized)

These are nice‑to‑have candidates. Each is challenged against scope creep and deferred unless it can be added with zero risk to the Must Have loop.

- **[Could Have] Multiple playable characters / party system:** _Pushback:_ Adds party AI, formation, shared XP, and multi‑character equipment management. Deviates from the single‑character MVP focus. Deferred unless trivial to layer on top of the single‑character state machine.
- **[Could Have] Equipment with rarity tiers and affixes:** _Pushback:_ Introduces loot tables, affix generation, and balance tuning beyond the MVP's stat‑allocation loop. Basic equippable items (weapon, armor, accessory) with flat stat bonuses are in scope; rarity/affix complexity is deferred.
- **[Could Have] Spell visual effects and animations:** _Pushback:_ Animation state machine and visual asset pipeline add renderer coupling before combat math is validated headlessly. Spells function as AP‑costed effects with text/log feedback first; polish is post‑MVP.
- **[Could Have] Multiple maps / zones beyond a starter area:** _Pushback:_ Each zone requires map art, monster placement, exit connections, and encounter balancing. MVP ships with one connected zone chain sufficient to demonstrate the exploration→combat→progression loop; additional zones are content expansion, not scope.
- **[Could Have] Save‑slot management (multiple saves, save naming):** _Pushback:_ A single auto‑save / single save slot satisfies the MVP persistence contract. Multiple slots add UI, conflict resolution, and migration risk. Deferred unless a second save slot is truly zero‑cost.

### Won't Have (Explicit Out of Scope)

- **[Won't Have] Crafting / professions (métiers):** No gathering, crafting recipes, profession levels, or crafting‑based gear progression. _Rationale:_ Crafting is an economy and grind layer that contradicts the "tactical depth without chores" design goal. Character power flows exclusively from leveling, stats, spells, and equipment. Removing crafting also removes recipe databases, material nodes, and crafting UI from MVP scope.
- **[Won't Have] Multiplayer, networking, or accounts:** No real‑time or asynchronous multiplayer, no user accounts, no authentication, no server‑authoritative state, no netcode. _Rationale:_ Multiplayer demands server infrastructure, synchronization, latency handling, security, and data‑loss guards that dwarf a solo MVP. Single‑player offline play eliminates an entire category of architectural risk and lets the simulation kernel stay local and headless‑testable.
- **[Won't Have] Monetization, paywalls, or pay‑to‑win mechanics:** No in‑app purchases, premium currency, gated content, battle passes, ads, or billing. _Rationale:_ Monetization introduces payment providers, entitlement servers, purchase restoration, and refund handling—operational complexity with no bearing on proving the single‑player tactical loop. Zero friction is a core product value; any payment surface violates it.
- **[Won't Have] Mobile‑only or native mobile distribution:** No dedicated mobile app, touch‑first UI, or app‑store packaging. _Rationale:_ Mobile adds separate platform UX, input handling, and distribution overhead. MVP targets a web‑native build (optional desktop wrapper) where keyboard/mouse and browser DevTools serve a full‑stack developer best.

---

## 4. Assumptions & Open Questions Register

The following items are explicitly **not settled facts**, except where a decision is recorded under each item. Items still open must be resolved during technical discovery before implementation details are locked:

1. **Tech stack:** Decided (ADR-001, accepted 2026-12-04; ADR-002, accepted 2026-12-04/05). Renderer: PixiJS v8, HUD overlay: HTML/CSS/React. Optional desktop wrapper: ADR-003 (open). Decision made on qualitative grounds; benchmarking and spike findings (ADR-001 F1/F6) are pending validation.
2. **Save / persistence:** Browser localStorage, IndexedDB, or local file via wrapper capability layer. Contract: local, single‑player save files; mechanism TBD.
3. **Combat grid geometry:** Decided (ADR-002, accepted 2026-12-04/05). MVP: square orthogonal. Affects map tooling, pathfinding, and LoS; decision locked before map/art commitment; diamond isometric deferred.
4. **Map transition semantics:** Screen/zone transitions with explicit loading vs seamless movement. MVP assumes zone‑based transitions; UI details TBD.
5. **Monster spawning & encounter triggers:** Spawn rules, respawn, group composition, and trigger distance TBD.
6. **Progression curve:** XP per level, stat points per level, spell unlock levels, equipment stat budgets TBD; validated via headless simulation tests, not player data.

No market statistics, user‑research numbers, or unagreed features are asserted in this document. Every scope item above is grounded only in the stated project context and design intent.
