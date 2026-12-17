// Coverage drift checks. Opt-in: only runs under COVERAGE_ENFORCE=1, otherwise
// every check is skipped (with a message). Reconciles three artefacts:
//   ../rules.yaml       — the generated rule catalogue (source of truth)
//   ./coverage.yaml     — the coverage contract (rules, profile rules, repository
//                         conventions and advisory checks -> status -> check names)
//   ruleset.yaml/strict.yaml bundles — the rules actually shipped
//
// It NEVER edits coverage.yaml; it only asserts they agree.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import YAML from 'yaml';
import { loadRuleset, LINTER_DIR, RULESET_PATH, STRICT_PATH } from './_lint-helper.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const FIXTURES = join(HERE, 'fixtures');

const enforce = process.env.COVERAGE_ENFORCE === '1';
const opts = enforce ? {} : { skip: 'set COVERAGE_ENFORCE=1 to run coverage drift checks' };

const CORE_RULE_COUNT = 56;
test('the generated convention links match the driver catalogue', opts, () => {
  const { conventions } = loadCatalogue();
  assert.deepEqual(conventions?.map(c => c.id), loadCoverage().conventions.map(c => c.id));
  for (const { id, title, page, anchor } of conventions) {
    assert.equal(anchor, id);
    assert.ok(readFileSync(resolve(LINTER_DIR, '..', page), 'utf8').includes(`### ${title} <a href="#${id}"`));
  }
});

test('the composite action forwards an optional layout without changing default discovery', () => {
  const action = YAML.parse(readFileSync(join(LINTER_DIR, 'action.yml'), 'utf8'));
  assert.equal(action.inputs.layout?.default, '');
  const step = action.runs.steps.at(-1);
  assert.equal(step.env.LAYOUT, '${{ inputs.layout }}');
  assert.match(step.run, /if \[\[ -n "\$LAYOUT" \]\]; then\s+args\+=\(--layout "\$LAYOUT"\)/);
});
const PROFILE_RULE_COUNT = 36;
const CHECKED_STATUSES = new Set(['implemented', 'partial-proxy', 'strict-only']);

// ---- load artefacts (guarded so the skipped case never throws at import) ----
function loadCatalogue() {
  return YAML.parse(readFileSync(resolve(LINTER_DIR, '..', 'rules.yaml'), 'utf8'));
}
function loadCoverage() {
  return YAML.parse(readFileSync(join(LINTER_DIR, 'coverage.yaml'), 'utf8'));
}

// Every check name in the manifest with its owner and whether it ships only in
// strict.yaml. An entry's spectral_rules are strict when the entry itself is
// strict-only; its strict_rules always are; an advisory check says so itself.
function checkOwnership(coverage) {
  const owned = [];
  for (const section of ['rules', 'profile_rules', 'conventions']) {
    for (const entry of coverage[section] || []) {
      const owner = `${section} ${entry.id}`;
      for (const check of entry.spectral_rules || []) {
        owned.push({ check, owner, strict: entry.status === 'strict-only' });
      }
      for (const check of entry.strict_rules || []) owned.push({ check, owner, strict: true });
    }
  }
  for (const entry of coverage.advisory_checks || []) {
    owned.push({ check: entry.check, owner: `advisory_checks ${entry.was}`, strict: entry.strict === true });
  }
  return owned;
}
function checkNames(coverage, strict) {
  return new Set(checkOwnership(coverage).filter((o) => o.strict === strict).map((o) => o.check));
}
function diff(a, b) {
  return [...a].filter((x) => !b.has(x));
}
function assertSameSet(actual, expected, label) {
  const missing = diff(expected, actual); // in contract, not shipped
  const extra = diff(actual, expected); // shipped, not in contract
  assert.ok(
    missing.length === 0 && extra.length === 0,
    `${label}\n  in contract but not shipped: ${JSON.stringify(missing)}\n` +
      `  shipped but not in contract: ${JSON.stringify(extra)}`,
  );
}
function assertSameRules(catalogueRules, coverageRules, section) {
  const catalogueIds = (catalogueRules || []).map((rule) => String(rule.id));
  const covIds = (coverageRules || []).map((e) => String(e.id));

  const dupes = covIds.filter((id, i) => covIds.indexOf(id) !== i);
  assert.equal(dupes.length, 0, `coverage.yaml ${section} has duplicate ids: ${JSON.stringify([...new Set(dupes)])}`);

  assertSameSet(new Set(covIds), new Set(catalogueIds), `${section} id mismatch between rules.yaml and coverage.yaml:`);

  const coverageById = new Map((coverageRules || []).map((entry) => [String(entry.id), entry]));
  for (const rule of catalogueRules || []) {
    assert.equal(
      coverageById.get(String(rule.id))?.class,
      rule.class,
      `coverage class differs from rules.yaml for ${section} ${rule.id}`,
    );
  }
}

