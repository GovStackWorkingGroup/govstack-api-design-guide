---
description: "One RFC 9457 HTTP problem model with stable type URIs, trace correlation, and field-level validation errors."
---

# 11. Errors

{% hint style="info" %}
**Intent.** One HTTP error format ecosystem-wide. The RFC 9457 `type` URI is the machine identifier, so clients never have to reconcile a second error-code field; the optional `code` of [§11.2](#112-stable-http-problem-type-uri) only mirrors a code that already exists elsewhere.

**Applies to:** OpenAPI surface. RFC 9457 and its `status` member apply only to HTTP responses. AsyncAPI rejection and failure messages use the separate transport-neutral shape that the draft events profile defines in [§11.6](../profile-events/11-asynchronous-errors.md#116-transport-neutral-asynchronous-errors).
{% endhint %}

## 11.1 RFC 9457 problem details <a href="#111-rfc-9457-problem-details" id="111-rfc-9457-problem-details"></a>

<!-- rule-class: M -->

HTTP `4xx` and `5xx` responses, including fallback errors declared with `default` under [§7.14](../part-b/7-http-status-codes.md#714-all-status-codes-declared), **MUST** declare response content using media type `application/problem+json` and the RFC 9457 Problem Details model (RFC 9457 obsoletes RFC 7807 and retains this media type), except where HTTP prohibits response content. A `HEAD` response **MUST NOT** declare content; its applicable error statuses are still declared under [§7.14](../part-b/7-http-status-codes.md#714-all-status-codes-declared). This rule **MUST NOT** be represented as an RFC 9457 requirement on a non-HTTP message; the events profile ([§11.6](../profile-events/11-asynchronous-errors.md#116-transport-neutral-asynchronous-errors)) defines the separate asynchronous model.

<!-- verification:start -->
**Verification:** Automated specification check.

The linter checks that every 4xx, 5xx and `default` response under `paths` declares `application/problem+json` content with a schema, and that `HEAD` responses declare no content. The problem schema itself is checked separately.
<!-- verification:end -->

## 11.2 HTTP problem members and type URI <a href="#112-stable-http-problem-type-uri" id="112-stable-http-problem-type-uri"></a>

<!-- rule-class: M+R -->

Every GovStack HTTP problem **MUST** include the standard RFC 9457 fields `type`, `title`, and `status`, and the member `traceId`. `type` **MUST** be the identifier of the problem and **MUST** use `https://govstack.global/problems/{bb-code}/{problem-slug}`. `{bb-code}` is the registered code from [§9.11](9-json-conventions-and-naming.md#911-single-registered-bb-code); `{problem-slug}` **MUST** be stable kebab-case, for example `bad-request`, `invalid-field`, or `internal-error`. A GovStack HTTP Problem **MUST NOT** add a machine identifier other than `type`, except an optional string member named exactly `code` that mirrors a machine code already defined by a documented BB domain model or an adopted external standard. `code` **MUST NOT** be the only way to distinguish two problems that share the same `type`, and a specification **MUST NOT** require clients to read `code` to interpret the problem. `status` **MUST** equal the actual HTTP response status. The spec **MUST** declare that these fields carry no personal data and no system-internal details such as stack traces, hostnames, or query fragments. HTTP problems **MUST NOT** add a `timestamp`; use response metadata and trace correlation for occurrence diagnostics. `traceId` **MUST** contain the W3C trace-id defined by [§8.4](../part-b/8-headers.md#84-w3c-trace-context-correlation).

The URI **SHOULD** dereference to human-readable documentation. `detail` and `instance` **SHOULD** be present when they add diagnostic value.

A surface that already publishes a legacy `requestId` or `correlationId` member **MAY** keep it in addition to `traceId`. That member does not replace `traceId`, and a new surface does not introduce it.

HTTP status describes the outcome of the current request; domain status describes the underlying business process. A successful status lookup can return `200` with a failed payment or job state, and a callback reporting that state can be acknowledged successfully. Domain codes in those representations remain business data. Failure of the current request uses an appropriate HTTP error status and the Problem Details contract in [§11.1](#111-rfc-9457-problem-details).

<!-- verification:start -->
**Verification:** Partial linter check. Remaining clauses need separate verification. Semantic review is also required.

The linter checks that the problem schema requires `type`, `title`, `status` and `traceId`, declares no `timestamp`, and types any `code` as a string, and that literal `type` examples use the canonical problem URI form. A test against a running implementation checks that the `traceId` value equals the trace-id of the request's `traceparent`. A reviewer checks the remaining clauses.
<!-- verification:end -->

## 11.4 Field-level errors array <a href="#114-field-level-errors-array" id="114-field-level-errors-array"></a>

<!-- rule-class: M+R -->

Where an HTTP failure is attributable to specific fields in a JSON request body, those field-level validation errors **MUST** appear in an `errors` array; each entry **MUST** contain `pointer` (JSON Pointer, relative to that body) and `message`. It **MUST NOT** add a field-level `code`; the enclosing Problem `type` identifies the problem class. The `errors` array is omitted for failures not attributable to a field (for example, an idempotency-key fingerprint mismatch, described in [the CFR proposal](../appendix/proposed-for-cfr.md#key-reuse-and-fingerprint-mismatch)).

For query, path, or header parameters, a BB **MAY** use field errors when its contract defines the JSON document against which their pointers are evaluated. Otherwise it **MAY** describe the invalid parameter in the Problem `detail` without an `errors` array.

**Example (informative).** A `422` validation failure carrying the RFC 9457 fields, `traceId`, and the field-level `errors` array:

```json
{
  "type": "https://govstack.global/problems/registration/invalid-field",
  "title": "Request validation failed",
  "status": 422,
  "detail": "Two request fields failed validation.",
  "instance": "/v1/applications/3f6c0e63-9f7e-4d51-a3ce-58b2c7d0f3a1",
  "traceId": "6f1c3f0e2a9b4c8d7e6f5a4b3c2d1e0f",
  "errors": [
    {
      "pointer": "/applicant/phoneNumber",
      "message": "Phone number must be an E.164 string."
    },
    {
      "pointer": "/applicant/birthDate",
      "message": "Date must be an RFC 3339 calendar date."
    }
  ]
}
```

<!-- verification:start -->
**Verification:** Partial linter check. Remaining clauses need separate verification. Semantic review is also required.

When a problem schema declares `errors`, the linter checks that it is required, is an array, requires `pointer` and `message` in each item, and declares no item `code`. A reviewer decides which failures are attributable to request fields.
<!-- verification:end -->
