---
description: "Draft profile for broker events: rules for AsyncAPI channel addressing, payload structure, message headers, protocol bindings, and examples on brokered and event-stream surfaces."
---

# 17. AsyncAPI channel documentation rules

{% hint style="info" %}
**Intent.** Integrators use AsyncAPI to see what a BB publishes or consumes, which channels and security model it uses, and which transport behaviours they can rely on. AsyncAPI documents brokered CloudEvents channels and event streams other than HTTP push webhooks. CloudEvents still defines the event format, and broker operations remain protocol-specific.

**Applies to:** AsyncAPI surface. This page is part of the [draft profile for broker events and signed delivery](README.md) and is outside the core rules. If a BB exposes no brokered or event-stream surface (only synchronous REST, HTTP push webhooks or both), [§3](3-asyncapi-document-standards.md) and §17 do not apply.
{% endhint %}

## 17.1 Describe send and receive from the BB's perspective <a href="#171-send-and-receive-perspective" id="171-send-and-receive-perspective"></a>

<!-- rule-class: M+R -->

Each AsyncAPI document **MUST** define the BB's perspective. An operation with `action: send` means the BB publishes that message to the channel. An operation with `action: receive` means the BB consumes that message from the channel.

<!-- verification:start -->
**Verification:** Automated specification check and semantic review.

The linter checks that every operation sets `action` to `send` or `receive`. A reviewer checks that the direction matches the BB's own role as publisher or consumer.
<!-- verification:end -->

## 17.2 Map stable channel IDs to native addresses <a href="#172-stable-logical-channel-ids-and-native-addresses" id="172-stable-logical-channel-ids-and-native-addresses"></a>

<!-- rule-class: M+R -->

Each entry under AsyncAPI `channels` **MUST** use a stable logical ID and document its mapping to the protocol-native address. The Channel Object `address` **MUST** use the chosen protocol's native destination syntax, such as an MQTT topic, AMQP routing key, Kafka topic, or WebSocket/SSE path. The BB **MUST NOT** force the address into reverse-DNS form if that changes protocol semantics. A major version increment **MUST** be visible in the canonical AsyncAPI document through the surface's declared versioning mechanism. Protocol-native addresses **MUST NOT** be rewritten solely to carry a guide-specific version shape.

