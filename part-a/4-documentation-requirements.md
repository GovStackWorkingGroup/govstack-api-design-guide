---
description: "Explain operations and schemas, show representative examples and link operations to requirements."
---

# 4. Documentation requirements

{% hint style="info" %}
**Intent.** Implementers can tell what each operation does and what its data means.

**Applies to:** Universal (OpenAPI and AsyncAPI surfaces).
{% endhint %}

## 4.1 Explain operations, schemas and enum values <a href="#41-useful-schema-descriptions" id="41-useful-schema-descriptions"></a>

<!-- rule-class: M -->

A schema **MUST** have a `description` when its name and structure do not make its semantics clear. Every `enum` whose values are not self-explanatory **MUST** document what its values mean. An example alone does not explain the values. Every operation `description` **MUST** describe what that operation actually does. Filler text added only to pass a presence check does not satisfy this rule.

Other schemas **SHOULD** have concise descriptions. Request and response bodies **SHOULD** have representative examples, especially when conditional fields or multi-step behaviour are involved.

**Example (informative).** A field named `status` might describe a registration application or the job that processes it. Name the subject and explain what each status means for the caller.

<!-- verification:start -->
**Verification:** Partial linter check.

The linter warns about missing schema descriptions in components, request and response bodies, and message payloads. It skips wrappers containing only combinators, predicates under `not`, `if` or `contains`, the `then` and `else` wrappers, and branches that narrow a described property. New fields in either branch still need descriptions. It also warns about enums without descriptions and bodies or AsyncAPI messages without examples. The optional strict profile warns when operations share identical descriptions. A reviewer checks which schemas need descriptions, whether the text is useful and accurate, and whether each enum value is clear or explained.
<!-- verification:end -->

## 4.7 Use standard names for optional operation metadata <a href="#47-operation-metadata-extensions" id="47-operation-metadata-extensions"></a>

<!-- rule-class: M+R -->

On an OpenAPI operation, AsyncAPI operation or AsyncAPI message, `x-govstack-use-case`, when present, **MUST** be a string or a non-empty array of strings. Each string identifies a GovStack use case or [requirement](../part-e/20-conformance-and-validation.md#functional-requirement-traceability).

When present, `x-govstack-pii` **MUST** be a boolean. A value of `true` means the request or response carries [personal data](../part-b/8-headers.md#86-no-personal-data-in-addressable-locations). An operation marked `x-govstack-pii: true` **MUST NOT** declare an [API key security scheme](../part-d/13-authentication-and-authorisation.md#136-api-keys-only-for-operational-endpoints).

An operation **MAY** declare either extension. For new interfaces, these names replace `x-specification-usecase`, `x-specification-scenario` and `x-specification-pii-or-sensitive`. See [extension naming](../part-c/9-json-conventions-and-naming.md#govstack-extension-prefix) for other extensions.

**Example (informative).** The [registration example](../how-to-use-this-guide.md#work-through-one-interaction) links a read operation to a use case and a draft requirement. Its response contains personal data.

```yaml
paths:
  /v1/applications/{applicationId}:
    get:
      operationId: retrieveApplication
      x-govstack-use-case:
        - UC-C-PIC-A-001
        - "govstack-bb-registration-fr#req-2"
      x-govstack-pii: true
      security:
        - oauth2: [bb:registration:application:read]
```

<!-- verification:start -->
**Verification:** Automated specification check and semantic review.

The linter checks OpenAPI operations under `paths` and `webhooks`, AsyncAPI operations and `components.messages`. It expects a non-empty string or non-empty array of non-empty strings for `x-govstack-use-case` and a boolean for `x-govstack-pii`. Under `paths` it flags API keys on operations with `x-govstack-pii: true`. A reviewer verifies the identifiers and personal data markers, checks inline channel messages and reviews API key use on webhooks and AsyncAPI operations that handle personal data.
<!-- verification:end -->

## Good practice <a href="#good-practice" id="good-practice"></a>

This advice is optional. Where the linter checks it, it reports at most a warning.

### Leave no placeholder text <a href="#leave-no-placeholder-text" id="leave-no-placeholder-text"></a>

Remove placeholder text before publishing a specification. Typical examples are `TBD`, `Lorem ipsum`, the list `a, b, c`, content copied from another BB with that BB's name still in it, and test plans with literal placeholder steps. Placeholders tell an implementer that the contract is unfinished and leave them guessing. The linter warns about `TBD`, `Lorem ipsum` and `a, b, c`. A reviewer looks for copied content and placeholder test steps.

### Explain each operation in plain language <a href="#explain-each-operation-in-plain-language" id="explain-each-operation-in-plain-language"></a>

Write each operation `description` so that a reader who is not a developer can tell what the operation is for. Start with its purpose, when to use it, what the caller provides and what they get back. Add rules, related operations and technical notes where they help. The [operation description template](../guides/writing-operation-descriptions.md) gives the structure and an example. The linter does not check this structure. A reviewer reads the `summary` and the purpose and checks that they say what the operation is for.
