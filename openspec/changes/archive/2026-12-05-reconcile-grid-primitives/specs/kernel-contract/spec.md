# kernel-contract delta: reconcile-grid-primitives

## REMOVED Requirements

### Requirement: Grid model (Cell, GridBounds, isInBounds, cellIndex)
**Reason**: Superseded by the `grid` spec requirement "Cell and GridBounds types", which now carries the integer-coordinate rule. One contract avoids two drifting bounds checks.
**Migration**: Use `cellInBounds(cell, bounds)`, then `cellIndex(cell, bounds)` only when the cell is in bounds.
