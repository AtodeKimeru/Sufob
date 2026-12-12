# Failing Tests Report

## Date: 2026-12-12

## Command

`npx vitest run packages/kernel/test/combat-cast-spell.test.ts --reporter=verbose`

## Output Summary

6 tests failed (all new cast-spell fixture cases) for the right reason: the
`castSpell` kernel function did not exist yet, and the test harness did not
handle the `castSpell` prelude op, so the fixture's cast steps were silently
skipped and the spell was never cast.

Sample failure (test: cast-known-spell-with-enough-ap-success):

```
AssertionError: expected { ok: true, activeId: 'player', …(9) } to match object { ok: true, activeAp: 3, …(1) }
- Expected
+ Received

  {
-   "activeAp": 3,
+   "activeAp": 6,
    "activeId": "player",
    "ok": true,
  }
```

Sample failure (test: cast-unknown-spell-fails):

```
AssertionError: expected { ok: true, activeId: 'player', …(9) } to match object { ok: false, error: 'spell-not-known' }

- Expected
+ Received

  {
-   "error": "spell-not-known",
-   "ok": false,
+   "ok": true,
  }
```

All 237 pre-existing tests passed; only the 6 new cast-spell cases failed.

## Notes

- The test harness was extended in the same change to support the `castSpell`
  prelude op and the `spells` input; the pre-existing tests were untouched.
