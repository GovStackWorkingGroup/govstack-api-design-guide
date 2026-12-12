---
description: "Choose the right contract files, design one interaction, and prepare a Building Block API specification for review."
---

# How to use this guide

Start with the kind of interface your Building Block (BB) specification defines, work through one interaction, then validate and check the resulting files before review.

## Find your path <a href="#find-your-path" id="find-your-path"></a>

| What are you specifying? | Start with |
| --- | --- |
| An HTTP API that reads or searches data | [OpenAPI document standards](part-a/2-openapi-document-standards.md), then the rules marked read in [Rules at a glance](all-rules.md). |
| An HTTP API that also creates, changes, or deletes data | The rules marked read or write in [Rules at a glance](all-rules.md). Check [safe retries](part-d/14-idempotency.md) and [asynchronous operations](part-d/15-asynchronous-operations.md) when those behaviours apply. |
| Events delivered to HTTP subscriber URLs | [CloudEvents and webhooks](part-d/16-cloudevents-and-webhooks.md). Document HTTP push webhooks in OpenAPI. If you sign deliveries, the signing rules are in the draft profile: see [signed event delivery](profile-events/16-signed-event-delivery.md). |
| Brokered events or event streams | The [draft profile for broker events](profile-events/README.md): [AsyncAPI document standards](profile-events/3-asyncapi-document-standards.md) and [channel rules](profile-events/17-asyncapi-channel-rules.md), with the core [CloudEvents](part-d/16-cloudevents-and-webhooks.md) rules. |
| An interface governed by another standard | [Scope and standards-defined surfaces](1-introduction.md#12-scope) and the [surface inventory](part-e/20-conformance-and-validation.md#api-surface-inventory). |

A specification can contain several kinds of interface. The [Introduction](1-introduction.md#what-this-guide-contains) explains what a specification must follow and what is advice. For an already-published API, read the [transition rules](1-introduction.md#110-applicability-and-transition) before changing a client-visible contract. Rule titles, such as "11.1 RFC 9457 problem details", are navigation aids, and only the rule body is normative.

## What a BB publishes <a href="#what-a-bb-publishes" id="what-a-bb-publishes"></a>

Keep the API contract and its supporting files in the **BB specification repository**. One canonical file is the authoritative entrypoint for each surface.

| File | Purpose |
| --- | --- |
| `api/openapi.yaml` | Default entrypoint for an HTTP API, including any HTTP push webhooks. See the [one canonical OpenAPI entrypoint](part-e/20-conformance-and-validation.md#one-canonical-openapi-entrypoint) repository convention. |
| `api/asyncapi.yaml` | Default entrypoint for brokered events or event streams. See [§3.2](profile-events/3-asyncapi-document-standards.md#32-one-canonical-asyncapi-entrypoint) in the draft profile. |
| `api/index.yaml` | Lists the canonical files when the default paths are insufficient, for example when there are several HTTP APIs. See the [API surface inventory](part-e/20-conformance-and-validation.md#api-surface-inventory) repository convention for the inventory format and the declaration for a specification with no service interface. |
| `api/coverage.yaml` | Links active functional requirements to operations, messages, external contracts, or a documented non-API verification boundary. See the [functional-requirement traceability](part-e/20-conformance-and-validation.md#functional-requirement-traceability) repository convention. |

Use the contract files that match your interfaces. Each canonical OpenAPI or AsyncAPI file also declares the exact guide and ruleset versions in `info.x-govstack-api-guide` (the [declared guide conformance version](part-e/20-conformance-and-validation.md#declared-guide-conformance-version) repository convention).

## Work through one interaction

**Example (informative): retrieving a registration application by its identifier.** The same example appears in the [functional-requirement traceability](part-e/20-conformance-and-validation.md#functional-requirement-traceability) repository convention and [§4.7](part-a/4-documentation-requirements.md#47-operation-metadata-extensions).

1. **Describe the operation.** In the canonical OpenAPI file, define the path, identifier parameter, and `retrieveApplication` operation. Explain what the caller receives and the access it needs.
2. **Make the responses clear.** Specify the successful response and applicable errors, including the missing-application case. Add useful schema descriptions and representative examples ([§4](part-a/4-documentation-requirements.md), [§7](part-b/7-http-status-codes.md), [§11](part-c/11-errors.md)).
3. **Connect it to the requirement.** In `api/coverage.yaml`, map the requirement ID to `retrieveApplication`. Use `requirements` for active requirements or the optional `draftRequirements` list for draft mappings, following the [functional-requirement traceability](part-e/20-conformance-and-validation.md#functional-requirement-traceability) repository convention.
4. **Validate and review.** Run the checks in [Validating your spec](guides/validating-your-spec.md), then use the [spec editor checklist](guides/spec-editor-checklist.md). A reviewer checks that the operation actually fulfils the requirement and gives a client enough information to handle success and failure.

Repeat this process for the other interactions. The example shows the authoring sequence, not a complete API contract or a conformance result.

## Other ways to use the guide

- **Reading a specification to implement it:** [§1.8](1-introduction.md#18-layering-what-this-guide-constrains) distinguishes the API contract, implementation profile, and deployment.
- **Assessing Building Blocks for adoption:** start with the [Introduction](1-introduction.md) and [Compatibility and lifecycle](part-d/18-compatibility-and-lifecycle.md).
- **Using an AI assistant:** [Using this guide with AI agents](guides/using-with-ai-agents.md) explains the machine-readable `rules.yaml` index and gives an instruction block for a BB repository.
