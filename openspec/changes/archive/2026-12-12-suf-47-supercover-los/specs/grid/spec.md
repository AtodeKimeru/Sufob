# Spec Delta

## ADDED Requirements

### Requirement: Supercover Line of Sight
The kernel SHALL provide pure integer line-of-sight queries between two cells using the `blocksLoS` layer, with a configurable corner policy, returning a visibility result and an optional ordered visited-cell trace.

#### Scenario: Strict corner passes when both adjacent cells are clear
- **WHEN** `hasLineOfSight` is called from (0, 0) to (2, 2) on a clear 3×3 grid with `cornerPolicy: 'strict'`
- **THEN** `visible` is true and `ok` is true

#### Scenario: Strict corner fails when one adjacent cell blocks sight
- **WHEN** `hasLineOfSight` is called from (0, 0) to (2, 2) with `blocksLoS` set at (1, 0) and `cornerPolicy: 'strict'`
- **THEN** `visible` is false and `ok` is true

#### Scenario: Lenient corner passes when at least one adjacent cell is clear
- **WHEN** `hasLineOfSight` is called from (0, 0) to (2, 2) with `blocksLoS` set at (1, 0), cell (0, 1) clear, and `cornerPolicy: 'lenient'`
- **THEN** `visible` is true

#### Scenario: Lenient corner fails when both adjacent cells block sight
- **WHEN** `hasLineOfSight` is called from (0, 0) to (2, 2) with `blocksLoS` set at (1, 0) and (0, 1), and `cornerPolicy: 'lenient'`
- **THEN** `visible` is false

#### Scenario: Visibility is symmetric under endpoint swap
- **WHEN** `hasLineOfSight(A, B)` and `hasLineOfSight(B, A)` are called with identical inputs on any map and either corner policy
- **THEN** both calls return the same `visible` value

#### Scenario: The (2, 1) displacement takes three loop iterations
- **WHEN** `hasLineOfSight` is called from (0, 0) to (2, 1) on a clear grid
- **THEN** the traversal performs exactly three iterations before reaching the target

#### Scenario: Out-of-bounds endpoints are blocked
- **WHEN** either `from` or `to` is outside `blocksLoS` bounds
- **THEN** `visible` is false and `ok` is false

#### Scenario: Same cell is visible
- **WHEN** `from` equals `to`
- **THEN** `visible` is true and the trace contains only that cell

#### Scenario: A blocking target is visible
- **WHEN** the target cell has `blocksLoS` set and all earlier cells on the ray are clear
- **THEN** `visible` is true

#### Scenario: A blocking cell before the target blocks the line
- **WHEN** a cell strictly between `from` and `to` has `blocksLoS` set
- **THEN** `visible` is false

#### Scenario: The origin cell is exempt from the sight test
- **WHEN** the origin cell has `blocksLoS` set and all subsequent cells on the ray are clear
- **THEN** `visible` is true

#### Scenario: The trace contains integer coordinates only
- **WHEN** `hasLoSTrace` returns a trace
- **THEN** every cell in the trace has integer `x` and `y`

#### Scenario: Repeated calls are deterministic
- **WHEN** `hasLineOfSight` is called twice with identical inputs
- **THEN** both calls return identical results
