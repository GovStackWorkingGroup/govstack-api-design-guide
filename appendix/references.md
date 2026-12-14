---
description: "Standards and other sources referenced by the API Design Guide."
---

# Appendix. References

## Normative standards

- [RFC 2119, *Key words for use in RFCs to Indicate Requirement Levels*](https://www.rfc-editor.org/rfc/rfc2119)
- [RFC 8174, *Ambiguity of Uppercase vs Lowercase in RFC 2119 Key Words*](https://www.rfc-editor.org/rfc/rfc8174)
- [RFC 3339, *Date and Time on the Internet: Timestamps*](https://www.rfc-editor.org/rfc/rfc3339)
- [RFC 5321, *Simple Mail Transfer Protocol*, §4.1.2 Mailbox syntax](https://www.rfc-editor.org/rfc/rfc5321#section-4.1.2)
- [JSON Schema 2020-12 Validation, §7.3.2 Email Addresses](https://json-schema.org/draft/2020-12/json-schema-validation#name-email-addresses)
- [RFC 6648, *Deprecating the "X-" Prefix in Application Protocols*](https://www.rfc-editor.org/rfc/rfc6648)
- [RFC 6749, *The OAuth 2.0 Authorization Framework*](https://www.rfc-editor.org/rfc/rfc6749)
- [RFC 6750, *OAuth 2.0 Bearer Token Usage*](https://www.rfc-editor.org/rfc/rfc6750)
- [RFC 6585, *Additional HTTP Status Codes*](https://www.rfc-editor.org/rfc/rfc6585)
- [RFC 6901, *JSON Pointer*](https://www.rfc-editor.org/rfc/rfc6901)
- [RFC 6902, *JSON Patch*](https://www.rfc-editor.org/rfc/rfc6902)
- [RFC 7396, *JSON Merge Patch*](https://www.rfc-editor.org/rfc/rfc7396)
- [RFC 8594, *The Sunset HTTP Header Field*](https://www.rfc-editor.org/rfc/rfc8594)
- [RFC 8615, *Well-Known Uniform Resource Identifiers*](https://www.rfc-editor.org/rfc/rfc8615)
- [RFC 8705, *OAuth 2.0 Mutual-TLS Client Authentication and Certificate-Bound Access Tokens*](https://www.rfc-editor.org/rfc/rfc8705)
- [RFC 9110, *HTTP Semantics*](https://www.rfc-editor.org/rfc/rfc9110)
- [RFC 9325 / BCP 195, *Recommendations for Secure Use of TLS and DTLS*](https://www.rfc-editor.org/rfc/rfc9325)
- [RFC 9396, *OAuth 2.0 Rich Authorization Requests*](https://www.rfc-editor.org/rfc/rfc9396)
- [RFC 9449, *OAuth 2.0 Demonstrating Proof of Possession*](https://www.rfc-editor.org/rfc/rfc9449)
- [RFC 9457, *Problem Details for HTTP APIs*](https://www.rfc-editor.org/rfc/rfc9457)
- [RFC 9700 / BCP 240, *Best Current Practice for OAuth 2.0 Security*](https://www.rfc-editor.org/rfc/rfc9700)
- [RFC 9727, *api-catalog: A Well-Known URI and Link Relation to Help Discovery of APIs*](https://www.rfc-editor.org/rfc/rfc9727)
- [RFC 9745, *The Deprecation HTTP Response Header Field*](https://www.rfc-editor.org/rfc/rfc9745)
- [OpenAPI Specification 3.1.0](https://spec.openapis.org/oas/v3.1.0.html), [3.1.1](https://spec.openapis.org/oas/v3.1.1.html), and [3.1.2](https://spec.openapis.org/oas/v3.1.2.html)
- [AsyncAPI Specification 3.0.0](https://www.asyncapi.com/docs/reference/specification/v3.0.0)
- [OpenID Connect Core 1.0](https://openid.net/specs/openid-connect-core-1_0.html)
- [CloudEvents Specification 1.0.2, JSON format, and extensions](https://github.com/cloudevents/spec/tree/ce%40v1.0.2)
- [W3C Trace Context](https://www.w3.org/TR/trace-context/)
- [ISO 3166 country codes](https://www.iso.org/iso-3166-country-codes.html)
- [ISO 4217 currency codes](https://www.iso.org/iso-4217-currency-codes.html)
- [BCP 47 language tags](https://www.rfc-editor.org/info/bcp47)
- [ITU-T E.164, *The international public telecommunication numbering plan*](https://www.itu.int/rec/T-REC-E.164/en)
- [Semantic Versioning 2.0.0](https://semver.org/spec/v2.0.0.html)
- IANA registries for [JOSE](https://www.iana.org/assignments/jose/jose.xhtml), [COSE](https://www.iana.org/assignments/cose/cose.xhtml), and [media types](https://www.iana.org/assignments/media-types/media-types.xhtml)

## Pinned working drafts used as conventions

The following documents are Internet-Drafts, not published standards. The guide pins an exact revision so that later draft changes do not silently alter its contract:

- [`draft-ietf-httpapi-ratelimit-headers-11`, *RateLimit header fields for HTTP*](https://datatracker.ietf.org/doc/html/draft-ietf-httpapi-ratelimit-headers-11)
- [`draft-ietf-httpapi-idempotency-key-header-07`, *The Idempotency-Key HTTP Header Field*](https://datatracker.ietf.org/doc/html/draft-ietf-httpapi-idempotency-key-header-07)

## Informative influences

- [Google AIP-158, *Pagination*](https://google.aip.dev/158)
- [GraphQL Cursor Connections Specification](https://relay.dev/graphql/connections.htm)
- [OpenAPI Initiative, *Format Registry*, `time-local`](https://spec.openapis.org/registry/format/time-local.html)
- [Logius, *NLGov REST API Design Rules* 2.2.0 (the Dutch government API design rules)](https://gitdocumentatie.logius.nl/publicatie/api/adr/2.2.0/)

## Tools <a href="#tools" id="tools"></a>

Tools that this guide names, and what each is used for:

- [Spectral](https://github.com/stoplightio/spectral): an open-source linter for OpenAPI and AsyncAPI documents. The GovStack ruleset runs on it.
- [`openapi-spec-validator`](https://github.com/python-openapi/openapi-spec-validator): checks that a file is a valid OpenAPI document.
- [AsyncAPI CLI](https://github.com/asyncapi/cli) (`@asyncapi/cli`): checks that a file is a valid AsyncAPI document.
- [oasdiff](https://github.com/oasdiff/oasdiff): compares two versions of an OpenAPI document and reports breaking changes.
- [Node.js](https://nodejs.org/) and [npm](https://docs.npmjs.com/): run the linter and install its dependencies.
- [uv](https://docs.astral.sh/uv/): installs Python command-line tools, here `openapi-spec-validator`.
