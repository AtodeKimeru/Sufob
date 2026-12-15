# Design (view addendum): Playable Combat Fight

- **Change:** `suf-52-playable-fight` (Jira SUF-52), branch `feature/SUF-52-playable-fight`
- **Scope of this file:** `packages/view/**` only. This is an addendum to `design.md`, which simulation-architect / spec-driven-dev own; it does not replace it and it does not restate the kernel decisions.
- **Author:** view-planner. Reviewer: adversarial-reviewer. Builder: view-developer.
- **Requirements implemented here:** `openspec/changes/suf-52-playable-fight/specs/combat-view/spec.md` (4 ADDED requirements). The kernel side (damage on cast, `evaluateCombat`, `runEnemyTurn`) is owned by simulation-architect and is consumed, never designed, here.

## 1. What I verified on disk before planning

Read on this branch, not from memory:

- `openspec/changes/suf-52-playable-fight/` contains only `proposal.md` and `specs/combat-view/spec.md`. **There is no `design.md` and no `tasks.md` yet**, and no `kernel-contract` delta. This addendum was written against the proposal plus the `combat-view` spec.
- `packages/view/**` is the ADR-001 F3 scaffold: `src/main.tsx` mounts an empty `CanvasController` and renders `HudRoot`, which returns `null`; `src/projection.ts` is a real orthogonal projection with 7 passing tests; `index.html` has `#canvas-root` and `#hud-root` and no styles.
- `packages/kernel/src/combat/` has `startCombat`, `endTurn`, `getActiveCombatant`, `castSpell(state, spellId)` (AP only, **no target, no damage**), `types.ts`, `turn-order.ts`, `index.ts`. `castSpell` does not yet take `targetId`; `evaluateCombat` and `runEnemyTurn` do not exist.
- **The kernel has no event type, event list or reducer.** `grep -i event` over `packages/kernel/src` matches one comment in `astar.ts`. `openspec/specs/kernel-contract/spec.md` has no Event union. This is the single most consequential fact for this plan (see D6 and Risk R2).
- `docs/adr/ADR-001-renderer.md`, `docs/adr/ADR-002-grid-projection.md`, `docs/adr/ADR-003-persistence-desktop-packaging.md` are all **Accepted**. ADR-003 is no longer open; the brief's "ADR-003 still open" is stale.
- `docs/frontend-standards.md` **exists** (Accepted baseline, 12 sections) and restates ADR-001 §2.4 for the view. It is not an open question any more.
- `packages/view/src/map/visuals.ts` (ADR-002 §2.4 / F5) **does not exist**. This change does not add it: there is no Tiled file in scope.
- Root `vitest.config.ts` includes `packages/*/test/**/*.test.ts` — **`.ts` only, not `.tsx`** — and `packages/kernel/package.json` resolves `@sufob/kernel` to `dist/index.js`. Both facts constrain the test plan (§8).
- `node_modules/` is not present in this checkout, so `pixi.js@8.23.0` typings could not be inspected. Every PixiJS call below is marked "verify against typings" where it matters (Risk R4).

## 2. Governing rules, quoted

These are the constraints the builder must not re-litigate. Quotes are from the merged ADR files.

- **ADR-001 §2.1:** "The view initialises PixiJS with `preference: 'webgl'`, which is also the v8 default. WebGPU is not used in the MVP." Pins: `pixi.js 8.23.0`, `react 19.3.1`, `react-dom 19.3.1`.
- **ADR-001 §2.3:** "The renderer never decides projection. A single pure module in `packages/view`, `projection`, exports the only coordinate transform: `gridToScreen(x, y)` and `screenToGrid(px, py)` … Draw order (depth sorting) is part of the same module. It is plain TypeScript with no PixiJS import, so it can be unit-tested headlessly."
- **ADR-001 §2.3:** "The `zIndex` PixiJS actually sorts on is `depthKey(x, y) * 2 + layerOrder`, written when an object's cell or category changes, never every frame. This assumes at most one ground tile and at most one entity per cell; the kernel's grid model (`kernel-contract`) must hold that invariant, or this scheme needs a third slot before it is implemented."
- **ADR-001 §2.3:** "`sortableChildren` re-sorts a container only when it is marked dirty by a `zIndex` write or a child add, so there is no per-frame sort by design."
- **ADR-001 §2.4 item 3:** "One `CanvasController` owns the PixiJS `Application`, the tile layers, entity sprites and the debug layer. It is created outside React and mounted into one DOM element. React never creates, holds or reconciles a PixiJS object, so no PixiJS-React binding library is used."
- **ADR-001 §2.4 item 4:** "React components receive HUD view models … derived from kernel snapshots, at most once per applied kernel event. No per-cell or per-frame data crosses into React."
- **ADR-001 §2.4 item 6:** "Pointer and keyboard events go through `screenToGrid` and a pure `InputMapper`, which emits typed kernel Commands. The view does not validate rules; the kernel returns an error for an invalid Command and the view shows it."
- **ADR-002 §2.2:** "`gridToScreen(x, y) = (originX + x * tileSize, originY + y * tileSize)`." … "`screenToGrid(px, py) = (floor((px - originX) / tileSize), floor((py - originY) / tileSize))`, or "no cell" when the result is outside the map." … "`depthKey(x, y) = y * width + x`. Draw order is row-major, and `zIndex = depthKey * 2 + layerOrder` follows ADR-001 §2.3 with `layerOrder` 0 for ground and 1 for entities."
- **ADR-002 §2.2:** "`tileSize` is a positive integer view constant, initially 64, and equals the map's `tilewidth` so drawing and picking use the same unit."
- **ADR-002 §2.1:** "One combatant per cell is a kernel invariant. ADR-001 §2.3 depends on it for `zIndex = depthKey(x, y) * 2 + layerOrder`; a second entity on a cell would need a third layer slot."
- **ADR-002 §2.4:** "The view never computes collision or LoS." The view may *read* `MapRules.collision` to choose a tile colour; it never derives a rule from it.
- **`docs/frontend-standards.md` §10:** "Pure modules (projection, input mapper) are tested headlessly in the Node environment (no DOM API). Canvas controller and HUD shells are covered by typecheck/lint."

