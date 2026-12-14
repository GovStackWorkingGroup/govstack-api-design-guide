---
description: "Draft profile for broker events: rules for the canonical AsyncAPI document, covering version, location, validation, metadata, and vendored shared components."
---

# 3. AsyncAPI document standards

{% hint style="info" %}
**Intent.** Event-driven BB surfaces other than HTTP push webhooks have the same level of discoverability and mechanical validity as REST surfaces. Implementers must be able to identify each canonical AsyncAPI artifact, validate it, and understand which CloudEvents messages the BB sends or receives.

**Applies to:** AsyncAPI surface. This page is part of the [draft profile for broker events and signed delivery](README.md). It applies only to a BB that publishes an AsyncAPI document and is outside the core rules.
{% endhint %}

## 3.1 Declare a qualified AsyncAPI 3 version <a href="#31-asyncapi-300-required" id="31-asyncapi-300-required"></a>

<!-- rule-class: M -->

Except for HTTP push webhooks, the BB **MUST** document each event-driven surface in AsyncAPI 3 and **MUST** explicitly declare a published AsyncAPI 3 version that the pinned GovStack ruleset qualifies. Guide and ruleset version `0.4.0-draft` qualify `asyncapi: 3.0.0` and `asyncapi: 3.1.0`. The same rules apply to both versions. AsyncAPI 2.x and earlier **MUST NOT** be used for new GovStack event-driven surfaces. A later AsyncAPI version **MUST NOT** be used until a GovStack guide and ruleset version explicitly qualifies it.

<!-- verification:start -->
**Verification:** Automated specification check.

The linter flags any `asyncapi` value other than 3.0.0 or 3.1.0, which also rejects AsyncAPI 2.x and later versions.
<!-- verification:end -->

## 3.2 Identify one canonical AsyncAPI file per surface <a href="#32-one-canonical-asyncapi-entrypoint" id="32-one-canonical-asyncapi-entrypoint"></a>

<!-- rule-class: M+R -->

