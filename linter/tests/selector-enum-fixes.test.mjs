import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { makeSpectral, lintFile, lintString, RULESET_PATH } from './_lint-helper.mjs';
import s09ClosedEnum from '../functions/s09-closedEnum.js';

const spectral = await makeSpectral(RULESET_PATH);
const ENUM_RULES = new Set(['govstack-9.7', 'govstack-9.9']);
const HERE = dirname(fileURLToPath(import.meta.url));

const lintEnums = async (document) =>
  (await lintString(spectral, JSON.stringify(document))).filter((finding) => ENUM_RULES.has(finding.code));

const response = (schema = { type: 'object' }) => ({
  description: 'OK.',
  content: { 'application/json': { schema } },
});

const baseDocument = (schemas, operation) => ({
  openapi: '3.1.0',
  info: { title: 'Selector enum checks', version: '1.0.0', description: 'Selector contracts.' },
  paths: {
    '/v1/policies': { get: operation },
  },
  components: { schemas },
});

test('request-only query and body selector enums are exempt from 9.7 and 9.9', async () => {
  const document = baseDocument(
    {
      QueryFields: { type: 'array', items: { type: 'string', enum: ['policyName', 'effectiveDate'] } },
      QuerySort: { oneOf: [{ type: 'string', enum: ['effectiveDate', '-effectiveDate'] }] },
      BodyFields: { type: 'string', enum: ['policyName', 'effectiveDate'] },
      SearchRequest: {
        type: 'object',
        properties: {
          fields: { $ref: '#/components/schemas/BodyFields' },
          sort: { type: 'array', items: { type: 'string', enum: ['policyName', '-policyName'] } },
        },
      },
    },
    {
      operationId: 'listPolicies',
      parameters: [
        { name: 'fields', in: 'query', schema: { $ref: '#/components/schemas/QueryFields' } },
        { name: 'sort', in: 'query', schema: { $ref: '#/components/schemas/QuerySort' } },
      ],
      requestBody: {
        content: { 'application/json': { schema: { $ref: '#/components/schemas/SearchRequest' } } },
      },
      responses: { 200: response() },
    },
  );
  document.components.parameters = {
    PolicyFields: {
      name: 'fields',
      in: 'query',
      schema: { $ref: '#/components/schemas/QueryFields' },
    },
  };
  document.paths['/v1/policies'].get.parameters[0] = {
    $ref: '#/components/parameters/PolicyFields',
  };

  assert.deepEqual(await lintEnums(document), []);
});

test('a selector schema also emitted in a response is not request-only', async () => {
  const document = baseDocument(
    {
      SharedFields: { type: 'array', items: { type: 'string', enum: ['policyName'] } },
      SharedSearch: {
        type: 'object',
        properties: {
          sort: { type: 'string', enum: ['effectiveDate'] },
        },
      },
      Envelope: {
        type: 'object',
        properties: {
          fields: { $ref: '#/components/schemas/SharedFields' },
          search: { $ref: '#/components/schemas/SharedSearch' },
        },
      },
    },
    {
      operationId: 'listPolicies',
      parameters: [
        { name: 'fields', in: 'query', schema: { $ref: '#/components/schemas/SharedFields' } },
      ],
      requestBody: {
        content: { 'application/json': { schema: { $ref: '#/components/schemas/SharedSearch' } } },
      },
      responses: {
        200: response({ $ref: '#/components/schemas/Envelope' }),
      },
    },
  );
  document.components.responses = {
    SharedEnvelope: response({ $ref: '#/components/schemas/Envelope' }),
  };
  document.paths['/v1/policies'].get.responses[200] = {
    $ref: '#/components/responses/SharedEnvelope',
  };

  const findings = await lintEnums(document);
  for (const component of ['SharedFields', 'SharedSearch']) {
    const componentFindings = findings.filter((finding) => finding.path[2] === component);
    assert.deepEqual(
      new Set(componentFindings.map((finding) => finding.code)),
      new Set(['govstack-9.9']),
      `${component}: ${JSON.stringify(componentFindings)}`,
    );
  }
});