One wording mismatch to be aware of: `combat-view` spec scenario "Each combatant is positioned by the projection" says the sprite's "depth order is `projection.depthKey({ x, y })`", while ADR-001 §2.3 says the value written to `zIndex` is `depthKey * 2 + layerOrder`. The plan satisfies both: `depthKey` stays as the depth component (and stays tested), and the canvas writes `zIndexFor(cell, layer)` (§5). No behaviour is ambiguous; only the sentence differs.

## 3. File plan

All paths under `packages/view/`. "Change" = the file exists and is rewritten; "New" = create.

| Path | Action | Exports | Responsibility |
| --- | --- | --- | --- |
| `src/projection.ts` | Change | `OrthogonalProjectionConfig`, `Projection`, `createOrthogonalProjection`, **new** `LAYER_ORDER`, `LayerName`, `zIndexFor` | The only coordinate transform and the only depth-sort formula. No PixiJS import. |
| `src/canvas/CanvasController.ts` | Change | `CanvasController`, `CanvasControllerOptions` | Owns the single PixiJS `Application`, the tile objects and the entity objects. `mount` / `render` / `destroy`. Emits raw pointer pixels; never picks a cell. |
| `src/canvas/snapshot.ts` | New | `CanvasSnapshot`, `CanvasCombatant`, `buildCanvasSnapshot`, `tileCells` | Pure `CombatState` → render snapshot, plus the pure row-major cell list used for the tile loop. No DOM, no PixiJS. |
| `src/hud/view-model.ts` | New | `HudViewModel`, `HudCombatant`, `HudSpell`, `HudStatus`, `buildHudViewModel` | Pure `CombatState` → coarse HUD view model (spec requirement 1). No React, no DOM. |
| `src/hud/HudRoot.tsx` | Change | `HudRoot`, `HudRootProps` | Layout shell: status notice, round header, two combatant panels, spell bar, log, outcome banner. No game logic. |
| `src/hud/RoundIndicator.tsx` | New | `RoundIndicator` | `Round {n}` + whose turn it is. |
| `src/hud/CombatantPanel.tsx` | New | `CombatantPanel` | Name, HP bar with `hp/maxHp`, AP, MP, active/defeated styling. |
| `src/hud/SpellBar.tsx` | New | `SpellBar` | One button per known spell; `disabled` when not castable or not the player's turn; click → `onSelectSpell(id)`; selected spell highlighted. |
| `src/hud/CombatLog.tsx` | New | `CombatLog` | Renders the last N `LogEntry` values (N = 8), newest last, scrollable. |
| `src/hud/OutcomeBanner.tsx` | New | `OutcomeBanner` | `Victory` / `Defeat` banner; renders nothing while `ongoing`. |
| `src/input/commands.ts` | New | `CombatCommand`, `KernelCombatCommand` | The typed command union shared by input, HUD and loop. Types only. |
| `src/input/InputMapper.ts` | New | `mapPointer`, `mapKey`, `PointerMapping`, `InputContext`, `OccupantLookup`, `END_TURN_KEYS` | Pure gesture → command mapping through the injected `Projection` (spec requirement 3). No rule validation. |
| `src/game/log.ts` | New | `LogEntry`, `LogKind`, `appendEntry`, `describeTransition` | Derives one human-readable log line from a before/after `CombatState` pair plus an action label. Pure; reads only observable deltas. |
| `src/game/game-loop.ts` | New | `applyCommand`, `LoopInput`, `LoopResult`, `GameOutcome` | The single kernel transition: command → kernel → enemy phase → `{ state, log, outcome, error }` (spec requirement 4). |
| `src/game/fight-setup.ts` | New | `createFightSetup`, `FightSetup`, `FightSetupResult` | In-memory `MapRules`, two `Character` values, `startCombat` call. Pure and deterministic. |
| `src/main.tsx` | Change | none (entry point) | Wiring only: projection, controller, React root, loop, input routing, selection state. |
| `index.html` | Change | n/a | Layout + minimal styles so the HUD overlays the canvas without swallowing pointer events. |
| `test/projection.test.ts` | Change | n/a | Adds `zIndexFor` / `LAYER_ORDER` / uniqueness cases. |
| `test/canvas-snapshot.test.ts` | New | n/a | Snapshot projection, cell list count/order. |
| `test/hud-view-model.test.ts` | New | n/a | The three `combat-view` scenarios. |
| `test/input-mapper.test.ts` | New | n/a | The four `combat-view` scenarios plus empty-cell and unknown-key cases. |
| `test/game-loop.test.ts` | New | n/a | The four `combat-view` scenarios plus error surfacing, no-mutation, bounded enemy phase. |

No new dependency. No new package script (root `vitest`/`tsc -p packages/view/tsconfig.test.json` already cover `packages/view/test/**`). No CSS file (see D11).

## 4. Kernel contract consumed

The view imports **only** from the `@sufob/kernel` package root (`src/index.ts`), never a deep path.

| View file | Kernel exports used | Fields read |
| --- | --- | --- |
| `projection.ts` | `type Cell` | `x`, `y` |
| `canvas/snapshot.ts` | `type CombatState`, `type Cell`, `combatantsOnBoard` | `state.combatants[].{id, character.name, character.currentHp, character.maxHp, currentAp, currentMp}`, `state.turnOrder`, `state.activeIndex`, `state.playerId`, `state.board` (via `combatantsOnBoard` for cells), `state.board.bounds.{width,height}`, `state.board.mapId` |
| `hud/view-model.ts` | `type CombatState`, `getActiveCombatant`, `listKnownSpells`, `evaluateCombat` | active combatant's `id`, `currentAp`, `currentMp`, `character.{currentHp,maxHp,name,spells}`; `state.round`; `state.combatants`; `state.playerId`; outcome from `evaluateCombat(state)` |
| `input/InputMapper.ts` | `type Cell`, `type Projection` (view) | `occupantAt(cell)` callback supplied by the caller; no kernel state of its own |
| `game/game-loop.ts` | `castSpell`, `endTurn`, `getActiveCombatant`, `evaluateCombat`, `runEnemyTurn` | the whole `CombatState` before and after each call |
| `game/fight-setup.ts` | `type MapRules`, `type Character`, `type CharacterName`, `startCombat`, `createCharacter` | builds the input only |
| `main.tsx` | `combatantAt` | builds the `occupantAt` lookup for the input mapper |

