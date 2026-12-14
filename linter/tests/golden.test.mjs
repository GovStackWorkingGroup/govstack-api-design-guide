// Golden reference specs — conformance test.
//
// Lints the two GOLDEN reference documents (tests/golden/*.yaml) with the DEFAULT
// bundled ruleset (ruleset.yaml, all formats). The goldens are hand-built to
// satisfy every default check simultaneously and double as reference examples for
// BB spec editors.
//
// BOTH goldens MUST lint to ZERO findings of any severity under the default
// ruleset. The ruleset exempts the guide §5.10 standard unversioned endpoints
// (/health, /ready, /.well-known/*, spec discovery) from the resource-oriented
// rules that do not apply to them (§5.1 version prefix, §5.3 segment casing,
// §12.x pagination, the govstack-7.16 ETag advice check), and counts
// resource/action segments toward the govstack-5.4 depth advice check so the
// cancel and §16.11 action sub-resource paths stay in bounds. Any finding is
// therefore a genuine regression; the test prints the full finding list on
// failure for debugging.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import YAML from 'yaml';
import { makeSpectral, lintFile, RULESET_PATH } from './_lint-helper.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const GOLDEN = join(HERE, 'golden');
const OPENAPI_GOLDEN = resolve(GOLDEN, 'openapi-golden.yaml');
const ASYNCAPI_GOLDEN = resolve(GOLDEN, 'asyncapi-golden.yaml');
const openapi = YAML.parse(await readFile(OPENAPI_GOLDEN, 'utf8'));

test('the registration webhook documents matching Problem examples for subscriber errors', () => {
  const { responses } = openapi.webhooks.registrantRegistered.post;
  for (const status of [400, 401, 403, 410, 500]) {
    const response = responses[status];
    assert.ok(response, `Missing webhook response ${status}`);
    const detail = response.$ref ? openapi.components.responses[response.$ref.split('/').at(-1)] : response;
    const problem = detail.content['application/problem+json'];
    assert.equal(problem.schema.$ref, '#/components/schemas/Problem');
    assert.equal(problem.example.status, status);
    if (status === 401) assert.ok(detail.headers['WWW-Authenticate']);
  }
});

test('the example Idempotency-Key includes literal quotation marks on the wire', () => {
  const { example, schema } = openapi.components.parameters.IdempotencyKey;
  assert.match(example, /^"[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}"$/i);
  assert.ok(example.length <= schema.maxLength);
});

// The DEFAULT ruleset (not the strict profile), matching CI gating.
const spectral = await makeSpectral(RULESET_PATH);

/** A stable, sorted, human-readable dump of findings for assertion messages. */
const dump = (findings) =>
  JSON.stringify(
    findings
      .map((f) => ({ code: f.code, severity: f.severity, path: f.path.join('/'), message: f.message }))
      .sort((a, b) => (a.code + a.path).localeCompare(b.code + b.path)),
    null,
    2,
  );

test('asyncapi-golden.yaml lints clean under the default ruleset (zero findings)', async () => {
  const findings = await lintFile(spectral, ASYNCAPI_GOLDEN);
  assert.equal(
    findings.length,
    0,
    `Expected zero findings for the AsyncAPI golden, got ${findings.length}:\n${dump(findings)}`,
  );
});

test('openapi-golden.yaml lints clean under the default ruleset (zero findings)', async () => {
  const findings = await lintFile(spectral, OPENAPI_GOLDEN);
  assert.equal(
    findings.length,
    0,
    `Expected zero findings for the OpenAPI golden, got ${findings.length}:\n${dump(findings)}`,
  );
});
