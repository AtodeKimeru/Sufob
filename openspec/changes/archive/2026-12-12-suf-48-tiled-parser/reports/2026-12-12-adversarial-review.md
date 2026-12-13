# Adversarial Review Report
**Date**: 2026-12-12
**Change**: SUF-48 Tiled rule parser, content registry and layer validation
**Session**: ses_d93768b9bffeb7GSRcgp3FXr4H

## Review Findings

### Finding 1: Missing `seenCells` Set Declaration
**Severity**: Critical
**Issue**: The implementation was missing the `seenCells` Set declaration that tracks visited cell coordinates during parsing.
**Status**: ✅ Fixed
**Resolution**: Added `const seenCells = new Set<string>();` declaration at line 174 of `packages/kernel/src/map/tiled.ts`.

### Finding 2: Insufficient Point Validation Logic
**Severity**: Critical
**Issue**: The implementation was checking `point === true` instead of `point !== true` for point object validation.
**Status**: ✅ Fixed
**Resolution**: Corrected the validation to return `'non-point-object'` when `point` is not exactly `true` (line 99, 213, 224 in `tiled.ts`). This matches Tiled JSON semantics where objects are not point objects unless explicitly marked with `point: true`.

### Finding 3: Incorrect Error Code in Design Document
**Severity**: Medium
**Issue**: Design.md contained error code `invalid-object-properties` which does not exist in the implementation's `ParseTiledMapError` union.
**Status**: ✅ Fixed
**Resolution**: Corrected to `invalid-exit-properties` for exit validation errors.

### Finding 4: Unused Error Code in Union
**Severity**: Low
**Issue**: Error code `'invalid-object-properties'` was present in the `ParseTiledMapError` union but never used or documented.
**Status**: ✅ Removed
**Resolution**: Removed the unused error code from the union type (was already removed during implementation).

### Finding 5: Orphan Report File
**Severity**: Low
**Issue**: Orphan file existed at `packages/kernel/reports/2026-12-12-failing-tests.md`.
**Status**: ✅ Fixed
**Resolution**: Deleted the orphan file.

### Finding 6: Fixture Spec References
**Severity**: Low
**Issue**: `tiled-contract.json` and `registry.json` fixtures needed correct canonical spec path references.
**Status**: ✅ Fixed
**Resolution**: Both fixtures reference `openspec/specs/grid/spec.md` with anchors for their respective requirements. The boundary probes verify these resolve to the change delta spec since the requirements are new.

## Summary

All 6 findings have been addressed:
- 2 critical issues fixed (missing seenCells, point validation)
- 1 medium issue resolved (error code corrections)
- 3 low issues fixed (fixture references, orphan file)

All 265 tests pass after fixes. Boundary check passed. Type checking passed. Linting passed.

## Deviations from Process

No deviations from the mandatory OpenSpec tasks steps. All changes made were direct responses to adversarial review findings.