Event types consumed: **none exist.** See D6.

`MapRules` fields the view reads: `mapId`, `mapClass`, `width`, `height`, `collision` (tile colour only), and `teamASpawns`/`teamBSpawns` as the source of the two placement cells. `blocksLoS` and `exits` are not read by this slice (no LoS, no map transitions).

## 5. Projection and depth sorting

`src/projection.ts` keeps its current shape for the three existing members (`gridToScreen(cell)`, `screenToGrid(px, py)`, `depthKey(cell)`), because `test/projection.test.ts` already pins them and ADR-001 §2.3 only requires the transform to live in this module. ADR-002 §2.2 writes `gridToScreen(x, y)` with two scalars; the existing `Cell`-object signature is a cosmetic divergence in the same module and is kept to avoid churn. New additions:

```ts
export const LAYER_ORDER = { ground: 0, entity: 1 } as const;
export type LayerName = keyof typeof LAYER_ORDER;

export interface Projection {
  readonly gridToScreen: (cell: Cell) => { readonly x: number; readonly y: number };
  readonly screenToGrid: (px: number, py: number) => Cell | null;
  readonly depthKey: (cell: Cell) => number;
  /** ADR-001 §2.3 / ADR-002 §2.2: depthKey(x, y) * 2 + layerOrder. */
  readonly zIndexFor: (cell: Cell, layer: LayerName) => number;
}

// inside createOrthogonalProjection, so it shares the same width/depthKey closure:
const zIndexFor = (cell: Cell, layer: LayerName): number =>
  depthKey(cell) * 2 + LAYER_ORDER[layer];
```

`zIndexFor` is a member of `Projection` rather than a free function that recomputes `depthKey`: it keeps "exactly one transform" true by construction, because the canvas cannot mix a module-level `depthKey` with a differently configured projection. `LAYER_ORDER` stays module-level because it is not per-map. Adding a required member to the `Projection` interface is a typecheck-visible change; `createOrthogonalProjection` is the only implementation and the only consumer is `main.tsx` plus the new canvas code.

How the canvas uses it:

1. **Tiles.** `tileCells({width, height})` returns the `width * height` cells in row-major order. For each cell the controller creates **one** `Graphics` at `gridToScreen(cell)`, size `tileSize × tileSize`, filled with the wall colour when `mapRules.collision[cell.y * width + cell.x] === 1` and the floor colour otherwise, plus a 1px border. One object per cell means the ground/entity ordering never depends on `Array.prototype.sort` stability for two objects sharing a cell (ADR-001 §2.3 warns about exactly that). `zIndex = projection.zIndexFor(cell, 'ground')`.
2. **Entities.** One `Container` per combatant at `gridToScreen(cell)`, holding a body `Graphics` and one `Text` with `name`, `HP hp/maxHp`, `AP ap · MP mp`. `zIndex = projection.zIndexFor(cell, 'entity')`.
3. **One sortable container.** Tiles and entity containers are **direct children of a single `world` `Container` with `sortableChildren = true`**. They are *not* two sibling layers, because Pixi sorts only among siblings: a separate `tileLayer`/`entityLayer` pair would render every tile before every entity regardless of `zIndex`, which contradicts the global `depthKey * 2 + layerOrder` order ADR-001 §2.3 specifies. The ADR-literal single container is also what ADR-001 reopen condition R2 checks.
4. **Writes are not per-frame.** `zIndex` is written when an object is created (cell or category change). Nothing writes `zIndex` in a ticker callback; there is no ticker callback in this slice.
5. **Orthogonal means depth sorting has no visible effect** (flat tiles never overlap). The formula is still implemented and tested, because R2 in ADR-001 §2.6 is a correctness check against it, and because diamond isometric is a later view-only change (ADR-002 §2.2).

Picking: the controller never calls `screenToGrid`. It emits `{ x: event.global.x, y: event.global.y }` in canvas space; `main.tsx` is the only caller of `mapPointer`, which is the only caller of `projection.screenToGrid`. This satisfies "exactly one reversible coordinate transform" structurally rather than by convention.

## 6. Decisions

### D1: The canvas renders a derived snapshot, not `CombatState`

`buildCanvasSnapshot(state: CombatState): CanvasSnapshot` is pure and headless-testable:

```ts
export type CanvasCombatant = {
  readonly id: string;
  readonly name: string;
  readonly cell: Cell;
  readonly hp: number;
  readonly maxHp: number;
  readonly ap: number;
  readonly mp: number;
  readonly isPlayer: boolean;
  readonly isActive: boolean;
  readonly defeated: boolean;
};

export type CanvasSnapshot = {
  readonly mapId: string;
  readonly width: number;
  readonly height: number;
  readonly combatants: readonly CanvasCombatant[];
};
```

- Cells come from `combatantsOnBoard(state.board)` (kernel export, `{ id, cell }[]` sorted by `(y, x)`); the snapshot re-orders to `state.combatants` order so re-rendering the same state produces the same child order.
- `isActive = state.turnOrder[state.activeIndex] === combatant.id`; `defeated = character.currentHp <= 0`; `isPlayer = id === state.playerId`.
- A combatant with no cell on the board is skipped (unreachable today; `placeCombatant` guarantees placement at `startCombat`).

`CanvasController` therefore holds no kernel type. Its signature is `render(snapshot: CanvasSnapshot): void`, and the `combat-view` requirement "render the combat grid and combatant display objects from a `CombatState` snapshot" is satisfied transitively through a pure, tested projection.

