---
description: "Canonical representations for identifiers, dates, money, phone numbers, emails, binaries, and standardised code fields shared across building blocks."
---

# 10. Data types and formats

{% hint style="info" %}
**Intent.** A given concept has the same representation across BBs.

**Applies to:** Universal.
{% endhint %}

The BB specification owns the representations of its common resource fields and operation inputs. It can also adopt a published domain schema for a separately governed payload. The adopted schema identifies the field meanings and validation rules; it need not be replaced by a generic GovStack domain model. Adoption follows the standard-precedence rules in [§1.7](../1-introduction.md#17-precedence-of-external-standards). Merely placing data in a nested object or declaring it source-owned does not waive this section or inherited CFR requirements. In particular, the UTC timestamp requirement below and the UTF-8 requirement inherited from `govstack-cfr-data#req-1` remain applicable. A conflicting domain representation needs resolution at the owning requirement, not a silent adapter exemption.

## 10.1 Opaque server-generated identifiers <a href="#101-opaque-server-generated-identifiers" id="101-opaque-server-generated-identifiers"></a>

<!-- rule-class: M+R -->

Resource identifiers **MUST** be strings and unique within their resource scope. Identifiers used in URLs **MUST** be URL-safe and satisfy [§8.6](../part-b/8-headers.md#86-no-personal-data-in-addressable-locations). Clients **MUST** treat IDs as opaque references, even when their spelling is recognisable.

Newly assigned identifiers **SHOULD** be server-generated opaque values, with UUID v4 (`format: uuid`) as the default.

The default scope is the BB; a specification **MAY** declare a narrower scope, such as a tenant, collection, or source system, where the enclosing endpoint or resource reference identifies that scope unambiguously. ULID, KSUID, or other opaque IDs **MAY** be used. A BB **MAY** reuse stable identifiers assigned by an existing source or governing scheme instead of allocating aliases solely to satisfy the guide.

The documented scope and identifier together identify the resource. Reusing a source key is appropriate when the key remains stable for that resource and is not reassigned to a different resource in that scope. This does not require a particular database key type or an identifier mapping service. A statutory identifier can be used in a URL only when it does not constitute personal data; a national ID or passport number instead belongs in a body-based lookup under [§6.6](../part-b/6-http-methods.md#66-post-search-for-complex-queries). Opaque spelling is not itself evidence that an identifier is safe to disclose.

<!-- verification:start -->
**Verification:** Partial linter check. Remaining clauses need separate verification. Semantic review is also required.

The linter flags properties named `id` or ending in `Id` that do not declare `type: string`. A reviewer checks uniqueness within the scope, stability, opacity, URL safety and personal-data disclosure.
<!-- verification:end -->

## 10.2 RFC 3339 dates and timestamps <a href="#102-rfc-3339-timestamps" id="102-rfc-3339-timestamps"></a>

<!-- rule-class: M -->

Timestamps and calendar dates **MUST** use the RFC 3339 representation in this table. A non-UTC offset **MUST NOT** be used in an API payload.

| Value | Representation | Schema |
| --- | --- | --- |
| Timestamp (a point in time) | RFC 3339 date-time in UTC, serialized with the `Z` designator, such as `2026-03-01T09:30:00Z` | `format: date-time` |
| Calendar date without time | RFC 3339 full-date, such as `2026-03-01` | `format: date` |

Where a local time zone is significant to the consumer, it is carried in a separate field alongside the UTC value. UTC-only is inherited from `govstack-cfr-data#req-2` and cannot be relaxed by a BB specification.

<!-- verification:start -->
**Verification:** Partial linter check. Remaining clauses need separate verification.

The linter checks that properties ending in `At` declare a string with `format: date` or `date-time`, that properties ending in `Timestamp` declare `date-time`, and that properties ending in `Date` declare `type: string` with `format: date`. Date fields with other names are left to a reviewer. A test against a running implementation checks UTC values with the `Z` designator and valid calendar dates.
<!-- verification:end -->

## 10.4 Decimal-string monetary amounts <a href="#104-decimal-string-monetary-amounts" id="104-decimal-string-monetary-amounts"></a>

<!-- rule-class: M+R -->

Monetary amounts **MUST** use the object `{ amount: string (decimal), currency: string (ISO 4217) }`. Floats **MUST NOT** be used for money. Decimal-string is chosen over minor-units because GovStack-adopting countries may include currencies with non-decimal subunits and zero-subunit currencies, which a minor-units convention handles inconsistently.

<!-- verification:start -->
**Verification:** Partial linter check. Remaining clauses need separate verification. Semantic review is also required.

The linter flags properties whose names end in `amount`, `price` or `balance` (any case) when typed `number` or `integer`. It does not check for the `{ amount, currency }` object or a decimal string; a reviewer checks that.
<!-- verification:end -->

## 10.5 Phone, email, country, language and currency formats <a href="#105-e164-phone-numbers" id="105-e164-phone-numbers"></a>

<!-- rule-class: M+R -->

Fields carrying the data in this table **MUST** be strings in the format or standard given for it. Email address fields **MUST** also be declared as `format: email`.

| Data | Format or standard | Schema hint |
| --- | --- | --- |
| Phone number | ITU-T E.164, such as `+254712345678` | `pattern: '^\+[1-9]\d{1,14}$'` |
| Email address | RFC 5321 `Mailbox` syntax, as defined by the JSON Schema 2020-12 `email` format | `format: email` |
| Country code | ISO 3166-1 alpha-2, such as `KE` | `pattern: '^[A-Z]{2}$'` |
| Language code | BCP 47 language tag, such as `fr` or `fr-SN` | a pattern for the common tag forms (see below) |
| Currency code | ISO 4217, such as `KES` | `pattern: '^[A-Z]{3}$'` |

The schema hint column shows what the linter recognises. Apart from `format: email`, the hints are not part of the requirement. For language codes the linter recognises `pattern: '^[a-z]{2,3}(-[A-Z][a-z]{3})?(-([A-Z]{2}|[0-9]{3}))?$'`, which covers the common language, script and region forms and not every BCP 47 tag. Display names belong in separate fields, not in the email address value.

<!-- verification:start -->
**Verification:** Partial linter check. Remaining clauses need separate verification. Semantic review is also required.

The linter checks string fields by name: properties with `phone` in the name carry exactly the pattern `^\+[1-9]\d{1,14}$`, those with `email` declare `format: email`, those with `country` carry exactly `^[A-Z]{2}$`, those with `language` or `locale` declare one specific common-case BCP 47 pattern, and those named `currency`, starting with `currency` or containing `Currency` carry exactly `^[A-Z]{3}$`. Any other pattern is flagged, including a field limited by an `enum` of codes without the pattern. It does not check that a code is assigned or that a number is real. A reviewer checks fields with other names, that display names stay out of email values, and whether a fuller BCP 47 pattern is acceptable.
<!-- verification:end -->

## 10.7 Binary uploads and base64 payloads <a href="#107-binary-uploads-and-base64-payloads" id="107-binary-uploads-and-base64-payloads"></a>

<!-- rule-class: M+R -->

Large binary uploads **MUST** use `multipart/form-data` or a dedicated binary endpoint. A base64-encoded field **MUST** then be declared with `contentEncoding: base64` and a documented size limit.

Small inline payloads (signatures, certificates, QR codes, attestations) **MAY** be base64-encoded in JSON bodies.

<!-- verification:start -->
**Verification:** Partial linter check. Remaining clauses need separate verification. Semantic review is also required.

The linter checks that properties with `signature`, `certificate`, `qrCode`, `qr_code` or `attestation` in the name declare a string with `contentEncoding: base64` and a `maxLength`. A reviewer checks other base64 fields and that large binaries use `multipart/form-data` or a dedicated endpoint.
<!-- verification:end -->