test('(a) rules.yaml and coverage.yaml list exactly the same rule ids, once each', opts, () => {
  const catalogue = loadCatalogue();
  const coverage = loadCoverage();
  assertSameRules(catalogue.rules, coverage.rules, 'rules');
  assertSameRules(catalogue.profile_rules, coverage.profile_rules, 'profile_rules');
});

test('(b) non-strict check names == rules shipped in ruleset.yaml', opts, async () => {
  const contract = checkNames(loadCoverage(), false);
  const bundle = new Set(Object.keys((await loadRuleset(RULESET_PATH)).rules));
  assertSameSet(bundle, contract, 'ruleset.yaml bundle vs coverage non-strict checks:');
});

test('(c) strict check names == the extra rules strict.yaml adds', opts, async () => {
  const contract = checkNames(loadCoverage(), true);
  const main = new Set(Object.keys((await loadRuleset(RULESET_PATH)).rules));
  const strict = new Set(Object.keys((await loadRuleset(STRICT_PATH)).rules));
  const strictExtra = new Set(diff(strict, main));
  assertSameSet(strictExtra, contract, 'strict.yaml extra rules vs coverage strict checks:');
});

test('(d) every check has pass+fail fixtures', opts, () => {
  const names = new Set(checkOwnership(loadCoverage()).map((o) => o.check));
  const missing = [];
  for (const name of names) {
    const dir = join(FIXTURES, name);
    if (!existsSync(join(dir, 'pass.yaml')) || !existsSync(join(dir, 'fail.yaml'))) missing.push(name);
  }
  assert.equal(missing.length, 0, `spectral rules without pass+fail fixtures: ${JSON.stringify(missing.sort())}`);
});

test('(e) every check name has exactly one owner', opts, () => {
  const owners = new Map();
  for (const { check, owner } of checkOwnership(loadCoverage())) {
    owners.set(check, [...(owners.get(check) || []), owner]);
  }
  const shared = [...owners].filter(([, list]) => list.length > 1).map(([check, list]) => `${check}: ${list.join(', ')}`);
  assert.equal(shared.length, 0, `check names with more than one owner:\n  ${shared.join('\n  ')}`);
});

test('(f) rules.yaml holds the 56 core rules and the 36 profile rules', opts, () => {
  const catalogue = loadCatalogue();
  assert.equal(catalogue.rule_count, CORE_RULE_COUNT);
  assert.equal(catalogue.profile_rule_count, PROFILE_RULE_COUNT);
  assert.equal(catalogue.rules?.length, CORE_RULE_COUNT);
  assert.equal(catalogue.profile_rules?.length, PROFILE_RULE_COUNT);
});

test('(g) an entry owns checks exactly when its status says it is checked', opts, () => {
  const coverage = loadCoverage();
  const problems = [];
  for (const section of ['rules', 'profile_rules', 'conventions']) {
    for (const entry of coverage[section] || []) {
      const label = `${section} ${entry.id} (${entry.status})`;
      const defaultChecks = entry.spectral_rules || [];
      const strictChecks = entry.strict_rules || [];
      if (!CHECKED_STATUSES.has(entry.status) && (defaultChecks.length || strictChecks.length)) {
        problems.push(`${label} owns checks`);
      }
      if (CHECKED_STATUSES.has(entry.status) && defaultChecks.length === 0) {
        problems.push(`${label} lists no spectral_rules`);
      }
      if (entry.status === 'strict-only' && strictChecks.length) {
        problems.push(`${label} must list its checks in spectral_rules, not strict_rules`);
      }
    }
  }
  assert.equal(problems.length, 0, problems.join('\n'));
});