`tileCells(bounds)` is exported separately so "exactly `width × height` ground tiles" is a headless assertion instead of a rendering claim.

### D2: `CanvasController` lifecycle

```ts
export interface CanvasControllerOptions {
  readonly mapRules: MapRules;
  readonly tileSize: number;
  /** Raw pointer position in canvas pixels. The caller owns screenToGrid. */
  readonly onPick: (point: { readonly x: number; readonly y: number }) => void;
}

export class CanvasController {
  constructor(options: CanvasControllerOptions);
  mount(container: HTMLElement): Promise<void>;   // async: PixiJS v8 app.init is a promise
  render(snapshot: CanvasSnapshot): void;
  destroy(): void;                                 // idempotent
}
```

- `mount` creates `new Application()`, then `await app.init({ preference: 'webgl', width: mapRules.width * tileSize, height: mapRules.height * tileSize, backgroundColor, antialias: false, resolution: 1, autoDensity: false })`, appends `app.canvas` to the container, sets `app.stage.eventMode = 'static'`, `app.stage.hitArea = app.screen`, and subscribes `app.stage.on('pointerdown', (e) => onPick({ x: e.global.x, y: e.global.y }))`. The exact `init` option names and the `destroy` overloads must be checked against the installed `pixi.js@8.23.0` typings (Risk R4); the required behaviour is what matters: WebGL preference, fixed pixel size, one canvas element.
- `resolution: 1` / `autoDensity: false` is deliberate: canvas CSS pixels, backing pixels and projection pixels are the same unit, so `e.global` feeds `screenToGrid` unmodified. HiDPI crispness is a later change that must re-run ADR-001 R1 picking tests.
- `render` before `mount` is a documented no-op. `render` after `destroy` is a no-op. Neither throws.
- Tile rebuilds are guarded by a `#renderedMapId: string | null` cache; entity containers are destroyed and rebuilt on every `render`. The cache key is `snapshot.mapId` — a rendering cache, not game state.
- `destroy` calls `app.destroy(...)` with children removal, detaches the canvas element and clears the caches. It must not be called from React.
- No debug overlay in this slice (ADR-001 §2.4 item 7 needs kernel data that does not exist; see Open Question 8).

### D3: HUD view model (spec requirement 1)

```ts
export type HudSpell = {
  readonly id: string;
  readonly name: string;
  readonly apCost: number;
  readonly castable: boolean;   // apCost <= active.currentAp — AP only, per spec
};

export type HudCombatant = {
  readonly id: string;
  readonly name: string;
  readonly hp: number;
  readonly maxHp: number;
  readonly ap: number;
  readonly mp: number;
  readonly isPlayer: boolean;
  readonly isActive: boolean;
  readonly defeated: boolean;
};

export type HudStatus =
  | { readonly kind: 'starting' }
  | { readonly kind: 'ready' }
  | { readonly kind: 'error'; readonly message: string };

export type HudViewModel = {
  readonly valid: boolean;               // false only for a malformed CombatState
  readonly round: number;
  readonly activeId: string;
  readonly activeName: string;
  readonly ap: number;
  readonly mp: number;
  readonly hp: number;
  readonly maxHp: number;
  readonly isPlayerTurn: boolean;
  readonly outcome: GameOutcome;
  readonly canIssueCommands: boolean;    // valid && isPlayerTurn && outcome === 'ongoing'
  readonly spells: readonly HudSpell[];
  readonly combatants: readonly HudCombatant[];
};

export function buildHudViewModel(
  state: CombatState,
  selectedSpellId: string | null
): HudViewModel;
```

- Flat `activeId`/`ap`/`mp`/`hp`/`maxHp`/`round` fields exist because the spec scenarios assert exactly those names. `combatants` is the extra coarse row set the HUD needs for the enemy panel.
- `spells` is `listKnownSpells(active.character)` mapped to `{ id, name, apCost, castable: apCost <= active.currentAp }` — catalog order, which is already deterministic.
- `selectedSpellId` is the only view-UI input; it is used to mark the selected spell (`selected: id === selectedSpellId` is derived in `SpellBar`, not stored in the view model, to keep the model a pure function of kernel state plus one scalar).
- No mutation, no caching, no `Date`/`Math.random`. Two calls with the same arguments return deeply equal values (spec scenario 3).
- If `getActiveCombatant` fails, return `valid: false` with `activeId: ''`, numeric fields `0`, `spells: []`, `combatants` still filled from `state.combatants`. `HudRoot` renders an error notice for `!valid` instead of throwing.

### D4: HUD components and props

```ts
export type HudRootProps = {
  readonly view: HudViewModel | null;
  readonly log: readonly LogEntry[];
  readonly selectedSpellId: string | null;
  readonly status: HudStatus;
  readonly onSelectSpell: (spellId: string) => void;
  readonly onEndTurn: () => void;
};
```

- `HudRoot` — if `status.kind !== 'ready'` or `view === null` or `!view.valid`, render only the status notice. Otherwise: header with `RoundIndicator`, the two `CombatantPanel`s (player first, then enemies in `combatants` order), `SpellBar`, an "End turn" button, `CombatLog`, `OutcomeBanner`.
- `RoundIndicator({ round, activeName, isPlayerTurn })`.
- `CombatantPanel({ combatant })` — HP bar width `hp / maxHp`, AP/MP numbers, `data-active` styling, dimmed when `defeated`.
- `SpellBar({ spells, selectedSpellId, disabled, onSelectSpell })` — `disabled = !view.canIssueCommands`; per-button `disabled = !spell.castable || disabled`. Clicking a disabled button does nothing; clicking a castable one emits `selectSpell`.
- `CombatLog({ entries })` — last 8 entries, newest last, `overflow-y: auto`, `max-height` in the overlay.
- `OutcomeBanner({ outcome })` — `null` while `ongoing`.
- `onEndTurn` is bound to the same `endTurn` command the space bar produces, so there is one code path.
- All components are presentation only: no kernel imports, no `pixi.js` imports, no state.

