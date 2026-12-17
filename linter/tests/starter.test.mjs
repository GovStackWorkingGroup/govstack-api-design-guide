import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import YAML from 'yaml';
import Ajv from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';

const root = new URL('../../examples/framework/', import.meta.url);
const read = file => readFile(new URL(file, root), 'utf8');
const contract = async () => YAML.parse(await read('resources/api.yml'));
const route = '/v1/items/{itemId}';

test('the starter links one unnumbered draft requirement to its only operation', async () => {
  const { paths } = await contract();
  assert.deepEqual(Object.keys(paths), [route]);
  assert.deepEqual(Object.keys(paths[route]), ['get']);
  assert.equal(paths[route].get.operationId, 'retrieveItem');
  assert.equal(paths[route].get['x-govstack-pii'], false);
  const markdown = await read('modules/core/functionalities/read-item.md');
  const { requirements } = YAML.parse(markdown.split(/^---\s*$/m)[1]);
  assert.equal(requirements.length, 1);
  const [requirement] = requirements;
  assert.equal(requirement.id, undefined);
  assert.equal(requirement.status, 'DRAFT');
  assert.equal(requirement.interaction, 'SERVICE_API');
  assert.equal(requirement.api_operation_id, paths[route].get.operationId);
});

test('starter schemas resolve locally and validate each response example', async () => {
  const api = await contract();
  const ajv = addFormats(new Ajv({ strict: false }));
  ajv.addSchema(api, 'starter');
  JSON.stringify(api, (key, value) => {
    if (key === '$ref') assert.match(value, /^#\//);
    return value;
  });
  const { responses } = api.paths[route].get;
  for (const status of [200, 400, 401, 403, 404, 500]) {
    const media = status === 200 ? 'application/json' : 'application/problem+json';
    const { schema, example } = responses[status].content[media];
    const validate = ajv.compile({ $ref: 'starter' + schema.$ref });
    assert.ok(validate(example), ajv.errorsText(validate.errors));
    if (status !== 200) assert.equal(example.status, status);
  }
});

test('framework starter passes the default rules with only the draft link warning', () => {
  const result = spawnSync(process.execPath, [
    fileURLToPath(new URL('../cli.mjs', import.meta.url)), '--layout', 'framework',
    '--repo-root', fileURLToPath(root), '--format', 'json', '--mode', 'advisory', '--skip-validators',
  ], { encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr || result.stdout);
  const { files } = JSON.parse(result.stdout);
  assert.deepEqual(files.flatMap(file => file.findings.map(f => f.code)), ['framework-provisional-operation']);
});
