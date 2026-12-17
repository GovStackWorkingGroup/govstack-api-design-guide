---
description: "Rules governing localisation in API specifications: the declared default language and the request and response language headers."
---

# 19. Localisation

{% hint style="info" %}
**Intent.** Clients can request a language and identify the language of the content they receive.

**Applies to:** Universal. On the OpenAPI surface localisation uses `Accept-Language` and `Content-Language` HTTP headers. On the AsyncAPI surface it uses the `acceptLanguage` and `contentLanguage` message headers defined in [§17](../profile-events/17-asyncapi-channel-rules.md).

**Layer ([§1.8](../1-introduction.md#18-layering-what-this-guide-constrains)).** [§19.4](#194-declare-the-response-language) covers how the specification declares the default language and the request and response language headers. How a running implementation selects and applies a language is a product requirement proposed for the GovStack CFR. Each Building Block and deployment sets its own policy on supported languages.
{% endhint %}

## 19.4 Declare the response language <a href="#194-declare-the-response-language" id="194-declare-the-response-language"></a>

<!-- rule-class: M+R -->

The specification **MUST** declare the default response language. A request for localised content **MUST** use the request language header for its surface. Each response or message with localised content **MUST** include the corresponding response language header.

On HTTP, `Content-Language` **MUST** identify the language actually selected. This can differ from the client's first preference. A cacheable HTTP response selected using `Accept-Language` **MUST** declare `Vary: Accept-Language`.

For example, a service may translate only the title and detail of an HTTP problem. Declare `Content-Language` on those error responses. A successful response that returns names and addresses exactly as recorded needs no language header if no content varies by language.

| Surface | Request language | Response language |
| --- | --- | --- |
| HTTP (OpenAPI) | `Accept-Language` | `Content-Language` |
| AsyncAPI messages | `acceptLanguage` | `contentLanguage` |

For cross-border exchanges, English **SHOULD** serve as the fallback unless deployment policy or law sets another default.

Localised content is human-readable text such as error `title` and `detail`, enum display labels and free-text status messages. A deployment offering one language declares that language as its default and identifies it in responses.

For proposed runtime behaviour, including which content is never translated, see [the CFR proposal](../appendix/proposed-for-cfr.md#honour-the-request-language) and [its companion](../appendix/proposed-for-cfr.md#never-translate-stable-content).

<!-- verification:start -->
**Verification:** Partial linter check and semantic review.

When an OpenAPI operation declares or inherits `Accept-Language`, the linter looks for `Content-Language` on at least one response, including error responses. In AsyncAPI it warns if a channel has a message with `acceptLanguage` but none with `contentLanguage`. A reviewer checks the documented default and headers for all localised responses and messages. Implementation tests check that `Content-Language` identifies the selected language and that cacheable responses selected using `Accept-Language` include `Vary: Accept-Language`.
<!-- verification:end -->