### D5: Input mapper (spec requirement 3)

```ts
// src/input/commands.ts
export type CombatCommand =
  | { readonly kind: 'selectSpell'; readonly spellId: string }
  | { readonly kind: 'castSpell'; readonly spellId: string; readonly targetId: string }
  | { readonly kind: 'endTurn' };

export type KernelCombatCommand = Exclude<CombatCommand, { readonly kind: 'selectSpell' }>;

// src/input/InputMapper.ts
export const END_TURN_KEYS: readonly string[] = Object.freeze([' ', 'Spacebar', 'Enter']);

export type OccupantLookup = (
  cell: Cell
) => { readonly id: string; readonly living: boolean } | undefined;

export type InputContext = {
  readonly projection: Projection;
  readonly playerId: string;
  readonly selectedSpellId: string | null;
  readonly occupantAt: OccupantLookup;
};

export type PointerMapping = { readonly cell: Cell; readonly command: CombatCommand | null };

export function mapPointer(px: number, py: number, ctx: InputContext): PointerMapping | null;
export function mapKey(key: string, ctx: InputContext): CombatCommand | null;
```

- `mapPointer` returns `null` when `projection.screenToGrid` returns `null` (spec scenario 2). Otherwise `{ cell, command }`, where `command` is `{ kind: 'castSpell', spellId: selectedSpellId, targetId: occupant.id }` only when a spell is selected **and** the picked cell holds a living occupant whose id is not `playerId`; otherwise `command: null`.
- `mapKey` returns `{ kind: 'endTurn' }` for `END_TURN_KEYS` and `null` otherwise.
- **No rule validation.** The mapper does not check AP, spell knowledge, range, LoS or whose turn it is. Turn ownership is enforced in `main.tsx` by ignoring commands when `!view.canIssueCommands`; AP/knowledge failures come back from the kernel and land in the log (ADR-001 §2.4 item 6). "Living enemy" is target *picking*, which the spec explicitly assigns to the mapper.
- `END_TURN_KEYS` includes `'Enter'` because the browser reports `' '`/`'Spacebar'` inconsistently across engines and `'Enter'` is a natural confirm; this is a view constant, not a rule.

### D6: No kernel events exist — the log is derived from snapshots

The proposal and the spec say the loop returns "appended log entries", and ADR-001 §2.4 item 5 describes a `PlaybackController` that "consumes the kernel's event list for each command in order". **There is no kernel event list.** `castSpell`/`endTurn` return a new `CombatState` and nothing else.

Decision: this slice derives log lines from observable state deltas. `src/game/log.ts`:

```ts
export type LogKind = 'cast' | 'turn' | 'damage' | 'error' | 'outcome' | 'info';
export type LogEntry = { readonly seq: number; readonly kind: LogKind; readonly text: string };

export function appendEntry(
  log: readonly LogEntry[],
  kind: LogKind,
  text: string
): readonly LogEntry[];   // seq = log.length + 1

export function describeTransition(
  before: CombatState,
  after: CombatState,
  label: string
): { readonly kind: LogKind; readonly text: string };
```

`describeTransition` compares `before`/`after` and appends the observed facts to `label`: per-combatant HP deltas (`Goblin HP 10 → 7`), the acting combatant's AP delta (`Player AP 6 → 3`), the active combatant change (`Player's turn`), and the round change (`Round 2`). It never assumes a damage formula or a spell effect, which is why the view stays correct whatever fixed damage simulation-architect picks and whether `spell-mend` heals.

Consequences, stated plainly:

- No `PlaybackController`, no tweens, no ticker: this slice rebuilds from the snapshot after the whole transition (ADR-001 §2.4 item 5's *rebuild* clause is honoured; its *animated playback* clause is deferred). The proposal asks for "re-renders", not animation.
- When `kernel-contract` grows an Event union, `describeTransition` is replaced by an event-driven builder inside the same file, and `applyCommand` gains a `PlaybackController` seam. Nothing else in the plan changes.

### D7: Game loop (spec requirement 4)

```ts
export type GameOutcome = 'ongoing' | 'player-win' | 'player-loss';

export type LoopInput = {
  readonly state: CombatState;
  readonly log: readonly LogEntry[];
  readonly command: KernelCombatCommand;
};

export type LoopResult = {
  readonly state: CombatState;
  readonly log: readonly LogEntry[];
  readonly outcome: GameOutcome;
  readonly error: string | null;   // kernel error code of the player's command, if it failed
};

