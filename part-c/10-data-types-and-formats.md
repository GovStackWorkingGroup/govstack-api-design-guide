---
description: "Canonical representations for identifiers, dates, money, phone numbers, emails, binaries, and standardised code fields shared across building blocks."
---

# 10. Data types and formats

{% hint style="info" %}
**Intent.** Building Blocks (BBs) use the same format for the same kind of data.

**Applies to:** Universal.
{% endhint %}

The BB specification defines how to represent common resource fields and operation inputs. For a separately governed payload, it can adopt a published domain schema under [§1.7](../1-introduction.md#17-precedence-of-external-standards). That schema defines field meanings and validation rules. There is no need to replace it with a generic GovStack domain model.

Nesting data in an object or declaring that a source owns it does not remove these requirements or the inherited cross-functional requirements (CFR). The UTC timestamp rule below and the UTF-8 requirement in `govstack-cfr-data#req-1` still apply. If a domain representation conflicts with a requirement, resolve the conflict at the requirement itself. An adapter has no automatic exemption.

## 10.1 Use unique string identifiers and treat them as opaque <a href="#101-opaque-server-generated-identifiers" id="101-opaque-server-generated-identifiers"></a>

<!-- rule-class: M+R -->

Resource identifiers **MUST** be strings and unique within their resource scope. An identifier in a URL **MUST** be URL-safe and meet [§8.6](../part-b/8-headers.md#86-no-personal-data-in-addressable-locations). Clients **MUST** treat identifiers as opaque references, even when they recognise the format.

Servers **SHOULD** generate opaque values for newly assigned identifiers. The default is UUID v4 (`format: uuid`).

By default, the scope is the BB. A specification **MAY** define a narrower scope, such as a tenant, collection, or source system, if the enclosing endpoint or resource reference unambiguously identifies that scope. The documented scope and identifier together identify the resource.

A BB **MAY** use ULID, KSUID, or other opaque IDs. It **MAY** reuse stable identifiers from an existing source or governing scheme without creating aliases solely to satisfy this guide.

A source key is suitable for reuse when it stays with the same resource and the source never reassigns it to another resource in that scope. No particular database key type or identifier mapping service is required.

An opaque identifier can still disclose personal data. A statutory identifier can appear in a URL only if the identifier itself is not personal data. For a national ID or passport number, use a lookup with a request body under [§6.6](../part-b/6-http-methods.md#66-post-search-for-complex-queries).

<!-- verification:start -->
**Verification:** Partial linter check and semantic review.

The linter flags properties named `id` or ending in `Id` that lack `type: string`. A reviewer checks the identifier's scope, source, stability, opacity and URL safety. Implementation tests check uniqueness within that scope and whether URLs expose personal data.
<!-- verification:end -->

## 10.2 Use RFC 3339 for dates, times and timestamps <a href="#102-rfc-3339-timestamps" id="102-rfc-3339-timestamps"></a>

<!-- rule-class: M -->

Timestamps, calendar dates and times of day **MUST** use the RFC 3339 formats below. API payloads **MUST NOT** use a non-UTC offset.

| Value | Representation | Schema |
| --- | --- | --- |
| Timestamp (a point in time) | RFC 3339 date-time in UTC, serialized with the `Z` designator, such as `2026-03-01T09:30:00Z` | `format: date-time` |
| Calendar date without time | RFC 3339 full-date, such as `2026-03-01` | `format: date` |
| Time of day without a date | RFC 3339 partial-time, such as `09:30:00` | `format: time-local` |

When the local time zone matters to the consumer, a separate field carries it alongside the UTC value. A time of day represents a reading on a clock and carries no offset.

A BB specification cannot relax the UTC requirement inherited from `govstack-cfr-data#req-2`.

<!-- verification:start -->
**Verification:** Partial linter check.

The linter checks string formats by property name. It accepts `date`, `date-time` or `time-local` for names ending in `At`. It expects `date-time` for `Timestamp` and `date` for `Date` suffixes. A reviewer checks other names and confirms that times of day use `format: time-local`. Implementation tests check valid calendar dates and UTC timestamps ending in uppercase `Z`.
<!-- verification:end -->

## 10.4 Represent money with a decimal string and currency <a href="#104-decimal-string-monetary-amounts" id="104-decimal-string-monetary-amounts"></a>

<!-- rule-class: M+R -->

Monetary amounts **MUST** use the object `{ amount: string (decimal), currency: string (ISO 4217) }`. APIs **MUST NOT** use floating-point numbers for money.

A decimal string avoids inconsistent handling of minor units for currencies with non-decimal subunits or no subunits.

<!-- verification:start -->
**Verification:** Partial linter check and semantic review.

The linter flags `number` or `integer` properties whose names end in `amount`, `price` or `balance`, regardless of case. A reviewer checks that money uses the `{ amount, currency }` object with a decimal string for the amount.
<!-- verification:end -->

## 10.5 Use standard formats for phone numbers, email addresses and codes <a href="#105-e164-phone-numbers" id="105-e164-phone-numbers"></a>

<!-- rule-class: M+R -->

Fields for the data below **MUST** use strings in the specified format. Email address fields **MUST** also declare `format: email`.

| Data | Format or standard | Schema hint |
| --- | --- | --- |
| Phone number | ITU-T E.164, such as `+254712345678` | `pattern: '^\+[1-9]\d{1,14}$'` |
| Email address | RFC 5321 `Mailbox` syntax, as defined by the JSON Schema 2020-12 `email` format | `format: email` |
| Country code | ISO 3166-1 alpha-2, such as `KE` | `pattern: '^[A-Z]{2}$'` |
| Language code | BCP 47 language tag, such as `fr` or `fr-SN` | a pattern for the common tag forms (see below) |
| Currency code | ISO 4217, such as `KES` | `pattern: '^[A-Z]{3}$'` |

Only `format: email` is a required schema hint. Keep display names in separate fields from email addresses.

The other hints show what the linter recognises. For language tags, the linter recognises `pattern: '^[a-z]{2,3}(-[A-Z][a-z]{3})?(-([A-Z]{2}|[0-9]{3}))?$'`. This pattern covers common language, script and region forms. Some valid BCP 47 tags fall outside it.

<!-- verification:start -->
**Verification:** Partial linter check and semantic review.

The linter checks for `type: string` and matches field names without regard to case except for currency. For names containing `phone` it checks the exact pattern `^\+[1-9]\d{1,14}$`. For names containing `email` it checks `format: email`. For names containing `country` it checks the exact pattern `^[A-Z]{2}$`. For names containing `language` or `locale` it accepts one common BCP 47 pattern. For names starting with `currency` or containing `Currency` it expects `^[A-Z]{3}$`. It flags other patterns and code lists that use `enum` without the expected pattern. It cannot verify assigned codes or real phone numbers. A reviewer checks other field names, email values for display names and the suitability of fuller BCP 47 patterns.
<!-- verification:end -->

## 10.7 Use multipart or a binary endpoint for large uploads <a href="#107-binary-uploads-and-base64-payloads" id="107-binary-uploads-and-base64-payloads"></a>

<!-- rule-class: M+R -->

Large binary uploads **MUST** use `multipart/form-data` or a dedicated binary endpoint. For a base64-encoded field, the specification **MUST** declare `contentEncoding: base64` and document a size limit.

JSON bodies **MAY** include small inline payloads encoded in base64, such as signatures, certificates, QR codes, and attestations.

<!-- verification:start -->
**Verification:** Partial linter check and semantic review.

The linter looks for `signature`, `certificate`, `qrCode`, `qr_code` or `attestation` in property names. It checks for a string with `contentEncoding: base64` and `maxLength`. A reviewer checks other base64 fields and confirms that large uploads use `multipart/form-data` or a dedicated binary endpoint.
<!-- verification:end -->