Without `api/index.yaml`, the canonical AsyncAPI entrypoint **MUST** be a YAML file at `api/asyncapi.yaml`. A BB with a custom canonical path or multiple independently versioned event-driven surfaces **MUST** enumerate every surface in `api/index.yaml` as described in the [API surface inventory](../part-e/20-conformance-and-validation.md#api-surface-inventory) repository convention. Either discovery form **MUST** identify exactly one canonical artifact per surface.

The canonical entrypoint **MAY** `$ref`-compose other repository files provided every reference resolves.

<!-- verification:start -->
**Verification:** Automated repository or validator checks and semantic review.

The linter checks that the canonical AsyncAPI file sits at the default path or is listed in the surface inventory as a YAML file under `api/`, and that the file exists with an `asyncapi` version field. Unresolved `$ref` links are caught by the AsyncAPI validator.
<!-- verification:end -->

## 3.3 Keep AsyncAPI copies consistent with the canonical file <a href="#33-no-divergent-asyncapi-copies" id="33-no-divergent-asyncapi-copies"></a>

<!-- rule-class: R -->

Other locations (`spec/.gitbook/assets/`, alternative filenames, JSON copies) **MUST NOT** contain divergent AsyncAPI copies. Event snippets in markdown documentation **MUST** load by reference from a canonical file, not duplicate it.

An operation-free shared component library under `api/common/` is referenced support material, not a canonical API surface or a divergent copy.

An AsyncAPI document under `api/examples/` is an example contract if it declares channels or operations. It follows the same terms as an OpenAPI example contract under the [no divergent OpenAPI copies](../part-e/20-conformance-and-validation.md#no-divergent-openapi-copies) repository convention. Validation follows [§3.4](#34-passes-an-asyncapi-validator).

A BB **MAY** retain clearly documented historical contracts under `api/legacy/` on the same terms as historical OpenAPI contracts under the [no divergent OpenAPI copies](../part-e/20-conformance-and-validation.md#no-divergent-openapi-copies) repository convention. They are excluded from discovery of undeclared current surfaces, but an explicitly declared or referenced artifact still participates in validation.

<!-- verification:start -->
**Verification:** Automated repository or validator checks.

The linter flags AsyncAPI documents found outside the declared surfaces, ignoring `api/legacy/`, `api/common/` support libraries and example directories. It does not compare file contents. A reviewer checks that documentation snippets load from the canonical file.
<!-- verification:end -->

## 3.4 Validate the file against its declared AsyncAPI version <a href="#34-passes-an-asyncapi-validator" id="34-passes-an-asyncapi-validator"></a>

<!-- rule-class: M -->

The file **MUST** pass a parser/validator for its declared AsyncAPI 3 version (for example, `@asyncapi/parser` or the AsyncAPI CLI).

<!-- verification:start -->
**Verification:** Automated repository or validator checks.

In conformance mode the linter runs the AsyncAPI command line validator on each canonical file and example contract, and reports a missing validator as a finding.
<!-- verification:end -->

## 3.5 Include a title, version and description in AsyncAPI info <a href="#35-complete-asyncapi-info-block" id="35-complete-asyncapi-info-block"></a>

<!-- rule-class: M -->

The `info` block of each canonical AsyncAPI file **MUST** include `title`, `version` (SemVer), and a useful `description`.

It **SHOULD** include `contact`. Repository governance may supply the maintainer contact when it does not belong in the API contract.

<!-- verification:start -->
**Verification:** Automated specification check.

The linter flags a missing or empty `title`, `version` or `description` in `info`, and a `version` that is not a SemVer string. A reviewer judges whether the description is useful. A missing `contact` is not flagged. An unquoted number such as `1.0` is not a string, so only the base validators in conformance mode reject it.
<!-- verification:end -->

## 3.6 Declare servers, channels, operations and messages <a href="#36-servers-channels-operations-and-messages" id="36-servers-channels-operations-and-messages"></a>

<!-- rule-class: M+R -->

The file **MUST** declare non-empty `servers`, `channels`, `operations`, and `components.messages`. A document with only schemas and no operations is not an API contract. AsyncAPI `servers` **MUST** describe the intended broker or transport endpoint pattern using AsyncAPI 3 server fields (`host`, `protocol`, optional `pathname`, variables, security, and protocol bindings). Server definitions **MUST NOT** point to `localhost`, personal developer machines, undocumented placeholders, or fake production brokers. Reserved documentation domains **MUST** be labelled as non-production.

Reference specifications that are not tied to a live broker **SHOULD** use parameterised server hosts and variables (for example, `host: "{brokerHost}"` with `protocol: mqtt`, `protocol: amqp`, `protocol: kafka`, or `protocol: wss`). Reserved documentation domains **MAY** be used only as variable defaults or examples.

<!-- verification:start -->
**Verification:** Automated specification check and semantic review.

The linter flags an empty or missing `servers`, `channels`, `operations` or `components.messages`, and any server `host` naming `localhost`, `127.0.0.1`, `0.0.0.0` or `::1`. A reviewer checks for personal machines, undocumented placeholders, fake brokers and unlabelled documentation domains.
<!-- verification:end -->

## 3.7 Define each AsyncAPI operation and reference its channel messages <a href="#37-complete-asyncapi-operation-metadata" id="37-complete-asyncapi-operation-metadata"></a>

<!-- rule-class: M+R -->

Every AsyncAPI operation **MUST** have a stable operation identifier (the key under `operations`), an `action` (`send` or `receive`), an accurate `description`, a referenced `channel`, and at least one referenced message. In AsyncAPI 3, root-level operation `messages` **MUST** reference message entries defined on the operation's referenced channel.

A concise `summary` and at least one useful `tag` **SHOULD** be present when they improve navigation or generated documentation. Channel message entries **MAY** in turn reference reusable message definitions under `components.messages`. [§17.6](17-asyncapi-channel-rules.md#176-structured-cloudevents-json-payloads)–[§17.7](17-asyncapi-channel-rules.md#177-shared-cloudevents-envelope-schema) define which domain messages use CloudEvents and how asynchronous rejection messages reuse the common error schema.

<!-- verification:start -->
**Verification:** Automated specification check and semantic review.

The linter flags an operation without `action` set to `send` or `receive`, a `description`, a `channel` reference or at least one message reference, and message references that do not point at a message on that channel. A reviewer checks that the description is accurate.
<!-- verification:end -->

## 3.8 Define event and error envelopes and pin shared components <a href="#38-pinned-vendored-asyncapi-components" id="38-pinned-vendored-asyncapi-components"></a>

<!-- rule-class: M -->

A BB that documents GovStack domain events **MUST** use a CloudEvents-conforming envelope as specified in [§17.6](17-asyncapi-channel-rules.md#176-structured-cloudevents-json-payloads)–[§17.7](17-asyncapi-channel-rules.md#177-shared-cloudevents-envelope-schema). A BB that documents asynchronous rejections **MUST** reference `GovStackAsyncError` and **MUST** reuse `AsyncFieldError` for any field-level errors it exposes. If the BB uses shared components, it **MUST** vendor `govstack-asyncapi-common.yaml` at `api/common/govstack-asyncapi-common.yaml` and **MUST** state the pinned version explicitly.

BB specifications own their Message Objects, security schemes, headers, examples, and protocol bindings because those objects require BB- and transport-specific values.

The shared `CloudEventEnvelope` **SHOULD** be reused when its event-type constraints fit the BB contract. A BB **MAY** define a local CloudEvents-conforming envelope for another stable event-type namespace permitted by [§16.2](../part-d/16-cloudevents-and-webhooks.md#162-cloudevents-envelope-required).

<!-- verification:start -->
**Verification:** Additional evidence required.

The linter does not check this rule, because it needs the vendored common file and its pinned version. A reviewer checks the envelope, the shared error references and the vendored file. Rules 17.6 and 17.7 check CloudEvents payload shapes.
<!-- verification:end -->

## 3.9 Use compatible JSON Schema for AsyncAPI payloads <a href="#39-json-schema-payload-conventions" id="39-json-schema-payload-conventions"></a>

<!-- rule-class: M -->

AsyncAPI documents **MUST** use JSON Schema compatible with their declared AsyncAPI 3 version for payload schemas and **MUST** follow the JSON conventions in [§9](../part-c/9-json-conventions-and-naming.md) and [§10](../part-c/10-data-types-and-formats.md) for GovStack-owned payload fields.

<!-- verification:start -->
**Verification:** Partial linter check.

The linter flags message payload property names that are not camelCase, in all payloads and not only those the BB owns. The AsyncAPI validator checks that payloads are valid schemas. A reviewer checks the other data type and format conventions.
<!-- verification:end -->
