---
description: "Rules for the Idempotency-Key header contract that lets clients safely retry non-idempotent POST requests."
---

# 14. Idempotency

{% hint style="info" %}
**Intent.** Safe retries. A shared idempotency contract is what lets a client retry a payment, registration, or message submission without risk of duplicates.

**Applies to:** Universal. On the AsyncAPI surface the draft event profile applies the same idempotency concept through the message metadata rules in [§17.8](../profile-events/17-asyncapi-channel-rules.md#178-message-headers-and-idempotency-metadata).

**Layer ([§1.8](../1-introduction.md#18-layering-what-this-guide-constrains)).** [§14.1](#141-idempotency-key-on-non-idempotent-posts) constrains what the specification declares: the header, the accepted key syntax and maximum length, the replay-window contract, and duplicate handling in naturally idempotent designs. What a server does with a [malformed key](../appendix/proposed-for-cfr.md#opaque-client-generated-keys), a [replayed request](../appendix/proposed-for-cfr.md#replay-returns-original-response), or a [key reused with a different request](../appendix/proposed-for-cfr.md#key-reuse-and-fingerprint-mismatch) is run-time behaviour, proposed for the CFR. Concrete replay-window values, key-store retention, and configurable key-length limits belong in implementation profiles. The specification documents the key-length contract and identifies any controlling profile parameter. Replay enforcement and key storage are operational concerns and out of scope ([§1.2](../1-introduction.md#12-scope)).
{% endhint %}

## 14.1 Idempotency-Key on non-idempotent POSTs <a href="#141-idempotency-key-on-non-idempotent-posts" id="141-idempotency-key-on-non-idempotent-posts"></a>

<!-- rule-class: M+R -->

Except for the naturally idempotent designs described below, POST endpoints that create resources, move value, submit irreversible requests, send messages, create subscriptions, start long-running jobs, or trigger other non-idempotent processing **MUST** require and accept an `Idempotency-Key` header, declared as a header parameter of the operation. The specification **MUST** document the accepted key syntax and maximum length. GovStack pins the header syntax and error semantics from `draft-ietf-httpapi-idempotency-key-header-07`, and the guide is the stable GovStack profile if that work-in-progress draft changes or expires. The key is an opaque, client-generated, high-entropy value, sent as a Structured Field String with the required quotation marks. How a server handles a [malformed key](../appendix/proposed-for-cfr.md#opaque-client-generated-keys), a [replay](../appendix/proposed-for-cfr.md#replay-returns-original-response), or a [reused key](../appendix/proposed-for-cfr.md#key-reuse-and-fingerprint-mismatch) is run-time behaviour, set out in the CFR proposals.

Other mutating POST actions **SHOULD** support the header unless their naturally idempotent contract documents duplicate handling. The specification **SHOULD** document the replay-window contract: the required minimum replay window or the configuration parameter that controls it, and what happens after expiry. Within the documented window, a retry with the same key and the same request **SHOULD** return the original result instead of repeating the operation, and a request that reuses the key with a different request **SHOULD** be rejected. The key **SHOULD** be a UUID. Concrete retention values belong in implementation profiles. A specification that relies on a naturally idempotent design **SHOULD** document its duplicate-handling behaviour per operation.

Read-like POSTs such as search **MAY** support the header. After the replay window expires, the server **MAY** process the same key as a new request only if the specification states that behaviour explicitly. Naturally idempotent designs **MAY** meet this rule without an `Idempotency-Key` header when the resource contract already guarantees idempotency, for example `PUT /v1/resources/{clientProvidedId}`, or creation with a documented unique business key that returns the existing resource or a stable conflict on duplicate submission. Because [§10.1](../part-c/10-data-types-and-formats.md#101-opaque-server-generated-identifiers) makes BB-generated identifiers server-assigned by default, `PUT`-with-client-id creation is available only where the resource is keyed by a client-supplied or statutory identifier.

<!-- verification:start -->
**Verification:** Partial linter check. Remaining clauses need separate verification. Semantic review is also required.

The linter warns when a `POST` that declares a `201` or `202` response has no `Idempotency-Key` header parameter. A reviewer checks the other triggers (value movement, messages, subscriptions), the optional tiers, natural-idempotency exemptions and the duplicate handling each naturally idempotent operation documents, and that the replay window and the behaviour after expiry are documented.
<!-- verification:end -->
