# Spec Delta

## Purpose

Provides pure kernel operations to compute the reachable movement range (Dijkstra within MP budget) and execute moves with MP deduction on a 4-directional orthogonal grid. Enables tactical combat: players see valid destinations before committing, and moves consume MP deterministically.

## ADDED Requirements

### Requirement: Compute movement range
The kernel SHALL compute the set of cells reachable from a start cell within a given MP budget using Dijkstra's algorithm with step cost 1. The result includes only free cells (non-colliding, unoccupied except the start cell), sorted deterministically by (cost, y, x).

#### Scenario: Valid range within budget
- **WHEN** `computeMovementRange` is called with startCell=(2,3), mpBudget=3, on a 5x5 clear grid
- **THEN** result.ok is true, result.value.reachableCells includes cells at distances 0, 1, 2, 3, sorted by (distance, y, x)

#### Scenario: Start cell included at zero cost
- **WHEN** `computeMovementRange` is called with startCell=(2,3), mpBudget=0
- **THEN** result.ok is true, result.value.reachableCells contains exactly the start cell at cost 0

#### Scenario: Blocked cells excluded
- **WHEN** `computeMovementRange` is called with startCell=(2,3), mpBudget=3, with collision=1 at (3,3), and no occupancy
- **THEN** result.ok is true, result.value.reachableCells excludes (3,3) and any cells only reachable through (3,3)

#### Scenario: Occupied cells excluded
- **WHEN** `computeMovementRange` is called with startCell=(2,3), mpBudget=3, with another combatant at (2,4), and no collision
- **THEN** result.ok is true, result.value.reachableCells excludes (2,4) but includes cells reachable via other paths

#### Scenario: Invalid budget rejected
- **WHEN** `computeMovementRange` is called with mpBudget=0
- **THEN** result.ok is false, result.error is "MP budget must be positive"

#### Scenario: Non-integer budget rejected
- **WHEN** `computeMovementRange` is called with mpBudget=2.5
- **THEN** result.ok is false, result.error is "MP budget must be an integer"

#### Scenario: Unsafe integer budget rejected
- **WHEN** `computeMovementRange` is called with mpBudget=Number.MAX_SAFE_INTEGER + 1
- **THEN** result.ok is false, result.error is "MP budget must be a safe integer"

#### Scenario: NaN budget rejected
- **WHEN** `computeMovementRange` is called with mpBudget=NaN
- **THEN** result.ok is false, result.error is "MP budget must be a finite integer"

#### Scenario: Start cell out of bounds
- **WHEN** `computeMovementRange` is called with startCell=(-1,0) on a 5x5 grid
- **THEN** result.ok is false, result.error is "Start cell is out of bounds"

### Requirement: Execute move with MP deduction
The kernel SHALL validate a target cell is within the reachable movement range, deduce the path cost from the character's currentMp, update the character immutably, and return the move metadata.

#### Scenario: Valid move succeeds
- **WHEN** `spendMpToMove` is called with character.currentMp=3, startCell=(2,3), targetCell=(2,4), mpBudget=3, on a clear grid
- **THEN** result.ok is true, result.value.character.currentMp=2, result.value.mpSpent=1, result.value.position=(2,4), result.value.path is [(2,3), (2,4)]

#### Scenario: Move to start cell costs zero
- **WHEN** `spendMpToMove` is called with character.currentMp=3, startCell=(2,3), targetCell=(2,3), mpBudget=3, on a clear grid
- **THEN** result.ok is true, result.value.character.currentMp=3, result.value.mpSpent=0, result.value.position=(2,3), result.value.path is [(2,3)]

#### Scenario: Insufficient MP
- **WHEN** `spendMpToMove` is called with character.currentMp=1, startCell=(2,3), targetCell=(2,5), mpBudget=1 (path cost 2), on a clear grid
- **THEN** result.ok is false, result.error is "Target cell is out of movement range"

#### Scenario: Target blocked
- **WHEN** `spendMpToMove` is called with targetCell=(3,3), and collision=1 at (3,3)
- **THEN** result.ok is false, result.error is "Target cell is blocked"

#### Scenario: Target occupied
- **WHEN** `spendMpToMove` is called with targetCell=(2,4), and another combatant occupies (2,4)
- **THEN** result.ok is false, result.error is "Target cell is occupied"

#### Scenario: Immutable input character
- **WHEN** `spendMpToMove` is called with character.currentMp=3, targetCell is reachable
- **THEN** result.ok is true, the input character object is unchanged (not mutated), result.value.character is a new object with updated currentMp

#### Scenario: Input validation on invalid budget
- **WHEN** `spendMpToMove` is called with mpBudget=-1
- **THEN** result.ok is false, result.error is "MP budget must be positive"

### Requirement: Deterministic ordering
The kernel SHALL sort reachable cells deterministically by (pathCost, y, x) to ensure reproducible movement ranges across runs with identical inputs.

#### Scenario: Cells sorted by cost then position
- **WHEN** `computeMovementRange` is called on a grid where multiple cells are equidistant (e.g., cost 2 at (1,2), (2,1), (1,3))
- **THEN** result.value.reachableCells are ordered by cost first, then by y ascending, then by x ascending: [(1,1,cost0), (1,2,cost1), (2,1,cost1), ..., (1,3,cost2), (2,1,cost2)]

### Requirement: Error handling (pure, no exceptions)
The kernel SHALL validate inputs and return tagged-union results (ok/error) rather than throwing exceptions. Invalid inputs return error strings matching normative error text; all error paths are deterministic and testable.

#### Scenario: Never throws on invalid input
- **WHEN** `computeMovementRange` or `spendMpToMove` is called with any invalid input (negative budget, out-of-bounds cell, etc.)
- **THEN** result.ok is false and result.error is a string; no exception is thrown

---

## MODIFIED Requirements

### Requirement: Character has movement points
The Character interface SHALL include a `currentMp: number` field representing movement points remaining in the current turn. The field is read-only and immutable on the Character type; updates occur only through movement operations that return a new Character instance.

#### Scenario: Character initialized with MP
- **WHEN** a Character is created for a turn
- **THEN** character.currentMp is a number >= 0

#### Scenario: Character immutable
- **WHEN** code receives a Character object
- **THEN** Character fields (including currentMp) cannot be assigned new values directly; updates occur only by receiving a new Character instance
