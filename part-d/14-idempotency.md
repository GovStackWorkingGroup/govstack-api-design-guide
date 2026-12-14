---
description: "Rules for the Idempotency-Key header contract that lets clients safely retry non-idempotent POST requests."
---

# 14. Idempotency

{% hint style="info" %}
**Intent.** Clients can retry a payment, registration, or message submission without creating duplicates.

**Applies to:** Universal. On the AsyncAPI surface the draft event profile applies the same idempotency concept through the message metadata rules in [§17.8](../profile-events/17-asyncapi-channel-rules.md#178-message-headers-and-idempotency-metadata).

**Layer ([§1.8](../1-introduction.md#18-layering-what-this-guide-constrains)).** [§14.1](#141-idempotency-key-on-non-idempotent-posts) covers the header, key syntax and maximum length, replay window, and duplicate handling in naturally idempotent designs. The specification identifies any profile parameter that controls the key length. Implementation profiles set configurable key-length limits, replay windows, and key storage periods. The proposed cross-functional requirements (CFR) cover server behaviour for a [malformed key](../appendix/proposed-for-cfr.md#opaque-client-generated-keys), a [replayed request](../appendix/proposed-for-cfr.md#replay-returns-original-response), and a [key reused with a different request](../appendix/proposed-for-cfr.md#key-reuse-and-fingerprint-mismatch). Replay enforcement and key storage are operational concerns outside the guide ([§1.2](../1-introduction.md#12-scope)).
{% endhint %}

## 14.1 Require Idempotency-Key for non-idempotent POST requests <a href="#141-idempotency-key-on-non-idempotent-posts" id="141-idempotency-key-on-non-idempotent-posts"></a>

<!-- rule-class: M+R -->

Except for the naturally idempotent designs below, a POST operation **MUST** require and accept `Idempotency-Key` as a declared header parameter if it creates resources, moves value, submits irreversible requests, sends messages, creates subscriptions, starts long-running jobs, or triggers other non-idempotent processing. The specification **MUST** document the accepted key syntax and maximum length.

The client generates an opaque, high-entropy key and sends it as a Structured Field String, including the quotation marks. The key **SHOULD** be a UUID.

GovStack uses the header syntax and error semantics of `draft-ietf-httpapi-idempotency-key-header-07`. This guide remains the GovStack profile if the draft changes or expires. How a server handles a [malformed key](../appendix/proposed-for-cfr.md#opaque-client-generated-keys), a [replay](../appendix/proposed-for-cfr.md#replay-returns-original-response), or a [reused key](../appendix/proposed-for-cfr.md#key-reuse-and-fingerprint-mismatch) is run-time behaviour, set out in the CFR proposals.

Other POST actions that change state **SHOULD** support the header unless their naturally idempotent contract documents how they handle duplicates. A specification that relies on natural idempotency **SHOULD** document duplicate handling for each operation.

The specification **SHOULD** state the minimum replay window or the configuration parameter that controls it, and explain what happens after expiry. Concrete retention periods belong in implementation profiles.

Within the window, a retry with the same key and the same request **SHOULD** return the original result without repeating the operation. The server **SHOULD** reject a different request that uses the same key within that window.

After the window expires, the server **MAY** treat the same key as a new request only if the specification explicitly says so.

POST operations that act as reads, such as search, **MAY** support the header.

Naturally idempotent designs **MAY** omit `Idempotency-Key` if the resource contract already guarantees idempotency. Two examples illustrate this exception.

- `PUT /v1/resources/{clientProvidedId}` can create a resource only where a client-supplied or statutory identifier serves as its key. Under [§10.1](../part-c/10-data-types-and-formats.md#101-opaque-server-generated-identifiers), the server assigns BB-generated identifiers by default.
- Creation with a documented unique business key returns the existing resource or a stable conflict for a duplicate submission.

<!-- verification:start -->
**Verification:** Partial linter check and semantic review.

The linter warns when a `POST` declares `201` or `202` without an `Idempotency-Key` header parameter. It does not check `required: true`. A reviewer checks which operations require the header, including value transfers, messages and subscriptions. Review also covers recommended and optional uses, natural idempotency and duplicate handling for each exempt operation. The reviewer checks key syntax, maximum length, the replay window and behaviour after expiry. Implementation tests check actual retries, key reuse and expiry against the documented contract.
<!-- verification:end -->
