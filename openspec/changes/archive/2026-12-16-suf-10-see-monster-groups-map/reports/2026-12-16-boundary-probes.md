# Boundary probes — 2026-12-16

N/A: T5 (the `check:boundaries` script) is still pending on the roadmap. `pnpm verify` already
runs `check:boundaries`, which currently reports the fixture probe as OK for every fixture,
including the two world fixtures retained by this change (`mob-group-parsing.json`,
`monster-templates.json`). No additional boundary probes are applicable for SUF-10.
