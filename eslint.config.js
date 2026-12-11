// ESLint flat config for SUFOB.
//
// Kernel boundary rules (section 2.5 of ADR-000) apply to packages/kernel/src/**:
//   - no Math.random / no Date.now / no new Date / no Date()  (unseeded randomness, wall-clock)
//   - no node:* / fs / path / os / crypto / process / child_process imports
//   - no phaser / pixi.js / react / react-dom / @sufob/view imports
//
// What these rules do NOT catch:
//   - Non-literal computed access and aliasing:
//     Math[someVariable](), const { random } = Math, Reflect.get(Math, "random").
//   - Timer access through a member expression:
//     globalThis.setTimeout(...), (0, setTimeout)(...).
//   - await import("node:" + "fs"), process.getBuiltinModule("fs"), createRequire.
//   - no-restricted-globals matches only identifiers that resolve to a declared
//     global; in the kernel it matches nothing (timers are blocked by typecheck
//     instead: lib: ["ES2022"] and types: [] remove setTimeout etc.).
//
// Typecheck (lib: ["ES2022"], types: []) catches DOM/Node globals that lint
// cannot; lint catches Math.random, Date.now, new Date and Date(). Layered.

import tseslint from 'typescript-eslint';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';

export default tseslint.config(
  {
    ignores: ['.opencode/**', 'node_modules/**', '**/dist/**', 'openspec/**'],
  },
  ...tseslint.configs.recommended,

  {
    files: ['packages/kernel/src/**'],
    plugins: {},
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector:
            "MemberExpression[object.name='Math'][property.name='random'],\n" +
            "MemberExpression[object.name='Math'][property.value='random'],\n" +
            "MemberExpression[object.name='Date'][property.name='now'],\n" +
            "MemberExpression[object.name='Date'][property.value='now'],\n" +
            "NewExpression[callee.name='Date'],\n" +
            "CallExpression[callee.name='Date']",
          message:
            'Use the seeded PRNG from the kernel-contract capability instead of Math.random, ' +
            'and avoid Date.now / new Date / Date() in rules.',
        },
      ],
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: [
                'node:*',
                'node:*/*',
                'fs',
                'fs/promises',
                'path',
                'os',
                'crypto',
                'process',
                'child_process',
              ],
            },
          ],
          paths: ['phaser', 'pixi.js', 'react', 'react-dom', '@sufob/view'],
        },
      ],
      'no-restricted-globals': [
        'error',
        'setTimeout',
        'setInterval',
        'requestAnimationFrame',
        'queueMicrotask',
      ],
    },
  },

  {
    files: ['packages/view/**'],
    languageOptions: {
      globals: {
        ...globals.browser,
      },
    },
    plugins: {
      'react-hooks': reactHooks,
    },
    rules: {
      ...reactHooks.configs['recommended-latest'].rules,
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: [
                'node:*',
                'node:*/*',
                'fs',
                'fs/promises',
                'path',
                'os',
                'crypto',
                'process',
                'child_process',
              ],
            },
          ],
          paths: ['phaser', '@pixi/react'],
        },
      ],
    },
  }
);