test('a selector schema emitted in an outbound callback is not request-only', async () => {
  const document = baseDocument(
    { CallbackFields: { type: 'string', enum: ['policyName'] } },
    {
      operationId: 'listPolicies',
      parameters: [
        { name: 'fields', in: 'query', schema: { $ref: '#/components/schemas/CallbackFields' } },
      ],
      responses: { 200: response() },
      callbacks: {
        result: {
          '{$request.body#/callbackUrl}': {
            post: {
              requestBody: {
                content: {
                  'application/json': { schema: { $ref: '#/components/schemas/CallbackFields' } },
                },
              },
              responses: { 204: { description: 'Accepted.' } },
            },
          },
        },
      },
    },
  );

  const findings = await lintEnums(document);
  assert.deepEqual(new Set(findings.map((finding) => finding.code)), new Set(['govstack-9.9']));
});

test('a selector schema emitted in an outbound webhook is not request-only', async () => {
  const document = baseDocument(
    { WebhookFields: { type: 'string', enum: ['policyName'] } },
    {
      operationId: 'listPolicies',
      parameters: [
        { name: 'fields', in: 'query', schema: { $ref: '#/components/schemas/WebhookFields' } },
      ],
      responses: { 200: response() },
    },
  );
  document.webhooks = {
    policyChanged: {
      post: {
        requestBody: {
          content: {
            'application/json': { schema: { $ref: '#/components/schemas/WebhookFields' } },
          },
        },
        responses: { 204: { description: 'Accepted.' } },
      },
    },
  };

  const findings = await lintEnums(document);
  assert.deepEqual(new Set(findings.map((finding) => finding.code)), new Set(['govstack-9.9']));
});

test('selector recognition does not mask state vocabularies or unused name lookalikes', async () => {
  const document = baseDocument(
    {
      SearchRequest: {
        type: 'object',
        properties: {
          fields: { type: 'array', items: { type: 'string', enum: ['policyName'] } },
          state: { type: 'string', enum: ['pendingReview'] },
          criteria: {
            type: 'object',
            properties: {
              fields: {
                type: 'object',
                properties: {
                  state: { type: 'string', enum: ['pendingReview'] },
                },
              },
            },
          },
        },
      },
      UnusedFields: { type: 'string', enum: ['policyName'] },
    },
    {
      operationId: 'searchPolicies',
      requestBody: {
        content: { 'application/json': { schema: { $ref: '#/components/schemas/SearchRequest' } } },
      },
      responses: { 200: response() },
    },
  );

  const findings = await lintEnums(document);
  const searchFindings = findings.filter((finding) => finding.path[2] === 'SearchRequest');
  assert.deepEqual(new Set(searchFindings.map((finding) => finding.code)), ENUM_RULES);
  assert.equal(searchFindings.length, 4, JSON.stringify(searchFindings));
  assert.ok(searchFindings.every((finding) => !finding.path.includes('items')), JSON.stringify(searchFindings));

  const unusedFindings = findings.filter((finding) => finding.path[2] === 'UnusedFields');
  assert.deepEqual(new Set(unusedFindings.map((finding) => finding.code)), ENUM_RULES);
});

test('9.7 casing findings use info severity for the SHOULD rule', async () => {
  const document = baseDocument(
    { Status: { type: 'string', enum: ['pendingReview'] } },
    { operationId: 'listPolicies', responses: { 200: response() } },
  );

  const findings = (await lintEnums(document)).filter((finding) => finding.code === 'govstack-9.7');
  assert.equal(findings.length, 1, JSON.stringify(findings));
  assert.equal(findings[0].severity, 2);
  assert.match(findings[0].message, /should use SCREAMING_SNAKE_CASE/);
  assert.doesNotMatch(findings[0].message, /must/i);
});

test('an enum emitted in an AsyncAPI message is never request-only', () => {
  const payload = { type: 'string', enum: ['policyName'] };
  const data = {
    asyncapi: '3.0.0',
    components: {
      messages: {
        PolicyEvent: { payload },
      },
    },
  };
  const findings = s09ClosedEnum(
    payload,
    {},
    {
      path: ['components', 'messages', 'PolicyEvent', 'payload'],
      document: { data },
      documentInventory: { resolved: data },
    },
  );

  assert.equal(findings?.length, 1);
});

test('external selector schemas preserve request-only and emitted distinctions', async () => {
  const findings = (await lintFile(
    spectral,
    join(HERE, 'selector-enum-fixtures', 'external.openapi.yaml'),
  )).filter((finding) => ENUM_RULES.has(finding.code));

  assert.equal(findings.length, 1, JSON.stringify(findings));
  assert.equal(findings[0].code, 'govstack-9.9');
  assert.deepEqual(findings[0].path.slice(0, 2), ['$defs', 'SharedSort']);
});

