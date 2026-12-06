#!/usr/bin/env node
/**
 * Derive the beta version published by .github/workflows/publish-beta.yml.
 *
 * A clean release moves to the next patch, because `1.0.1-beta.7` is the beta *of* 1.0.1
 * and sorts above the shipped 1.0.0. A version that is already a prerelease keeps its
 * core number, so re-cutting a beta does not drift the target version:
 *
 *   1.0.0          -> 1.0.1-beta.<run>
 *   1.0.1-beta.4   -> 1.0.1-beta.<run>
 *   1.2.3+build.7  -> 1.2.4-beta.<run>
 *
 * The run number keeps every build unique; a retried run passes its attempt number so
 * the retry is published as `<version>.<attempt>` instead of colliding with the original.
 *
 * Usage: node scripts/beta-version.mjs [baseVersion] [runNumber] [runAttempt]
 *   baseVersion defaults to package.json, runNumber to GITHUB_RUN_NUMBER and
 *   runAttempt to GITHUB_RUN_ATTEMPT (1 when unset). Prints the version on one line.
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));

function parseVersion(version) {
  const match = /^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/.exec(
    version.trim(),
  );
  if (!match) throw new Error(`not a semantic version: ${version}`);
  return {
    major: Number(match[1]),
    minor: Number(match[2]),
    patch: Number(match[3]),
    prerelease: match[4] ?? '',
  };
}

const baseArg = process.argv[2] || process.env.BASE_VERSION || '';
const base = baseArg || JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).version;
const run = process.argv[3] || process.env.GITHUB_RUN_NUMBER || '';
const attempt = process.argv[4] || process.env.GITHUB_RUN_ATTEMPT || '1';

if (!/^[1-9]\d*$/.test(run)) {
  throw new Error('a positive run number is required (GITHUB_RUN_NUMBER or the second argument)');
}
if (!/^[1-9]\d*$/.test(attempt)) {
  throw new Error(`not a run attempt: ${attempt}`);
}

const parsed = parseVersion(base);
const core = parsed.prerelease
  ? `${parsed.major}.${parsed.minor}.${parsed.patch}`
  : `${parsed.major}.${parsed.minor}.${parsed.patch + 1}`;
const retry = attempt === '1' ? '' : `.${attempt}`;

process.stdout.write(`${core}-beta.${run}${retry}\n`);
