---
description: "Draft profile for signed delivery: optional message-level signing of events, its metadata, signed material, and the experimental signing profile."
---

# 16. Signed event delivery

{% hint style="info" %}
**Intent.** A BB whose threat model needs message-level authenticity or integrity can sign event deliveries in a documented, pinned way, without making signing part of the baseline event contract.

**Applies to:** Event-driven. This page is part of the [draft profile for broker events and signed delivery](README.md) and is outside the core rules. It applies only when a BB opts into event signing. The CloudEvents envelope and webhook rules are in [§16](../part-d/16-cloudevents-and-webhooks.md).
{% endhint %}

## 16.5 Optional signed event delivery <a href="#165-optional-signed-event-delivery" id="165-optional-signed-event-delivery"></a>

<!-- rule-class: R -->

Event delivery **MAY** use message-level signing when the BB's threat model requires authenticity or integrity beyond authenticated transport. Signing is not part of the baseline GovStack event contract. Requirements for an explicitly adopted profile are in [§16.6](#166-signature-metadata-when-used)–[§16.8](#168-separate-experimental-signing-profile).

<!-- verification:start -->
**Verification:** Review or evidence assessment required.

The linter does not check this rule. A reviewer checks, against the threat model, whether the BB chose to adopt signing and documented the profile.
<!-- verification:end -->

## 16.6 Signature metadata when used <a href="#166-signature-metadata-when-used" id="166-signature-metadata-when-used"></a>

<!-- rule-class: R -->

When the optional profile uses GovStack-owned metadata, an OpenAPI webhook signature **MUST** travel in `GovStack-Signature` and an AsyncAPI transport/application metadata field **MUST** be named `govstackSignature`. When a protocol binding defines a standard signature field, its mapping **MUST** be documented. A surface that does not adopt signing **MUST NOT** require signature metadata.

When a protocol binding defines a standard signature field, that field **SHOULD** be used.

<!-- verification:start -->
**Verification:** Additional context required for verification.

The linter does not check this rule. A reviewer checks the signature metadata names (`GovStack-Signature`, `govstackSignature`) only for surfaces that adopt signing.
<!-- verification:end -->

## 16.7 Replay-detectable signed material <a href="#167-replay-detectable-signed-material" id="167-replay-detectable-signed-material"></a>

<!-- rule-class: R -->

When signing is adopted, the signed material **MUST** include the event body, the event `id`, and either the CloudEvents `time` value or a signature timestamp, so receivers have the inputs needed to detect replays.

<!-- verification:start -->
**Verification:** Runtime verification required; outside the specification linter.

A test against a running implementation checks that the signed material includes the event body, the event `id` and a timestamp, where signing is adopted.
<!-- verification:end -->

## 16.8 Separate experimental signing profile <a href="#168-separate-experimental-signing-profile" id="168-separate-experimental-signing-profile"></a>

<!-- rule-class: R -->

Event signing belongs in the separate optional `experimental/govstack-openapi-signing-profile.yaml` artifact, not in either baseline common schema artifact. A BB that adopts this profile **MUST** pin the profile version and **MUST** document its key discovery, key rotation, replay policy, protocol mapping, and conformance tests. The profile remains incomplete pending a shared key-discovery and replay-policy contract and **MUST NOT** be presented as an ecosystem-wide baseline.

A BB **MAY** adopt this profile explicitly.

<!-- verification:start -->
**Verification:** Additional context required for verification.

The linter does not check this rule. A reviewer checks that an adopting BB pins the experimental signing profile version and documents key discovery, rotation, replay policy, protocol mapping and conformance tests.
<!-- verification:end -->

## 16.9 Readiness for a shared signature profile <a href="#169-readiness-for-a-shared-signature-profile" id="169-readiness-for-a-shared-signature-profile"></a>

(informative) A shared signature profile is outside the baseline. It should be considered only after key discovery, key rotation, replay-window enforcement, protocol mappings, conformance test vectors, and interoperable implementations in at least two commonly used GovStack implementation languages exist. Operational signing controls remain out of scope ([§1.2](../1-introduction.md#12-scope)).

<!-- verification:start -->
**Verification:** Informative; no conformance check.

This entry describes when a shared signature profile could be considered and adds no requirement of its own.
<!-- verification:end -->
