// scripts/check-boundaries.mjs
// Bootstrapped ADR-000 T5: three boundary probes that must keep failing.
// Runs as the last step of `pnpm verify` and exits non-zero if any probe
// stops failing (a DOM probe compiles, a Math.random probe lints clean, or a
// fixture spec fails to resolve).
//
// Per ADR-000 §2.8 item 4 / D7 item 1: probe files live only in the OS temp
// directory, never inside the repo. Each run writes exactly two files into a
// fresh temp subdirectory (the probe source plus a tsconfig for the DOM probe),
// then deletes the whole subdirectory before exiting. A failed run leaves no
// residue and a second `pnpm verify` stays green.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const REPO_ROOT = new URL('../', import.meta.url).pathname;
const KERNEL_TSCONFIG = path.join(REPO_ROOT, 'packages/kernel/tsconfig.json');
const ESLINT_CONFIG = path.join(REPO_ROOT, 'eslint.config.js');
const FIXTURES_DIR = path.join(REPO_ROOT, 'fixtures');

// Probe source: references only DOM names (`document`). With
// `lib: ["ES2022"]` and `types: []` (kernel tsconfig) `document` is not found.
const DOM_PROBE_SOURCE = `\
const x = document;
void x;
`;

const LINT_PROBE_SOURCE = `\
void Math.random();
`;

let exitCode = 0;
const report = [];
const tempDirs = [];

function log(line) {
  report.push(line);
}

function ensureTempSubdir() {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'sufob-probe-'));
  tempDirs.push(base);
  return base;
}

function cleanup() {
  for (const dir of tempDirs) {
    try {
      fs.rmSync(dir, { recursive: true, force: true });
    } catch {
      // Best effort; a leftover temp dir outside the repo does not break
      // the gate.
    }
  }
}

// ---------------------------------------------------------------- DOM probe
function runDomProbe() {
  const dir = ensureTempSubdir();
  const probeFile = path.join(dir, 'probe-dom.ts');
  const tsconfig = {
    extends: KERNEL_TSCONFIG,
    compilerOptions: {
      rootDir: dir,
      composite: false,
      declaration: false,
      outDir: dir,
      noEmit: true,
    },
    files: [path.basename(probeFile)],
    include: [],
  };
  fs.writeFileSync(probeFile, DOM_PROBE_SOURCE);
  fs.writeFileSync(path.join(dir, 'tsconfig.probe.json'), JSON.stringify(tsconfig, null, 2));

  // Resolve the repo-local compiler; `tsc` is not on PATH outside pnpm scripts.
  const tscBin = path.join(REPO_ROOT, 'node_modules/typescript/bin/tsc');
  let output;
  try {
    execFileSync(
      process.execPath,
      [tscBin, '--project', path.join(dir, 'tsconfig.probe.json'), '--pretty', 'false'],
      { cwd: dir, encoding: 'utf8' }
    );
  } catch (err) {
    if (typeof err.code === 'string') {
      // Spawn failure (ENOENT, EACCES): the probe never ran, so it proves nothing.
      exitCode = 2;
      log(`DOM probe FAILED: broken probe, could not spawn tsc (${err.code}): ${err.message}`);
      return;
    }
    output = (err.stdout ? String(err.stdout) : '') + '\n' + (err.stderr ? String(err.stderr) : '');
  }

  if (output === undefined) {
    // Compiled cleanly: probe stopped failing → boundary regression.
    exitCode = 1;
    log(
      'DOM probe FAILED: probe-dom.ts compiled cleanly (document is visible). Boundary regressed.'
    );
    return;
  }

  const namesDocument = /document/.test(output);
  if (!namesDocument) {
    // Broken probe (missing tsconfig, syntax error, tsconfig resolution failure).
    exitCode = 2;
    log(`DOM probe FAILED: broken probe, diagnostic does not name 'document':\n${output}`);
    return;
  }

  log('DOM probe OK: document is not found (kernel isolation holds).');
}

// ---------------------------------------------------------------- Lint probe
function runLintProbe() {
  const dir = ensureTempSubdir();
  const probeFile = path.join(dir, 'probe-lint.ts');
  fs.writeFileSync(probeFile, LINT_PROBE_SOURCE);

  let stdout;
  let stderr;
  try {
    stdout = execFileSync(
      'npx',
      [
        'eslint',
        '--config',
        ESLINT_CONFIG,
        '--stdin',
        '--stdin-filename',
        'packages/kernel/src/probe-lint.ts',
        '--no-ignore',
      ],
      { cwd: REPO_ROOT, encoding: 'utf8', input: LINT_PROBE_SOURCE }
    );
  } catch (err) {
    stdout = err.stdout ? String(err.stdout) : '';
    stderr = err.stderr ? String(err.stderr) : String(err);
  }

  const output = stdout + (stderr ?? '');
  const namesRestrictedSyntax = /no-restricted-syntax/.test(output);

  if (!namesRestrictedSyntax) {
    exitCode = 1;
    log('Lint probe FAILED: Math.random() did not trigger no-restricted-syntax.');
    return;
  }

  log('Lint probe OK: Math.random() triggers no-restricted-syntax (kernel boundary holds).');
}

