# grid delta: reconcile-grid-primitives

## MODIFIED Requirements

### Requirement: Cell and GridBounds types
The kernel SHALL provide Cell as an immutable value type with integer x, y coordinates (origin top-left, x increasing east, y increasing south) and GridBounds with width, height dimensions. `cellInBounds(cell, bounds)` SHALL return true only when x and y are integers and 0 <= x < width and 0 <= y < height. `cellIndex(cell, bounds)` SHALL return the exact integer y * bounds.width + x with no rounding; it does not check bounds, and callers MUST check `cellInBounds` first. `neighbors(cell)` SHALL return N, E, S, W in that order, without bounds filtering.

#### Scenario: Cell bounds validation
- **GIVEN** bounds (5, 5)
- **WHEN** cellInBounds is called with cell (2, 3)
- **THEN** result is true; cell is within [0, 5) × [0, 5)

#### Scenario: Coordinate equal to width is out of bounds
- **GIVEN** bounds (10, 10)
- **WHEN** cellInBounds is called with cell (10, 0)
- **THEN** result is false

#### Scenario: Negative coordinate is out of bounds
- **GIVEN** bounds (10, 10)
- **WHEN** cellInBounds is called with cell (-1, 0)
- **THEN** result is false

#### Scenario: Non-integer coordinates are out of bounds
- **GIVEN** bounds (10, 10)
- **WHEN** cellInBounds is called with cell (1.5, 0)
- **THEN** result is false

#### Scenario: Row-major indexing
- **GIVEN** bounds (5, 5)
- **WHEN** cellIndex is called with cell (2, 3)
- **THEN** result is 17; index = 3 * 5 + 2 (row-major formula, integer arithmetic only)

#### Scenario: 4-way neighbors
- **GIVEN** cell (2, 2)
- **WHEN** neighbors is called
- **THEN** result is [(2, 1), (3, 2), (2, 3), (1, 2)] in order (N, E, S, W)
