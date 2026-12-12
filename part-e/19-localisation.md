---
description: "Rules governing localisation in API specifications: the declared default language and the request and response language headers."
---

# 19. Localisation

{% hint style="info" %}
**Intent.** A single language model for a multi-country ecosystem.

**Applies to:** Universal. On the OpenAPI surface localisation uses `Accept-Language` and `Content-Language` HTTP headers. On the AsyncAPI surface it uses the `acceptLanguage` and `contentLanguage` message headers defined in [§17](../profile-events/17-asyncapi-channel-rules.md).

**Layer ([§1.8](../1-introduction.md#18-layering-what-this-guide-constrains)).** [§19.4](#194-declare-the-response-language) constrains the specification: it declares the default language and the request and response language headers. How a running implementation selects and applies a language is a product requirement proposed for the GovStack CFR. The set of languages a given BB must support is per-BB and per-deployment policy, not fixed here.
{% endhint %}

## 19.4 Declare the response language <a href="#194-declare-the-response-language" id="194-declare-the-response-language"></a>

<!-- rule-class: M+R -->

The specification **MUST** declare its default response language. Localisation requests **MUST** use the request language header appropriate to the surface. Responses or messages with localised content **MUST** include the response language header appropriate to the surface. On HTTP, `Content-Language` **MUST** identify the language actually selected, which is not necessarily the request's first preference. A cacheable HTTP response selected using `Accept-Language` **MUST** declare `Vary: Accept-Language`.

| Surface | Request language | Response language |
| --- | --- | --- |
| HTTP (OpenAPI) | `Accept-Language` | `Content-Language` |
| AsyncAPI messages | `acceptLanguage` | `contentLanguage` |

English **SHOULD** be used as the cross-border fallback when deployment policy or law does not select another default.

Localised content means human-readable text such as error `title` and `detail`, enum display labels and free-text status messages. A deployment offering one language declares that language as its default and identifies it in responses. The run-time behaviour, including which content is never translated, is set out in [the CFR proposal](../appendix/proposed-for-cfr.md#honour-the-request-language) and [its companion](../appendix/proposed-for-cfr.md#never-translate-stable-content).

<!-- verification:start -->
**Verification:** Partial linter check. Remaining clauses need separate verification. Semantic review is also required.

The linter checks that an operation declaring an operation-level `Accept-Language` header parameter lists `Content-Language` on each `2xx` response, and warns when an AsyncAPI channel has an `acceptLanguage` message but no `contentLanguage` message. Path-item-level parameters are not read. A reviewer checks that the value is the language actually selected, that cacheable responses declare `Vary: Accept-Language`, every other localised response, and that the specification states its default response language.
<!-- verification:end -->
