# Design

## Context

The kernel provides grid primitives (Cell, GridBounds, A*, Dijkstra) under `packages/kernel/src/grid/` and re-exports them from `packages/kernel/src/index.ts`. `MapRules` already defines the `blocksLoS: Uint8Array` sight layer (ADR-002 §2.4). There is currently no line-of-sight primitive. Per ADR-002 §2.6 D6, the Supercover algorithm is integer-only, uses `blocksLoS`, applies a corner policy at each `decision === 0` corner, is symmetric under endpoint swap, treats the origin as exempt, and treats a blocking target as visible. See proposal.md for motivation.

This change does not touch the simulation contract: LoS is a pure read-only query (`hasLineOfSight`/`hasLoSTrace`) that emits no commands, no events, changes no phases, and alters no save envelope. It is therefore not architectural; simulation-architect is not required and there is no `kernel-contract` delta. (The existing abstract "LoS visited-cell trace" scenario in kernel-contract is satisfied by `hasLoSTrace`, not changed.)

## Goals / Non-Goals

**Goals:**
- A pure, deterministic, integer-only `hasLineOfSight(from, to, rules, cornerPolicy): LoSResult` and `hasLoSTrace(...)`.

**Non-Goals:**
- View-layer rendering or projection (ADR-001 / ADR-002 view concerns).
- Combat rule values beyond ADR-002's fixed MVP corner policy `strict` (combat-rules owns any later policy switch).
- Spell casting itself (SUF-3 consumes this primitive).
- Simulation contract changes (phases, commands, events, save envelope).

## Decisions

| Decision | Rationale | Alternatives considered |
|----------|-----------|-------------------------|
| `CornerPolicy = 'strict' \| 'lenient'`, MVP default `strict` | ADR-002 §2.6 mandates strict for MVP; the primitive accepts the policy as an argument so combat-rules can switch later without changing los.ts | Hardcoding `strict` — rejected, would couple the primitive to a policy combat-rules owns |
| `LoSResult` tagged-union `{ ok, visible, error?, trace? }` | Consistent with kernel's error-handling requirement (no exceptions); `ok` distinguishes input errors from visibility results | Throwing on invalid input — rejected, violates the kernel's pure no-exceptions rule |
| Read `blocksLoS`, not `collision` | ADR-002 §2.6: LoS reads the sight layer | Reading `collision` — rejected, wrong semantic layer |
| Two functions (`hasLineOfSight` + `hasLoSTrace`) | kernel-contract's debug trace requirement needs the ordered cell list; callers that only need visibility avoid trace allocation | One function always returning a trace — rejected, wastes allocation on the hot targeting path |
| Integer-only `decision = (1+2*ix)*ny - (1+2*iy)*nx` | ADR-002 §2.6 D6 normative algorithm; avoids floats and sampling | Bresenham — rejected, ADR-002 specifies Supercover |
| Out-of-bounds endpoints → `ok: false`, blocked; corner out-of-bounds cells count as blocked | Keeps all boundary handling deterministic and testable | Letting the ray leave the grid — rejected, would break symmetry and bounds safety |

## Risks / Trade-offs

- [Corner step semantics at grid edges] An out-of-bounds adjacent corner cell counts as blocked; this is stricter than some implementations but matches ADR-002's bounds-as-blocked rule and keeps symmetry. → Mitigation: covered by out-of-bounds scenarios in the spec delta.
- [Trace allocation on the hot path] `hasLoSTrace` allocates a `Cell[]`; targeting callers that only need visibility should use `hasLineOfSight`. → Mitigation: document the choice in JSDoc; keep `hasLineOfSight` allocation-free except for the result object.
