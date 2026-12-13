# Boundary Probes Report

## Date: 2026-12-12

## Command

`pnpm check:boundaries`

## Output Summary

```
DOM probe OK: document is not found (kernel isolation holds).
Lint probe OK: Math.random() triggers no-restricted-syntax (kernel boundary holds).
Fixture probe OK: fixtures/combat/cast-spell.json.
... (all other fixture probes)
```

All probes passed, including the new `fixtures/combat/cast-spell.json` probe.

## Notes

- The `cast-spell.json` fixture spec anchor resolves to the change spec
  directory because the requirement is not yet synced into the canonical
  spec; the probe still passes.
