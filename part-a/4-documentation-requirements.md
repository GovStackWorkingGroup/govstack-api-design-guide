---
description: "Documentation requirements for schema, enum and operation descriptions, examples, and operation metadata extensions across OpenAPI and AsyncAPI surfaces."
---

# 4. Documentation requirements

{% hint style="info" %}
**Intent.** The spec is read by implementers, not only by tools. Operations, schemas and enums need human-readable prose, and bodies need representative examples.

**Applies to:** Universal (OpenAPI and AsyncAPI surfaces).
{% endhint %}

## 4.1 Useful descriptions and examples <a href="#41-useful-schema-descriptions" id="41-useful-schema-descriptions"></a>

<!-- rule-class: M -->

A schema **MUST** have a `description` when its name and structure do not make its semantics clear. Every `enum` whose values are not self-explanatory **MUST** document what its values mean. An example alone is not enough. Every operation `description` **MUST** describe what that operation actually does.

Other schemas **SHOULD** have concise descriptions. Request and response bodies **SHOULD** have representative examples, especially when conditional fields or multi-step behaviour are involved.

Filler text added only to satisfy a universal presence check is not useful documentation. Copy-pasted descriptions that document a different endpoint than the one they sit on are a recurring problem in existing BB specifications.

<!-- verification:start -->
**Verification:** Partial linter check. Remaining clauses need separate verification.

The linter warns about every schema without a description, in component schemas, request and response bodies and message payloads, except wrappers made only of combinators. It also warns about request and response bodies and AsyncAPI messages without an example, and about enums without a description. The optional strict profile warns when two operations share an identical description. A reviewer judges which schemas really need a description, whether the text is useful and matches what each operation does, and whether each enum value is explained or self-explanatory.
<!-- verification:end -->

## 4.7 Operation metadata extensions <a href="#47-operation-metadata-extensions" id="47-operation-metadata-extensions"></a>

<!-- rule-class: M+R -->

When present on an OpenAPI operation or an AsyncAPI operation or message, `x-govstack-use-case` **MUST** be a string or a non-empty array of strings, each a GovStack use-case or requirement identifier (for example `UC-C-PIC-A-001`, or a `govstack-...#req-<number>` identifier as used in [repository conventions](../part-e/20-conformance-and-validation.md#functional-requirement-traceability)), and `x-govstack-pii` **MUST** be a boolean whose value `true` states that the operation's request or response carries personal data as defined in [§8.6](../part-b/8-headers.md#86-no-personal-data-in-addressable-locations). An operation marked `x-govstack-pii: true` **MUST NOT** declare an API key security scheme ([§13.6](../part-d/13-authentication-and-authorisation.md#136-api-keys-only-for-operational-endpoints)).

An operation **MAY** declare either extension. For new surfaces, these names replace the ad hoc extensions seen in existing BB specifications (`x-specification-usecase`, `x-specification-scenario`, `x-specification-pii-or-sensitive`). The linter uses `x-govstack-pii` to sharpen its [§13.6](../part-d/13-authentication-and-authorisation.md#136-api-keys-only-for-operational-endpoints) check. Advice on naming `x-govstack-` extensions is in [§9 good practice](../part-c/9-json-conventions-and-naming.md#govstack-extension-prefix).

**Example (informative).**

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
**Verification:** Automated specification check. Semantic review is also required.

The linter flags an `x-govstack-use-case` that is not a non-empty string or array of non-empty strings, an `x-govstack-pii` that is not a boolean, and an operation under `paths` marked personal data that uses an API key. A reviewer checks the identifiers, the pii marker, inline channel messages, and that webhooks and AsyncAPI operations marked personal data use no API key.
<!-- verification:end -->

## Good practice <a href="#good-practice" id="good-practice"></a>

The points below are advice, not rules. They carry no conformance weight. Where the linter has a check for one of them, it reports at most a warning.

### Leave no placeholder text <a href="#leave-no-placeholder-text" id="leave-no-placeholder-text"></a>

Remove placeholder text before publishing a specification. Typical examples are `TBD`, `Lorem ipsum`, the list `a, b, c`, content copied from another BB with that BB's name still in it, and test plans with literal placeholder steps. Placeholders tell an implementer that the contract is unfinished and leave them guessing. The linter warns about `TBD`, `Lorem ipsum` and `a, b, c`. A reviewer looks for copied content and placeholder test steps.
