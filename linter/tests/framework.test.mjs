import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { checkFramework } from '../framework.mjs';

async function check(t, markdown) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'framework-'));
  t.after(() => fs.rm(root, { recursive: true }));
  const dir = path.join(root, 'modules/core/functionalities');
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(path.join(dir, 'items.md'), markdown);
  const findings = [];
  const api = { paths: { '/items': { get: { operationId: 'list' } } } };
  await checkFramework(root, api, ['get'], (file, code, message, severity = 'error') => {
    findings.push([code, severity]);
  });
  return findings;
}

test('front matter must start the file and contain a requirements list with valid traceability fields', async t => {
  for (const markdown of [
    'Body\n---\nrequirements: []\n---',
    '---\nrequirements: {}\n---',
    '---\nrequirements: [null]\n---',
    '---\nrequirements: [{status: TYPO}]\n---',
    '---\nrequirements: [{status: PUBLISHED, interaction: INTERNAL}]\n---',
    '---\nrequirements: [{status: DRAFT, interaction: SERVICE}]\n---',
    '---\nrequirements: [{status: DRAFT, api_operation_id: [list]}]\n---',
  ]) {
    assert.deepEqual(await check(t, markdown), [['invalid-metadata', 'error'], ['unlinked-operation', 'error']], markdown);
  }
});

test('published links supersede provisional links and draft gaps warn', async t => {
  const markdown = `---
requirements:
  - {status: DRAFT, interaction: SERVICE_API}
  - {status: CANDIDATE, interaction: SERVICE_API, api_operation_id: other}
  - {id: 1, status: ACCEPTED, interaction: SERVICE_API, api_operation_id: list}
  - {id: 2, status: PUBLISHED, interaction: SERVICE_API, api_operation_id: list}
---
`;
  assert.deepEqual(await check(t, markdown.replaceAll('\n', '\r\n')), [
    ['missing-link', 'warn'], ['unknown-operation', 'warn'],
  ]);
});

test('consumed, withdrawn and deprecated links cannot cover a local operation', async t => {
  assert.deepEqual(await check(t, `---
requirements:
  - {id: 1, status: PUBLISHED, interaction: CONSUMED_API, api_operation_id: list}
  - {status: WITHDRAWN, interaction: SERVICE_API, api_operation_id: list}
  - {id: 2, status: DEPRECATED, interaction: SERVICE_API, api_operation_id: list}
---
`), [['unlinked-operation', 'error']]);
});