New GovStack channel IDs **SHOULD** use `global.govstack.{bb-code}.v{major}.{resource}.{event}`, with the registered code from [§9.11](../part-c/9-json-conventions-and-naming.md#911-single-registered-bb-code).

<!-- verification:start -->
**Verification:** Partial linter check and semantic review.

The linter warns when a logical channel ID (the key under `channels`) does not follow the GovStack dotted pattern with the BB code and major version. A reviewer checks that IDs are stable and that each maps to its native address.
<!-- verification:end -->

## 17.3 Keep personal data and secrets out of channel routing <a href="#173-no-personal-data-in-channels" id="173-no-personal-data-in-channels"></a>

<!-- rule-class: R -->

Logical channel IDs, native addresses, topic names, queue names, routing keys, and channel parameters **MUST NOT** contain personal data, secrets, access tokens, phone numbers, email addresses, national identifiers, names, dates of birth, exact addresses, or other directly identifying attributes. Use opaque IDs or claim-protected payload fields instead.

<!-- verification:start -->
**Verification:** Heuristic check (strict profile).

The linter warns when a channel address or parameter name contains words such as phone, email, national ID, name or date of birth. It cannot see queue names outside the document, and a reviewer checks what values actually flow.
<!-- verification:end -->

## 17.4 Declare channel parameters and explain their routing purpose <a href="#174-declared-channel-parameters" id="174-declared-channel-parameters"></a>

<!-- rule-class: M+R -->

Each parameter **MUST** be declared under the AsyncAPI channel `parameters` object with a non-empty `description` stating its routing semantics. The AsyncAPI 3 Parameter Object has no `schema` field. A parameter with a closed set of permitted values **MUST** declare them with `enum`.

Channel parameters **MAY** be used for non-personal routing values such as tenant, ministry, service, region, resource type, or shard. A parameter whose values are open **SHOULD** carry `examples`.

<!-- verification:start -->
**Verification:** Partial linter check and semantic review.

The linter checks that each `{parameter}` in a channel address is declared under `parameters` with a non-empty `description`. A reviewer checks that closed value sets use `enum` and open ones carry `examples`; the linter does not.
<!-- verification:end -->

## 17.5 Keep deployment details out of channel addresses <a href="#175-no-environment-names-in-addresses" id="175-no-environment-names-in-addresses"></a>

<!-- rule-class: M+R -->

Environment names (`dev`, `test`, `prod`), broker implementation names, and deployment-specific prefixes **SHOULD NOT** appear in channel addresses. They belong in `servers`, server variables, broker configuration, or deployment routing unless a protocol profile explicitly requires them.

<!-- verification:start -->
**Verification:** Partial linter check and semantic review.

The linter reports, as an information-level finding, a channel address that contains a segment such as dev, test, prod, staging or a broker name like kafka or mqtt. A reviewer checks other deployment-specific prefixes and legitimate uses.
<!-- verification:end -->

## 17.6 Use structured CloudEvents JSON for domain events <a href="#176-structured-cloudevents-json-payloads" id="176-structured-cloudevents-json-payloads"></a>

<!-- rule-class: M -->

AsyncAPI Message Objects for GovStack domain events **MUST** use `contentType: application/cloudevents+json` and structured CloudEvents JSON. The payload is the complete CloudEvent. Any GovStack-owned domain data **MUST** appear under the CloudEvents `data` field.

The base envelope leaves `data` optional and its JSON shape unconstrained. Each local Message Object specifies whether the field is required and which JSON shapes are allowed. This lets integrators validate the same event format against a schema across brokered transports.

<!-- verification:start -->
**Verification:** Partial linter check.

For messages that look like CloudEvents, the linter checks `contentType` is `application/cloudevents+json` and the payload requires and declares `specversion` (fixed to 1.0), `id`, `source` and `type`. It does not check that domain data sits under `data`; a reviewer does.
<!-- verification:end -->

## 17.7 Define messages locally and specialise the CloudEvents envelope <a href="#177-shared-cloudevents-envelope-schema" id="177-shared-cloudevents-envelope-schema"></a>

<!-- rule-class: M -->

Each BB **MUST** define its Message Objects locally. A domain-event message payload **MUST** use a CloudEvents-conforming envelope with a local schema that specialises the event `type` and, when present, `data`. A rejection message **MUST** either reference the shared `GovStackAsyncError` schema directly or use it as CloudEvent `data`. Operation message references **MUST** point to the relevant message entries under the operation's referenced channel, per AsyncAPI 3.

Security schemes, headers, examples, correlation, and protocol bindings remain local because they require BB- or transport-specific values.

The payload **SHOULD** compose `#/components/schemas/CloudEventEnvelope` from the pinned, vendored `govstack-asyncapi-common.yaml` when its constraints fit the BB contract. A BB **MAY** define a local envelope for another stable event-type namespace permitted by [§16.2](../part-d/16-cloudevents-and-webhooks.md#162-cloudevents-envelope-required). The shared envelope constrains `type` to the `global.govstack` namespace. Both choices follow [§17.6](#176-structured-cloudevents-json-payloads).

Bare `GovStackAsyncError` messages use `application/json`. CloudEvents wrapping that error under `data` use `application/cloudevents+json`, as described in [§11.6](11-asynchronous-errors.md#116-transport-neutral-asynchronous-errors).

**Example (informative).** A local Message Object using the shared envelope:

```yaml
components:
  messages:
    recordCreated:
      contentType: application/cloudevents+json
      payload:
        allOf:
          - $ref: './common/govstack-asyncapi-common.yaml#/components/schemas/CloudEventEnvelope'
          - type: object
            description: Registry-specific event type and domain payload.
            required: [data]
            properties:
              type:
                description: Stable semantic event type.
                const: global.govstack.registry.record.created
              data:
                $ref: '#/components/schemas/RecordCreatedData'
```

<!-- verification:start -->
**Verification:** Partial linter check.

The linter checks that a payload recognisable as an asynchronous error, or one that references the shared envelope, points at the vendored common schema file. A reviewer checks local message definitions, locally renamed error schemas and whether a message is a rejection.
<!-- verification:end -->

## 17.8 Specify message headers, tracing and idempotency keys <a href="#178-message-headers-and-idempotency-metadata" id="178-message-headers-and-idempotency-metadata"></a>

<!-- rule-class: M+R -->

GovStack-owned transport/application message headers **MUST NOT** use the `X-` prefix. Structured CloudEvents messages that participate in a distributed trace **MUST** carry the standard CloudEvents distributed-tracing extension attribute `traceparent`. If optional signing is adopted, signature metadata **MUST** follow [§16.6](16-signed-event-delivery.md#166-signature-metadata-when-used). Command-like messages that create resources, move value, or trigger non-idempotent processing **MUST** carry an idempotency key. For these commands, structured CloudEvents **MUST** use `idempotencykey`.

GovStack-owned transport/application message headers **SHOULD** use camelCase. Structured CloudEvents messages that participate in a distributed trace **MAY** also carry `tracestate`. Workflow metadata **MAY** use the extension attributes `correlationid` and `causationid`. CloudEvents extension names are lowercase. Transport headers **MAY** mirror these values where broker tooling requires it, but the CloudEvent remains normative. Non-CloudEvents commands **SHOULD** use `idempotencyKey`.

<!-- verification:start -->
**Verification:** Partial linter check and semantic review.

The linter warns when a header name under a component message's `headers` is not camelCase, which also catches hyphenated `X-` names. A reviewer checks the `traceparent` and idempotency key attributes, signature metadata and which messages are commands.
<!-- verification:end -->

## 17.9 Use language headers and leave stable fields untranslated <a href="#179-message-localisation-headers" id="179-message-localisation-headers"></a>

<!-- rule-class: M+R -->

Message headers used for localisation **MUST** be `acceptLanguage` on inbound command/request messages and `contentLanguage` on outbound localised messages. Stable fields such as identifiers, enum values, timestamps, currency codes, and error codes **MUST NOT** be translated.

<!-- verification:start -->
**Verification:** Partial linter check and semantic review.

The linter warns when a component message header is a near miss for the localisation names, such as `Accept-Language`, `locale` or `lang`. It does not check direction or that stable fields are left untranslated; a reviewer checks both.
<!-- verification:end -->

## 17.10 Apply security schemes to every AsyncAPI operation <a href="#1710-security-schemes-cover-every-operation" id="1710-security-schemes-cover-every-operation"></a>

<!-- rule-class: M+R -->

AsyncAPI security schemes **MUST** be declared under `components.securitySchemes` and applied on `servers`, `operations`, or both so every operation is covered. Optional message signing ([§16.5](16-signed-event-delivery.md#165-optional-signed-event-delivery)) is message-level integrity and **MUST NOT** be treated as a substitute for broker, server, or operation authentication.

<!-- verification:start -->
**Verification:** Automated specification check and semantic review.

The linter checks that `components.securitySchemes` is non-empty and that every operation has its own `security` or sits only on servers that declare `security`. A reviewer checks that the schemes are appropriate and that signing is not the only protection.
<!-- verification:end -->

## 17.11 Document how consumers handle duplicate deliveries <a href="#1711-duplicate-delivery-contract" id="1711-duplicate-delivery-contract"></a>

<!-- rule-class: R -->

If the protocol or deployment can redeliver a message and consumers need to handle duplicates, the operation **SHOULD** describe how to handle them. For CloudEvents, the default duplicate identity is the pair `source` plus `id`. Protocol quality of service (QoS), acknowledgement, and redelivery fields **SHOULD** use the applicable AsyncAPI binding when available. Specifications **SHOULD NOT** claim `effectivelyOnce` as a portable transport guarantee.

Specifications **MAY** document application-level idempotency or de-duplication instead of a transport guarantee.

<!-- verification:start -->
**Verification:** Review required.

The linter does not check this rule. A reviewer checks that duplicate handling is documented where the protocol can redeliver, and that `effectivelyOnce` is not claimed as a portable guarantee.
<!-- verification:end -->

## 17.12 Document ordering only when consumers can rely on it <a href="#1712-ordering-only-when-promised" id="1712-ordering-only-when-promised"></a>

<!-- rule-class: R -->

Ordering **SHOULD** be documented only when consumers are allowed to rely on it. When ordering is promised, the applicable protocol binding or operation description **SHOULD** identify its scope and key, such as a Kafka partition key or an ordered queue. A specification with no ordering promise does not need a placeholder declaration.

<!-- verification:start -->
**Verification:** Review required.

The linter does not check this rule. A reviewer checks that ordering is described only where consumers may rely on it, and that its scope and key are identified.
<!-- verification:end -->

## 17.13 Document delivery controls available to consumers <a href="#1713-public-delivery-management-capabilities" id="1713-public-delivery-management-capabilities"></a>

<!-- rule-class: R -->

Redelivery, dead-letter handling, retention, and replay **SHOULD** be documented when they are part of the public contract available to a consumer. The specification **SHOULD** use the applicable protocol binding, channel configuration, or a linked protocol profile where one exists.

Capabilities that are deployment-internal or unavailable to consumers **MAY** be omitted.

<!-- verification:start -->
**Verification:** Review required.

The linter does not check this rule. A reviewer checks that redelivery, dead-letter handling, retention and replay are documented when consumers can use them.
<!-- verification:end -->

## 17.14 Keep broker-specific settings in protocol or implementation profiles <a href="#1714-implementation-values-in-protocol-profiles" id="1714-implementation-values-in-protocol-profiles"></a>

<!-- rule-class: R -->

Concrete retry counts, backoff intervals, retention periods, replay windows, and dead-letter store settings **SHOULD** live in protocol or implementation profiles unless a value is a stable promise to every conforming consumer. The core cross-BB specification **SHOULD NOT** imply that a broker-specific setting is portable across protocols.

<!-- verification:start -->
**Verification:** Review required.

The linter does not check this rule. A reviewer decides which retry, retention and replay values are stable promises and which belong in a protocol or implementation profile.
<!-- verification:end -->

## 17.15 Prefer standard AsyncAPI bindings for delivery guarantees <a href="#1715-no-universal-delivery-extensions" id="1715-no-universal-delivery-extensions"></a>

<!-- rule-class: R -->

`govstack-asyncapi-common.yaml` does not define universal delivery, ordering, redelivery, dead-letter, retention, or replay extensions. A specification **SHOULD** use standard AsyncAPI bindings first and **SHOULD** state any remaining consumer-visible promise in `description` or a linked protocol profile. The presence of a custom extension alone **SHOULD NOT** be treated as an interoperable delivery contract.

<!-- verification:start -->
**Verification:** Review required.

The linter does not check this rule. A reviewer checks that standard bindings come first and that custom extensions are not presented as an interoperable delivery contract.
<!-- verification:end -->

## 17.16 Define rejection messages and link them to the original command <a href="#1716-async-rejection-error-messages" id="1716-async-rejection-error-messages"></a>

<!-- rule-class: M+R -->

Command-like messages that can be rejected asynchronously **MUST** define a rejection or failure message using `GovStackAsyncError` from [§11.6](11-asynchronous-errors.md#116-transport-neutral-asynchronous-errors), not an artificial RFC 9457 HTTP `status`. The error message **MUST** be correlated to the original message using [§17.8](#178-message-headers-and-idempotency-metadata) or an equivalent protocol binding.

<!-- verification:start -->
**Verification:** Partial linter check and semantic review.

The linter warns when the document has operations but no component message that uses the asynchronous error schema, or when none of those error messages carries a correlation identifier. A reviewer checks which commands can be rejected and that the correlation points at the original message.
<!-- verification:end -->

## 17.17 Declare reply destinations and request-reply correlation <a href="#1717-declared-request-reply-correlation" id="1717-declared-request-reply-correlation"></a>

<!-- rule-class: M+R -->

When request-reply over messaging is used, the AsyncAPI operation **MUST** declare the reply channel or reply address pattern and the correlation mechanism. The BB **MUST NOT** describe fire-and-forget event publication as request-reply.

Request-reply over messaging **MAY** be used where the protocol and use case support it.

<!-- verification:start -->
**Verification:** Partial linter check and semantic review.

For an operation that declares `reply`, the linter checks it names a reply channel or address and a correlation mechanism (a message `correlationId` or a reply address `location`). A reviewer checks that event publication is not dressed up as request-reply.
<!-- verification:end -->

## 17.18 Link completion signals to the initiating message <a href="#1718-correlated-completion-signals" id="1718-correlated-completion-signals"></a>

<!-- rule-class: M+R -->

Long-running asynchronous work triggered by a message **SHOULD** expose completion through either an operation-status message based on the [§15](../part-d/15-asynchronous-operations.md) Operation resource or an operation-completed domain event. The specification **SHOULD** document how clients correlate the completion signal to the initiating message.

<!-- verification:start -->
**Verification:** Semantic review required.

The linter does not check this rule. A reviewer identifies long-running work triggered by a message and checks that a completion signal exists and that clients can correlate it to the initiating message.
<!-- verification:end -->

## 17.19 Include protocol bindings when interoperability depends on them <a href="#1719-protocol-bindings-where-relevant" id="1719-protocol-bindings-where-relevant"></a>

<!-- rule-class: M+R -->

Protocol bindings **MUST** be present where protocol-specific fields affect interoperability.

The following recommendations cover the minimum details for each protocol.

- Kafka-like bindings **SHOULD** declare topic and key semantics.
- MQTT bindings **SHOULD** declare QoS and retained-message policy.
- AMQP bindings **SHOULD** declare exchange, queue, and routing-key semantics.
- WebSocket and SSE bindings **SHOULD** declare connection and message framing.

Detailed broker operations remain out of scope ([§1.2](../1-introduction.md#12-scope)).

<!-- verification:start -->
**Verification:** Partial linter check and semantic review.

The linter warns when a server declares a protocol that uses bindings (for example Kafka, MQTT, AMQP or WebSocket) and a channel has no binding for it. It does not check the fields inside the binding; a reviewer checks topic, key, QoS and similar semantics.
<!-- verification:end -->

## 17.20 Provide representative message examples <a href="#1720-representative-message-examples" id="1720-representative-message-examples"></a>

<!-- rule-class: M+R -->

AsyncAPI documents **SHOULD** define representative message examples, including headers plus payload where the interaction is not obvious from the schema. Examples for command, event, error, and operation-completion families are especially useful, but filler examples are not required.

<!-- verification:start -->
**Verification:** Partial linter check and semantic review.

The linter warns when a message under `components.messages` has no `examples`. A reviewer checks that examples show headers and payload where needed and cover the command, event, error and completion families.
<!-- verification:end -->
