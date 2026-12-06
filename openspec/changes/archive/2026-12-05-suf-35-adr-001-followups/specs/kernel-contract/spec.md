# Spec Delta

## Purpose

Specifies the debug data the simulation kernel exposes to the view debug overlay (LoS visited-cell trace, influence/threat heatmap, AI leaf scores), so the view renders debug information without computing it.

## ADDED Requirements

### Requirement: Debug data exposure
The kernel SHALL expose debug data for the debug overlay through pure functions that return integer-only data, owned by the kernel rather than recomputed by the view.

#### Scenario: LoS visited-cell trace
- **WHEN** a line-of-sight sight query between two cells is computed by the kernel
- **THEN** the kernel returns the ordered visited-cell trace including the visibility outcome, using integer coordinates only

#### Scenario: Influence heatmap
- **WHEN** an influence or threat evaluation context is computed by the kernel
- **THEN** the kernel returns an integer heatmap value for each cell in dense row-major storage

#### Scenario: AI leaf score
- **WHEN** an AI decision context produces a candidate plan and leaf score
- **THEN** the kernel returns integer score components and the tie-broken candidate plan