export function applyCommand(input: LoopInput): LoopResult;
```

Algorithm (pure, no mutation, no I/O):

1. `before = input.state`; if `evaluateCombat(before) !== 'ongoing'`, return `{ state: before, log: input.log, outcome: that outcome, error: null }` — no-op after the fight is decided.
2. Apply the command: `castSpell(state, command.spellId, command.targetId)` or `endTurn(state)`.
   - On `ok: false`: append one `'error'` entry `"<label> rejected: <code>"`, return `{ state: before, log, outcome: evaluateCombat(before), error: code }`. The state is **not** replaced, so a rejected command cannot drift the screen.
   - On `ok: true`: append one entry from `describeTransition(before, after, label)`.
3. **Enemy phase**, bounded by `state.combatants.length + 1` iterations:
   - while `evaluateCombat(state) === 'ongoing'` and `getActiveCombatant(state).id !== state.playerId`:
     - `runEnemyTurn(state)`. On error: append an `'error'` entry and break.
     - Append one entry for the enemy action (`label` = `"<enemy name> acts"`), then set `state`.
     - If the fight is decided, break. If the active combatant is now the player, break.
     - Otherwise `endTurn(state)`, append one `'turn'` entry, set `state`, and continue.
4. `outcome = evaluateCombat(state)`. If `outcome !== 'ongoing'` and the pre-command outcome was `'ongoing'`, append exactly one `'outcome'` entry (`"Victory"` / `"Defeat"`).
5. Return `{ state, log, outcome, error: null }`.

Notes for the builder:

- **One log entry per applied kernel action**, plus at most one outcome entry. The internal `endTurn` that hands control back is itself an applied kernel action, so it gets its own `'turn'` entry. This is noisy for a multi-enemy fight but matches the spec sentence literally.
- The enemy-phase loop equals **one enemy turn** when the fight has a single enemy, which is the MVP setup. It is written as a loop because two enemies must both act before the player can; see Open Question 4 for the spec wording.
- `runEnemyTurn`'s return shape is unknown (Open Question 1). Confine it to one private function in this file (`#applyEnemyTurn`) so a signature change is a single-site edit.
- `error` is typed `string` (not the kernel's closed union) on purpose: a new kernel code such as `invalid-target` must surface without a view change.
- The function never throws for any kernel result and never mutates `input.state` or `input.log`.

### D8: Initial fight setup (no Tiled file)

`src/game/fight-setup.ts` builds everything in memory. Deterministic, no I/O, no `Math.random`.

```ts
export type FightSetup = { readonly mapRules: MapRules; readonly state: CombatState };
export type FightSetupResult =
  | { readonly ok: true; readonly value: FightSetup }
  | { readonly ok: false; readonly error: string };
export function createFightSetup(): FightSetupResult;
```

- **Map.** `mapId: 'arena-test-01'`, `mapClass: 'combat'`, `width: 6`, `height: 6`, `tileSize` 64 (view constant, ADR-002 §2.2). `collision: Uint8Array(36)` with `1` at two pillar cells `{x: 2, y: 2}` and `{x: 3, y: 4}` so the wall tile colour is visible; `blocksLoS: Uint8Array(36)` all zeros (unused this slice); `exits: []`; `teamASpawns: [{x: 1, y: 2}]`; `teamBSpawns: [{x: 4, y: 3}]`.
- **Characters.** `createCharacter(name)` returns a level-1 character with a fixed id `'char-0001'`, `maxHp`/`currentHp` 10, `spells: ['spell-strike']`. The setup starts from it and overrides the fields the fight needs, narrowing the `CharacterResult` union first:

  | | player | enemy |
  | --- | --- | --- |
  | `id` | `'player-1'` | `'enemy-1'` |
  | `name` | `'Player'` (cast to `CharacterName`) | `'Goblin'` (cast to `CharacterName`) |
  | `maxHp` / `currentHp` | 10 / 10 | 10 / 10 |
  | `maxMp` / `currentMp` | 3 / 3 | 3 / 3 |
  | `spells` | `['spell-strike', 'spell-shove']` | `['spell-strike']` |
  | other fields | inherited from `createCharacter` | inherited |

  `Character` is plain data, so overriding is legal; the view is not inventing a rule, it is supplying content. Distinct ids are required by `startCombat` (`duplicate-combatant-id`).
- **Start.** `startCombat({ mapRules, player: { character: playerCharacter, cell: {x: 1, y: 2} }, enemies: [{ character: enemyCharacter, cell: {x: 4, y: 3} }] })`. On `ok: false`, return `{ ok: false, error: result.error }` unchanged; the HUD shows it (D9).
- **Playability.** The player starts with 6 AP (2 casts of a 3-AP spell) and the enemy starts with 0 AP, so the first turn is the player's. With the fixed damage simulation-architect picks, both sides at 10 HP produce a fight that lasts at least two rounds; the exact numbers are tuned after the damage constant lands (Open Question 2). The view never references a damage number.
- **One enemy, one spawn each** keeps the MVP inside the ADR-002 §2.1 "one combatant per cell" invariant and inside the `zIndex = depthKey * 2 + layerOrder` two-slot scheme.

### D9: Loading and error states

Nothing in this slice fetches data asynchronously except the PixiJS application itself. There is no Tiled JSON, no `fetch`, no `Assets.load`, no asset files. Stated explicitly because the plan template asks for it: **the map loading state does not exist yet**; when `MapVisuals`/Tiled loading arrives (ADR-002 §2.4, `packages/view/src/map/visuals.ts`), it needs its own `idle | loading | ready | error` state and this section must be extended.

What exists today:

| Situation | Where it surfaces |
| --- | --- |
| Before `app.init` resolves | `HudRoot` with `status = { kind: 'starting' }` → "Starting renderer…". The React root is mounted **before** `await controller.mount(...)` so this state is actually visible. |
| `app.init` rejects | `status = { kind: 'error', message: 'Renderer failed to start: <message>' }`. No retry, no canvas. |
| `createFightSetup` returns `ok: false` | `status = { kind: 'error', message: 'Fight setup failed: <kernel code>' }`. Canvas is never mounted. |
| Kernel rejects a command (`insufficient-ap`, `spell-not-known`, `no-living-combatant`, or any future code) | One `'error'` `LogEntry` in the combat log; `LoopResult.error` carries the code; play continues. Never a throw, never a state change. |
| `getActiveCombatant` fails inside `buildHudViewModel` | `view.valid === false`; `HudRoot` renders an error notice instead of panels. |
| Unknown future error code | Rendered verbatim as text; no exhaustive switch that could drop it. |

`main.tsx` must render the HUD shell (status `starting`) before awaiting the canvas, otherwise the first paint is blank.

### D10: `main.tsx` wiring

Order matters and is part of the plan:

1. `createRoot(#hud-root)` and `render(<HudRoot status={{kind:'starting'}} view={null} log={[]} selectedSpellId={null} … />)`.
2. `const setup = createFightSetup()`. On error → render the error status and return.
3. `const projection = createOrthogonalProjection({ originX: 0, originY: 0, tileSize, width, height })` — **one** instance, shared by the controller and the mapper.
4. `const controller = new CanvasController({ mapRules, tileSize, onPick })`; `await controller.mount(#canvas-root)` inside `try/catch` → error status on failure.
5. `controller.render(buildCanvasSnapshot(state))` and a `renderHud()` call.
6. `onPick(point)`: `mapPointer(point.x, point.y, ctx)`; `null` → ignore; `command === null` → ignore; `{kind:'castSpell'|'endTurn'}` → `dispatch(command)` if `view.canIssueCommands`.
7. `onSelectSpell(spellId)` → `dispatch({kind:'selectSpell', spellId})`; `selectSpell` sets `selectedSpellId` (toggling off when the same id is clicked) and re-renders the HUD only.
8. `dispatch(command)` → `applyCommand({ state, log, command })`; assign `state`, `log`, `outcome`; `controller.render(buildCanvasSnapshot(state))`; `renderHud()`. **One canvas render and one React render per dispatch**, which satisfies "at most once per applied kernel event" (ADR-001 §2.4 item 4) because a dispatch is a batch of at most a few events.
9. Keyboard: `window.addEventListener('keydown', (e) => mapKey(e.key, ctx))`, same gating. Space scrolls the page by default → `e.preventDefault()` when the key maps to a command.
10. `occupantAt` is rebuilt per dispatch from the current state: `combatantAt(state.board, cell)` for the id, then `state.combatants.find(...)` for `living`.

`selectedSpellId`, `state`, `log` and `outcome` live in `main.tsx` module scope. None of them is game state: `state` is the kernel value, the rest is view UI.

### D11: Styling without a CSS import

`packages/view/tsconfig.json` has `types: []` (inherited) and no `vite/client` reference, so `import './hud.css'` would be a typecheck error unless a `vite-env.d.ts` is added. To keep the gate untouched, styles are inline React `style` objects in the HUD components, plus a small `<style>` block in `packages/view/index.html` for the two mount points:

- `html, body { margin: 0; height: 100%; background: #0b0e11; color: #e8eef5; font-family: system-ui, sans-serif; }`
- `#canvas-root { position: absolute; inset: 0; }`
- `#hud-root { position: absolute; inset: 0; pointer-events: none; }` with `#hud-root > * { pointer-events: auto; }`

The `pointer-events` pair is load-bearing: without it the HUD overlay swallows every canvas click and picking never fires.

## 7. What each spec scenario maps to

| `combat-view` scenario | Implemented by | Tested by |
| --- | --- | --- |
| Active combatant fields are projected | `buildHudViewModel` | `test/hud-view-model.test.ts` |
| Spell castability tracks AP | `buildHudViewModel` (`apCost <= ap`) | `test/hud-view-model.test.ts` (3-AP active, 3-AP and 4-AP known spells) |
| Builder does not mutate input | `buildHudViewModel` (no writes, no cache) | `test/hud-view-model.test.ts` (`structuredClone` before/after, two calls deeply equal) |
| Grid is drawn to the state bounds | `tileCells` + `CanvasController.render` | `test/canvas-snapshot.test.ts` (count and order); rendering itself by `pnpm typecheck` + `pnpm build` |
| Each combatant is positioned by the projection | `buildCanvasSnapshot` cell + `CanvasController` `gridToScreen` / `zIndexFor` | `test/projection.test.ts` (`zIndexFor`), `test/canvas-snapshot.test.ts` (cells); placement by build smoke |
| Rendering rebuilds from snapshot after events | `CanvasController.render` destroys and rebuilds entity containers from the snapshot | build smoke (no WebGL in vitest) |
| Clicking a grid cell picks that cell | `mapPointer` → `projection.screenToGrid` | `test/input-mapper.test.ts` |
| Clicking outside the board is ignored | `mapPointer` returns `null` | `test/input-mapper.test.ts` |
| A spell plus a target produces a cast command | `mapPointer` + `occupantAt` | `test/input-mapper.test.ts` |
| End-turn key produces an end-turn command | `mapKey` | `test/input-mapper.test.ts` |
| Player cast reduces AP and records a log line | `applyCommand` + `describeTransition` | `test/game-loop.test.ts` |
| Enemy turn runs automatically after the player ends turn | `applyCommand` enemy phase | `test/game-loop.test.ts` |
| Victory is reported when all enemies are defeated | `evaluateCombat` inside `applyCommand` | `test/game-loop.test.ts` (1-HP enemy) |
| Defeat is reported when the player is defeated | `evaluateCombat` inside `applyCommand` | `test/game-loop.test.ts` (1-HP player) |

## 8. Testability

Headless (`vitest`, Node environment, `.ts` files under `packages/view/test/`):

| Unit | Cases |
| --- | --- |
| `projection` | existing 7 cases, plus `zIndexFor(cell,'ground') === depthKey*2`, `zIndexFor(cell,'entity') === depthKey*2+1`, `LAYER_ORDER` values, `depthKey` unique across every cell of a 5×5 map (the R2 basis) |
| `buildCanvasSnapshot` + `tileCells` | `tileCells({width:5,height:5})` has 25 cells in row-major order; combatant cells equal `combatantsOnBoard`; `isActive`/`isPlayer`/`defeated` flags; order follows `state.combatants` |
| `buildHudViewModel` | the three spec scenarios; `valid: false` on a malformed state |
| `mapPointer` / `mapKey` | the four spec scenarios; empty cell with a spell selected → `command: null`; unknown key → `null`; `END_TURN_KEYS` each produce `endTurn` |
| `applyCommand` | the four spec scenarios; kernel error → `error` set, state unchanged, one `'error'` entry; no mutation of the input state; two enemies both act and control returns to the player within the bound |
| `createFightSetup` | returns `ok: true`, `mapClass: 'combat'`, 6×6, two distinct combatant ids, player active |

Not headless-testable, validated only by `pnpm typecheck` + `pnpm lint` + `pnpm build` + a manual `pnpm dev` smoke:

- `CanvasController` (needs a WebGL context),
- `HudRoot` and the five HUD components (need React DOM),
- `main.tsx`.

Constraints the builder must respect:

- **`.ts` only.** Root `vitest.config.ts` includes `packages/*/test/**/*.test.ts`; a `.tsx` test would silently not run. Every pure module this slice adds is `.ts`, so this is achievable.
- **Kernel `dist` must be built before view tests run.** `packages/kernel/package.json` points at `dist/index.js`, and the new view tests import kernel *values* (`startCombat`, `castSpell`, `evaluateCombat`, `combatantsOnBoard`). `pnpm verify` is safe because `typecheck` (`tsc -b`) runs before `test`; a bare `pnpm test` on a stale `dist` would test old kernel code. Run `pnpm typecheck` first.
- `pnpm install` has not been run in this checkout and `node_modules/` is absent; view-developer's shell allowlist (`pnpm test|typecheck|lint|build|verify`) does not include `pnpm install`, so someone else must install dependencies before the gate can run (Risk R6).

## 9. Risks

- **R1 — `runEnemyTurn` contract is unknown.** Whether it returns `{ ok, value }`, `{ ok, value: { state, actions } }`, whether it ends the enemy's turn, and whether it can return an error are all open (Open Question 1). Mitigation: one private adapter inside `game-loop.ts`; the enemy-phase loop tolerates both "turn already ended" and "turn still active" by checking `getActiveCombatant` before calling `endTurn`.
- **R2 — ADR-001 §2.4 item 5 is only partly implemented.** No kernel event list exists, so there is no `PlaybackController` and no animation; the log is derived from snapshot deltas and the screen is rebuilt from the snapshot after the batch. This is a recorded deviation, not an oversight, and it keeps the "screen cannot drift" clause intact. If the reviewer treats item 5 as blocking, the fallback is to add an explicit event list to `kernel-contract` first — which is simulation-architect's call, not the view's.
- **R3 — PixiJS v8 API details are unverified** (`Application.init` options, `app.canvas`, `destroy` overloads, `Text` constructor options, `Graphics.rect().fill()`). `node_modules` is not installed. The builder must check the installed `pixi.js@8.23.0` typings and adjust call sites without changing this plan's structure.
- **R4 — Picking assumes canvas CSS pixels == projection pixels.** `resolution: 1`, `autoDensity: false`, no CSS transform on the canvas. Any later CSS scaling or HiDPI change must re-run the ADR-001 R1 picking tests over cell centres and 1 px-inside edges.
- **R5 — Depth sorting is visually inert on a flat orthogonal grid.** The formula is still implemented and tested because ADR-001 R2 checks it; a reviewer seeing no visual effect should not read it as dead code.
- **R6 — Dependencies are not installed** in this checkout, and `pnpm install` is outside view-developer's shell allowlist.
- **R7 — HUD re-render via `root.render` per dispatch.** No store, no memoisation; a 6×6 board and a handful of components make this irrelevant. If the log grows unbounded, cap the retained entries (the log is view data; capping it does not touch kernel state).
- **R8 — Dev-only HMR double mount.** Without `vite/client` types, `import.meta.hot` is a type error, so the controller is not disposed on HMR; a hot reload can leave two canvases until the page reloads. Dev-only, not a gate failure.
- **R9 — Defeated combatants stay on the board.** The kernel has no removal API (`placeCombatant` only adds), so the view renders them dimmed at their cell. Acceptable, but it must not be "fixed" by inventing a view-side removal.

## 10. Open questions and dependencies

1. **`runEnemyTurn` signature (simulation-architect).** Exact return shape, whether it ends the enemy's turn, whether it can fail, and what it emits. Blocking for `game-loop.ts` tests; the adapter keeps the blast radius to one function.
2. **`castSpell(state, spellId, targetId?)` semantics (simulation-architect).** Is `targetId` mandatory for damage spells? Which error code covers a missing, out-of-bounds, non-combatant or already-defeated target? Does `spell-mend` heal instead of damage? The view does not block on this (it renders any code and any observed HP delta), but the log wording must not claim damage when HP did not change, and the initial HP values (D8) are tuned after the fixed damage value exists.
3. **`evaluateCombat` precedence (simulation-architect).** If the player and the last enemy both reach 0 HP from the same action, which outcome wins? The view returns whatever `evaluateCombat` returns and must not re-derive it.
4. **Enemy phase breadth (spec-driven-dev).** The spec says "applies one deterministic enemy-AI turn"; the plan implements a bounded loop that runs every enemy until control returns to the player. With the MVP's single enemy the two are identical. Confirm the wording, or tighten the spec.
5. **Depth-order wording (spec-driven-dev).** Spec scenario says "its depth order is `projection.depthKey({ x, y })`"; ADR-001 §2.3 says `zIndex = depthKey * 2 + layerOrder`. The plan implements both (`depthKey` as the depth component, `zIndexFor` as the written value). Confirm the spec sentence is acceptable as-is.
6. **No kernel event stream (simulation-architect / spec-driven-dev).** ADR-001 §2.4 item 5 and the proposal's "event playback" language assume kernel events. None exist. Either this slice's snapshot-diff log is accepted (plan default) or `kernel-contract` gains an Event union first.
7. **No `packages/view/src/map/visuals.ts`** although ADR-002 §2.4 / F5 name it. Not needed here (no Tiled file). If the importer spike lands first, `CanvasSnapshot` gains a `mapVisuals` field and `CanvasController` gains a tile-texture path; nothing else changes.
8. **No kernel debug data** for the ADR-001 §2.4 item 7 overlay (LoS trace, heatmaps, AI leaf scores). The overlay is out of scope for this change; do not implement a view-side computation.
9. **No kernel factory for non-player characters.** The view builds `Character` literals (D8). If simulation-architect adds `createEnemyCharacter`/`createCombatant`, `fight-setup.ts` should switch to it.
10. **Restart / rematch after an outcome** is not in the spec. The outcome banner is terminal; a restart button is a follow-up.
11. **`pnpm install` ownership.** Nobody in view-developer's allowlist can install dependencies; the gate cannot run in this checkout until someone does.
12. **`@sufob/view` has no `test` script and does not need one** — the root `vitest` include and `tsc -p packages/view/tsconfig.test.json` already cover `packages/view/test/**`. No tooling change is requested from simulation-architect, who owns root tooling.