// ---------------------------------------------------------------- Fixture probe
function slugify(heading) {
  return heading
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9-]/g, '');
}

function headingDefined(file, headingSlug) {
  let text;
  try {
    text = fs.readFileSync(file, 'utf8');
  } catch {
    return false;
  }
  // `g` is required by matchAll; a non-global exec loop never advances.
  const reqRe = /^### Requirement: (.*)$/gm;
  for (const match of text.matchAll(reqRe)) {
    if (slugify(match[1].trim()) === headingSlug) {
      return true;
    }
  }
  return false;
}

// Resolution order per ADR-000 §2.6:
// (1) any non-archived openspec/changes/*/specs/<capability>/spec.md that
//     defines the requirement, then (2) openspec/specs/<capability>/spec.md.
// archive/ is excluded. The heading slug is the GitHub-style slug of the
// `### Requirement: <name>` heading.
function resolveSpec(specRef, fixtureFile) {
  const m = specRef.match(/^openspec\/specs\/([^/]+)\/spec\.md#([^#]+)$/);
  if (!m) {
    log(`  (fixture ${fixtureFile}: spec ${specRef} is not a canonical path)`);
    return false;
  }
  const [, capability, headingSlug] = m;

  // (1) non-archived change deltas, sorted for deterministic output.
  const changesDir = path.join(REPO_ROOT, 'openspec/changes');
  let changeDeltas;
  try {
    changeDeltas = fs.readdirSync(changesDir, { withFileTypes: true });
  } catch {
    changeDeltas = [];
  }

  const candidates = [];
  for (const entry of changeDeltas) {
    if (!entry.isDirectory() || entry.name === 'archive') continue;
    const delta = path.join(changesDir, entry.name, 'specs', capability, 'spec.md');
    if (fs.existsSync(delta) && headingDefined(delta, headingSlug)) {
      candidates.push(delta);
    }
  }

  if (candidates.length > 1) {
    log(`  (fixture ${fixtureFile}: ${specRef} is ambiguous, defined in ${candidates.join(', ')})`);
    return false;
  }
  if (candidates.length === 1) {
    log(`  (fixture ${fixtureFile}: ${specRef} resolves to ${candidates[0]})`);
    return true;
  }

  // (2) canonical openspec/specs/.
  const canonical = path.join(REPO_ROOT, 'openspec/specs', capability, 'spec.md');
  if (fs.existsSync(canonical) && headingDefined(canonical, headingSlug)) {
    log(`  (fixture ${fixtureFile}: ${specRef} resolves to ${canonical})`);
    return true;
  }

  log(
    `  (fixture ${fixtureFile}: ${specRef} does not resolve to any ${capability} spec heading ${headingSlug})`
  );
  return false;
}

function runFixtureProbe() {
  let relativeFiles;
  try {
    relativeFiles = fs.readdirSync(FIXTURES_DIR, { recursive: true });
  } catch {
    // Empty or missing fixtures/ is a valid early state.
    log('Fixture probe OK: no fixtures/ to validate.');
    return;
  }

  const jsonFiles = relativeFiles
    .filter((f) => f.endsWith('.json'))
    .map((f) => path.join(FIXTURES_DIR, f))
    .sort();

  for (const file of jsonFiles) {
    let parsed;
    try {
      parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
    } catch (err) {
      exitCode = 1;
      log(`Fixture probe FAILED: ${file} does not parse as JSON: ${err.message}`);
      continue;
    }

    const errors = [];
    if (!parsed || typeof parsed !== 'object') {
      errors.push('top level is not an object');
    } else {
      if (parsed.fixtureVersion !== 1) {
        errors.push(`fixtureVersion is ${String(parsed.fixtureVersion)}, expected 1`);
      }
      if (typeof parsed.spec !== 'string' || parsed.spec.length === 0) {
        errors.push('spec is missing or not a string');
      } else if (!resolveSpec(parsed.spec, file)) {
        errors.push(`spec does not resolve: ${parsed.spec}`);
      }
      if (!Array.isArray(parsed.cases)) {
        errors.push('cases is missing or not an array');
      } else {
        const ids = new Set();
        for (const c of parsed.cases) {
          if (!c || typeof c !== 'object') {
            errors.push('a case is not an object');
            continue;
          }
          if (typeof c.id !== 'string' || c.id.length === 0) {
            errors.push(`a case in ${path.basename(file)} has no id`);
          } else if (ids.has(c.id)) {
            errors.push(`duplicate case id ${c.id} in ${path.basename(file)}`);
          }
          ids.add(c.id);
          if (!c.input || typeof c.input !== 'object') {
            errors.push(`case ${c.id}: input is missing`);
          }
          if (!c.expected || typeof c.expected !== 'object') {
            errors.push(`case ${c.id}: expected is missing`);
          }
        }
      }
    }

    if (errors.length > 0) {
      exitCode = 1;
      log(`Fixture probe FAILED: ${file}: ${errors.join('; ')}`);
      continue;
    }

    log(`Fixture probe OK: ${path.relative(REPO_ROOT, file)}.`);
  }
}

// ---------------------------------------------------------------- main
runDomProbe();
runLintProbe();
runFixtureProbe();
cleanup();

for (const line of report) {
  console.log(line);
}

process.exit(exitCode);
