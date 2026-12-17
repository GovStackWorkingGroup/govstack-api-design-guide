import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import Ajv from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import YAML from 'yaml';

const load = async path => YAML.parse(await readFile(new URL(path, import.meta.url), 'utf8'));
const api = await load('./golden/openapi-golden.yaml');
const common = await load('./common/govstack-openapi-common.yaml');
const { schemas, responses, headers } = api.components;
const ajv = addFormats(new Ajv({ strict: false }));
ajv.addSchema(common, 'https://example.org/common/govstack-openapi-common.yaml');
ajv.addSchema(api, 'https://example.org/golden/openapi-golden.yaml');
const compile = path => ajv.compile({ $ref: 'https://example.org/golden/openapi-golden.yaml#/components/' + path });
const registration = ['ACTIVE', 'SUSPENDED', 'DEREGISTERED'];

test('both golden surfaces identify the same fictional enrolment example', async () => {
  const events = await load('./golden/asyncapi-golden.yaml');
  for (const doc of [api, events]) {
    assert.match(doc.info.title, /Fictional Enrolment/);
    assert.doesNotMatch(JSON.stringify(doc), /\bregistry\b/i);
    assert.match(JSON.stringify(doc), /global\.govstack\.enrolment\./);
  }
});

test('the AsyncAPI event allows new registration statuses like the HTTP webhook', async () => {
  const contract = await load('./golden/asyncapi-golden.yaml');
  const event = Object.values(contract.components.messages).find(m => m.name === 'registrantRegisteredEvent');
  const schema = event.payload.allOf[1].properties.data.properties.registrationStatus;
  assert.deepEqual(schema['x-extensible-enum'], registration);
  assert.ok(ajv.compile(schema)('FUTURE'));
});

for (const [name, field, known] of [
  ['Registrant', 'registrationStatus', registration],
  ['RegistrantEventData', 'registrationStatus', registration],
  ['Operation', 'status', ['PENDING', 'RUNNING', 'SUCCEEDED', 'FAILED', 'CANCELLED']],
  ['Subscription', 'status', ['ACTIVE', 'PAUSED']],
]) {
  test(`${name} lists known statuses and accepts future strings`, () => {
    const validate = compile(`schemas/${name}/properties/${field}`);
    assert.deepEqual(schemas[name].properties[field]['x-extensible-enum'], known);
    for (const status of [...known, 'FUTURE']) assert.ok(validate(status));
    assert.equal(validate(1), false);
  });
}

for (const name of ['RegistrantPatch', 'RegistrantSearchRequest']) {
  test(`${name} accepts only supported statuses`, () => {
    const validate = compile(`schemas/${name}/properties/registrationStatus`);
    assert.equal(schemas[name].properties.registrationStatus['x-extensible-enum'], undefined);
    for (const status of registration) assert.ok(validate(status));
    for (const status of ['FUTURE', 'INACTIVE', 1]) assert.equal(validate(status), false);
  });
}

test('problem text and embedded Operation errors declare the default language', () => {
  assert.match(api.info.description, /default response language is English \(en\)/i);
  const check = response => {
    const ref = response.headers['Content-Language'].$ref;
    assert.equal(ref, '#/components/headers/ContentLanguage');
    assert.equal(headers.ContentLanguage.schema.const, 'en');
    assert.equal(headers.ContentLanguage.required, true);
  };
  for (const response of Object.values(responses)) {
    if (response.content?.['application/problem+json']) check(response);
  }
  check(api.webhooks.registrantRegistered.post.responses[410]);
  for (const path of Object.values(api.paths)) {
    for (const operation of Object.values(path)) {
      for (const response of Object.values(operation.responses ?? {})) {
        if (response.content?.['application/json'].schema.$ref === '#/components/schemas/Operation') check(response);
      }
    }
  }
});

const problem = name => responses[name].content['application/problem+json'];
const validateProblem = name => compile(`responses/${name}/content/application~1problem+json/schema`);

test('400 separates malformed requests from schema errors and 422 identifies domain errors', () => {
  const malformed = problem('BadRequest').example;
  const structural = problem('BadRequest').schema.examples[0];
  const domain = problem('ValidationFailed').example;
  assert.equal(structural.status, 400);
  assert.equal(domain.status, 422);
  assert.equal(domain.errors[0].pointer, '/birthDate');
  assert.match(domain.errors[0].message, /future/i);
  const bad = validateProblem('BadRequest');
  assert.ok(bad(malformed));
  assert.equal(bad({ ...malformed, errors: structural.errors }), false);
  for (const [name, example] of [['BadRequest', structural], ['ValidationFailed', domain]]) {
    const validate = validateProblem(name);
    const { errors, ...missing } = example;
    assert.ok(validate(example), ajv.errorsText(validate.errors));
    assert.equal(validate(missing), false);
    assert.equal(validate({ ...example, errors: [] }), false);
    assert.equal(validate({ ...example, errors: [{ pointer: '/birthDate' }] }), false);
    assert.equal(validate({ ...example, status: example.status === 400 ? 422 : 400 }), false);
  }
});

test('422 key mismatch omits field errors on both kinds of idempotent retry', () => {
  const mismatch = problem('KeyMismatch').example;
  for (const name of ['KeyMismatch', 'ValidationFailed']) {
    const validate = validateProblem(name);
    assert.ok(validate(mismatch));
    assert.equal(validate({ ...mismatch, errors: problem('ValidationFailed').example.errors }), false);
  }
});

test('replacement accepts the same domain violation as creation but has no idempotency key', () => {
  const put = api.paths['/v1/registrants/{registrantId}'].put;
  const name = put.responses[422].$ref.split('/').at(-1);
  const validate = validateProblem(name);
  const domain = problem('ValidationFailed').example;
  assert.ok(validate(domain));
  assert.equal(validate({ ...domain, errors: [] }), false);
  assert.equal(validate(problem('KeyMismatch').example), false);
});