test('open vocabulary values receive casing advice, including a direct external body reference', async () => {
  const Open = { type: 'string', 'x-extensible-enum': ['ACTIVE', 'notActive'] };
  const doc = baseDocument({ Open }, {
    responses: { 200: response({ $ref: './external.schema.json#/$defs/ExternalState' }) },
  });
  const findings = (await lintString(await makeSpectral(RULESET_PATH), JSON.stringify(doc),
    join(HERE, 'selector-enum-fixtures', 'direct.openapi.yaml'))).filter(f => ENUM_RULES.has(f.code));
  assert.deepEqual(findings.map(f => f.code).sort(), ['govstack-9.7', 'govstack-9.7', 'govstack-9.9']);
  assert.ok(findings.some(f => f.path.join('/') === 'components/schemas/Open/x-extensible-enum/1'));
  assert.equal(findings.filter(f => f.path.includes('ExternalState')).length, 2, JSON.stringify(findings));
});

test('an extension cannot open an enum and must itself be an array', () => {
  for (const schema of [
    { enum: ['KNOWN', 'UNKNOWN'], 'x-extensible-enum': ['KNOWN'] },
    { 'x-extensible-enum': true },
    { 'x-extensible-enum': null },
  ]) {
    assert.deepEqual(s09ClosedEnum(schema)?.map(({ path }) => path), [['x-extensible-enum']]);
  }
  assert.equal(s09ClosedEnum({ type: 'string', 'x-extensible-enum': ['KNOWN'] }), undefined);
});

test('guards on open fields are not vocabularies but new conditional fields are', async () => {
  const schema = {
    contains: { enum: ['hasMarker'] },
    properties: { action: { type: 'string', 'x-extensible-enum': ['RETRIEVE'] } },
    allOf: [{
      if: { properties: { action: { enum: ['RETRIEVE'] } } },
      then: { properties: { action: { enum: ['RETRIEVE'] }, state: { enum: ['badState'] } } },
      else: { properties: { category: { enum: ['badCategory'] } } },
    }],
  };
  const findings = await lintEnums(baseDocument({ Operation: schema }, { responses: { 200: response() } }));
  for (const code of ENUM_RULES) {
    assert.deepEqual(findings.filter((f) => f.code === code).map((f) => f.path.at(7)).sort(), ['category', 'state']);
  }
});

test('path-only identifiers keep their spelling but reuse in data restores both checks', async () => {
  const ref = { $ref: '#/components/schemas/Identifier' };
  const operation = {
    parameters: [{ name: 'id', in: 'path', required: true, schema: ref }],
    responses: { 200: response() },
  };
  const doc = baseDocument({ Identifier: { type: 'string', enum: ['records'] } }, operation);
  doc.paths = { '/v1/policies/{id}': { get: operation } };
  assert.deepEqual(await lintEnums(doc), []);
  operation.responses[200] = response({ properties: { state: ref } });
  assert.deepEqual(new Set((await lintEnums(doc)).map((f) => f.code)), ENUM_RULES);
  operation.responses[200] = response();
  operation.requestBody = response({ properties: { state: ref } });
  assert.deepEqual(new Set((await lintEnums(doc)).map((f) => f.code)), ENUM_RULES);
});

test('inline response and message schemas also reject malformed open vocabularies', async () => {
  const schema = { type: 'string', enum: ['ACTIVE'], 'x-extensible-enum': true };
  const http = baseDocument({}, { responses: { 200: response(schema) } });
  const events = {
    asyncapi: '3.0.0', info: http.info, channels: {},
    components: { messages: { Updated: { payload: schema } } },
  };
  for (const doc of [http, events]) {
    assert.deepEqual((await lintEnums(doc)).map((f) => f.code), ['govstack-9.9']);
  }
});

test('a guard cannot suppress an enum reused by a real property', () => {
  const shared = { enum: ['retrieve'] };
  const schema = {
    properties: { action: { type: 'string', 'x-extensible-enum': ['retrieve'] } },
    then: { properties: { action: shared, state: shared } },
    if: { required: ['action'] },
  };
  assert.deepEqual(s09ClosedEnum(schema)?.map((f) => f.path), [['then', 'properties', 'state', 'enum']]);
});
