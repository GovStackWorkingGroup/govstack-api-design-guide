---
description: "Choose the right contract files, design one interaction, and prepare a Building Block API specification for review."
---

# How to use this guide

If your Building Block (BB) already publishes an API, use the [transition rules](1-introduction.md#110-applicability-and-transition) to decide what to adopt now and what to reserve for the next major version.

## Find your path <a href="#find-your-path" id="find-your-path"></a>

Choose each interface your BB exposes. Use [Rules at a glance](all-rules.md) to find candidates, then check the conditions in each rule.

- **HTTP reads and searches.** Start with [OpenAPI](part-a/2-openapi-document-standards.md) and the rules marked **read**. A [POST for search or lookup](part-b/6-http-methods.md#66-post-search-for-complex-queries) can still be a read.
- **HTTP writes.** Use **write**, which includes the read rules. Check [safe retries](part-d/14-idempotency.md) and [asynchronous operations](part-d/15-asynchronous-operations.md) where applicable.
- **HTTP event delivery.** Use **events** for [webhooks](part-d/16-cloudevents-and-webhooks.md). Also check the [OpenAPI](part-a/2-openapi-document-standards.md) and [HTTP response](part-b/7-http-status-codes.md) rules for each delivery. Use **write** for operations that manage subscriptions. If you sign deliveries, follow the [signing rules](profile-events/16-signed-event-delivery.md).
- **Brokered events or event streams.** Use **events**, including [CloudEvents](part-d/16-cloudevents-and-webhooks.md), and the [draft profile](profile-events/README.md) for AsyncAPI documents and channels.
- **Interfaces governed by a recognised standard.** Check the [scope](1-introduction.md#12-scope). If you use [`type: standard`](part-e/20-conformance-and-validation.md#api-surface-inventory), run the [validator](guides/validating-your-spec.md) with `--mode advisory`. This inventory form cannot yet pass conformance.

## What a BB publishes <a href="#what-a-bb-publishes" id="what-a-bb-publishes"></a>

Keep one authoritative file for each API surface. If your BB uses the [framework layout](part-e/20-conformance-and-validation.md#repository-conventions), keep the Service API in `resources/api.yml` and link requirements to operations in the functionality files. Run [validation](guides/validating-your-spec.md) with `--layout framework`.

For the default guide layout, use these files.

- Use [`api/openapi.yaml`](part-e/20-conformance-and-validation.md#one-canonical-openapi-entrypoint) for HTTP, including webhooks, and [`api/asyncapi.yaml`](profile-events/3-asyncapi-document-standards.md#32-one-canonical-asyncapi-entrypoint) for brokered events or streams.
- For custom paths or several independently versioned surfaces, list every surface in [`api/index.yaml`](part-e/20-conformance-and-validation.md#api-surface-inventory).
- In each canonical file and example contract, [declare the guide and ruleset versions](part-e/20-conformance-and-validation.md#declared-guide-conformance-version) in `info.x-govstack-api-guide`.
- If you declare any API, link requirements to their evidence in [`api/coverage.yaml`](part-e/20-conformance-and-validation.md#functional-requirement-traceability).

**No service interface?** Declare `version: 1`, `noApi: true` and a reason in `api/index.yaml`. Omit `api/coverage.yaml` and go straight to [validation](guides/validating-your-spec.md).

## Work through one interaction <a href="#work-through-one-interaction" id="work-through-one-interaction"></a>

**Example (informative).** This example uses the guide layout. A client needs to retrieve one registration application. Start with a draft requirement in `spec/requirements.md`. Keep the backticks around its identifier.

```markdown
### #2 Retrieve an application (DRAFT EXTENSIBLE OBSERVABLE)

`govstack-bb-registration-fr#req-2`

The Registration Building Block MUST allow an authorised client to retrieve
an application by its identifier.
```

1. In `api/openapi.yaml`, define `GET /v1/applications/{applicationId}` with the operation ID `retrieveApplication`. Describe the identifier and the access the caller needs. [§4.7](part-a/4-documentation-requirements.md#47-operation-metadata-extensions) shows optional metadata for this operation.
2. Show the application the client receives with `200` and the [problem details](part-c/11-errors.md#111-rfc-9457-problem-details) it receives with `404` when the application is missing. For this protected operation, declare [`400` for malformed input](part-b/7-http-status-codes.md#75-400-for-malformed-requests), `401` with `WWW-Authenticate`, and `500`. Include `403` if the server can deny an authenticated caller permission. Check [all applicable responses](part-b/7-http-status-codes.md#714-all-status-codes-declared).
3. In `api/coverage.yaml`, you can link the draft requirement to `retrieveApplication` under `draftRequirements`. See the [coverage example](part-e/20-conformance-and-validation.md#functional-requirement-traceability). When the requirement becomes active, move its entry to `requirements`.
4. [Validate the files](guides/validating-your-spec.md), then [review the contract](guides/spec-editor-checklist.md). The validator checks that `retrieveApplication` exists. A reviewer checks whether it retrieves the right application and whether the client can handle each outcome from the description alone.

For examples that pass the default ruleset, open the [linter reference](linter/README.md) and choose **Reference examples**. The OpenAPI example shows how a client retrieves a registrant. The AsyncAPI example shows how a BB publishes a registration event and handles a rejected command.

## Other ways to use the guide

- **Reading a specification to implement it:** [§1.8](1-introduction.md#18-layering-what-this-guide-constrains) distinguishes the API contract from the implementation profile.
- **Assessing Building Blocks for adoption:** start with the [Introduction](1-introduction.md) and [Compatibility and lifecycle](part-d/18-compatibility-and-lifecycle.md).
- **Using an AI assistant:** [Using this guide with AI agents](guides/using-with-ai-agents.md) explains the machine-readable `rules.yaml` index and gives an instruction block for a BB repository.
