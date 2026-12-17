import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeSpectral, lintString, RULESET_PATH } from './_lint-helper.mjs';

const spectral = await makeSpectral(RULESET_PATH);
async function lint(item, codes, extra = {}) {
  const doc = { openapi: '3.1.0', info: { title: 'Policies', version: '1.0.0' },
    paths: { '/v1/policies': item }, ...extra };
  return (await lintString(spectral, JSON.stringify(doc))).filter((f) => codes.includes(f.code));
}

test('ETag advice stays on the GET when the response is shared and skips declared no-store only', async () => {
  const get = { responses: { 200: { $ref: '#/components/responses/Shared' } } };
  const check = schema => lint({ get }, ['govstack-7.16'], { components: { responses: {
    Shared: { description: 'Result', headers: { 'cache-Control': { schema } } },
  } } });
  for (const schema of [{ const: 'private, NO-STORE' }, { enum: ['no-store'] }]) {
    assert.deepEqual(await check(schema), []);
  }
  for (const schema of [{ const: 'no-cache' }, { enum: ['no-store', 'public'] }, { example: 'no-store' }]) {
    const advice = await check(schema);
    assert.equal(advice.length, 2);
    for (const f of advice) assert.deepEqual(f.path, ['paths', '/v1/policies', 'get']);
  }
});

test('strict singular advice distinguishes a singleton from a collection response', async () => {
  const strict = await makeSpectral();
  const check = async schema => {
    const get = { responses: { 200: { description: 'OK', content: { 'application/json': { schema } } } } };
    const doc = { openapi: '3.1.0', info: { title: 'Profile', version: '1.0.0' }, paths: { '/v1/profile': { get } } };
    return (await lintString(strict, JSON.stringify(doc))).filter(f => f.code === 'govstack-5.2');
  };
  assert.deepEqual(await check({ type: 'object', properties: { name: { type: 'string' } } }), []);
  assert.equal((await check({ type: 'object', properties: { items: { type: 'array' } } })).length, 1);
  assert.equal((await check({ type: 'array' })).length, 1);
});

test('deprecated responses require Deprecation and Link, with conditional Sunset advice', async () => {
  const codes = ['govstack-18.5', 'govstack-18.5-sunset'];
  const check = (headers) => lint({ get: { deprecated: true, responses: {
    200: { description: 'OK', headers }, 400: { description: 'Invalid' },
  } } }, codes);
  const missing = await check({});
  for (const name of ['Deprecation', 'Link']) {
    assert.equal(missing.filter((f) => f.severity === 0 && f.message.includes('"' + name + '"')).length, 1);
  }
  const headers = { deprecation: {}, LINK: {} };
  assert.deepEqual((await check(headers)).map((f) => [f.code, f.severity]), [[codes[1], 1]]);
  assert.deepEqual(await check({ ...headers, sunset: {} }), []);
});

test('one language pairing check per operation, including inherited parameters and localised errors', async () => {
  const codes = ['govstack-8.2', 'govstack-19.4-openapi'];
  const parameters = [{ in: 'header', name: 'Accept-Language' }];
  const get = { responses: { 200: { description: 'OK' } } };
  assert.deepEqual((await lint({ parameters, get }, codes)).map((f) => f.code), [codes[0]]);
  get.parameters = parameters;
  assert.deepEqual((await lint({ parameters, get }, codes)).map((f) => f.code), [codes[1]]);
  get.responses[404] = { description: 'Missing', headers: { 'Content-Language': {} } };
  assert.deepEqual(await lint({ parameters, get }, codes), []);
});

test('query credentials in schemes produce only the scheme error', async () => {
  const components = { securitySchemes: { key: { type: 'apiKey', in: 'query', name: 'key' } } };
  const results = await lint({}, ['govstack-8.1', 'govstack-13.5'], { components });
  assert.deepEqual(results.map((f) => f.code), ['govstack-13.5']);
});

test('JSON Patch is a supported PATCH format', async () => {
  const content = { 'application/json-patch+json': {} };
  assert.deepEqual(await lint({ patch: { requestBody: { content } } }, ['govstack-6.4']), []);
});

test('HEAD 401 requires WWW-Authenticate', async () => {
  const head = { responses: { 401: { description: 'Unauthorized' } } };
  assert.equal((await lint({ head }, ['govstack-7.6'])).length, 1);
});

test('explicit overrides do not replace the declared security default', async () => {
  const components = { securitySchemes: { auth: { type: 'http', scheme: 'bearer' } } };
  const check = (security, override = []) =>
    lint({ get: { security: override } }, ['govstack-13.1'], { components, security });
  for (const security of [undefined, [], [{}], [{ auth: [] }, {}], [{ missing: [] }]]) {
    assert.equal((await check(security)).length, 1);
  }
  assert.deepEqual(await check([{ auth: [] }]), []);
  assert.equal((await check([{ auth: [] }], [{ missing: [] }])).length, 1);
});
