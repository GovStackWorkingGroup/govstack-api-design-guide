---
description: "One RFC 9457 HTTP problem model with stable type URIs, trace correlation, and field-level validation errors."
---

# 11. Errors

{% hint style="info" %}
**Intent.** Clients identify each HTTP problem by its RFC 9457 `type` URI. The optional `code` in [§11.2](#112-stable-http-problem-type-uri) only repeats a code that already exists elsewhere.

**Applies to:** OpenAPI surface. RFC 9457 and its `status` member apply only to HTTP responses. AsyncAPI rejection and failure messages use the separate transport-neutral shape that the draft events profile defines in [§11.6](../profile-events/11-asynchronous-errors.md#116-transport-neutral-asynchronous-errors).
{% endhint %}

## 11.1 Declare RFC 9457 details for HTTP errors <a href="#111-rfc-9457-problem-details" id="111-rfc-9457-problem-details"></a>

<!-- rule-class: M -->

Unless HTTP prohibits response content, `4xx` and `5xx` responses **MUST** declare `application/problem+json` content using the RFC 9457 Problem Details model. This includes fallback errors declared with `default` under [§7.14](../part-b/7-http-status-codes.md#714-all-status-codes-declared). RFC 9457 replaces RFC 7807 and keeps the same media type.

A `HEAD` response **MUST NOT** declare content. The specification still declares the applicable error statuses under [§7.14](../part-b/7-http-status-codes.md#714-all-status-codes-declared).

Specifications **MUST NOT** present this rule as an RFC 9457 requirement for non-HTTP messages. The events profile defines the asynchronous model in [§11.6](../profile-events/11-asynchronous-errors.md#116-transport-neutral-asynchronous-errors).

<!-- verification:start -->
**Verification:** Automated specification check.

Under `paths`, the linter checks `4xx`, `5xx` and `default` responses for `application/problem+json` with a schema. For `HEAD` it checks that responses omit content. Section 11.2 covers the Problem schema.
<!-- verification:end -->

## 11.2 Identify HTTP problems by a stable type URI <a href="#112-stable-http-problem-type-uri" id="112-stable-http-problem-type-uri"></a>

<!-- rule-class: M+R -->

Every GovStack HTTP problem **MUST** include the RFC 9457 fields `type`, `title`, and `status`, plus `traceId`.

**Problem type.** The `type` URI **MUST** identify the problem and **MUST** follow `https://govstack.global/problems/{bb-code}/{problem-slug}`. Use the registered `{bb-code}` from [§9.11](9-json-conventions-and-naming.md#911-single-registered-bb-code). The `{problem-slug}` **MUST** be stable and use kebab-case, for example `bad-request`, `invalid-field`, or `internal-error`.

**Existing codes.** An HTTP problem **MUST NOT** include another machine-readable identifier for the problem type except an optional string named exactly `code`. The only permitted use of `code` is to repeat a machine code from a documented BB domain model or an adopted external standard.

The `code` member **MUST NOT** be the only way to distinguish two problems with the same `type`. The specification **MUST NOT** require clients to read `code` to interpret a problem.

**Status and tracing.** The `status` value **MUST** match the actual HTTP response status. The `traceId` member **MUST** contain the W3C trace-id defined by [§8.4](../part-b/8-headers.md#84-w3c-trace-context-correlation). HTTP problems **MUST NOT** include a `timestamp`. Use response metadata and trace correlation to determine when a problem occurred.

**Privacy.** The specification **MUST** state that these fields contain no personal data or internal system details such as stack traces, hostnames, or query fragments.

Opening the `type` URI **SHOULD** display human-readable documentation. The problem **SHOULD** include `detail` and `instance` when they help diagnose the failure.

An API surface that already publishes `requestId` or `correlationId` **MAY** keep that member alongside `traceId`. It cannot replace `traceId`. New API surfaces do not introduce these legacy members.

HTTP status describes the outcome of the current request. Domain status describes the state of the underlying business process.

**Example (informative).** A payment can fail even when a request to check its status succeeds. The lookup can return `200` with a failed payment or job state. A callback that reports the failure can also receive a successful acknowledgement. Domain codes describe the business process and remain part of the business data.

If the current request itself fails, the response uses an appropriate HTTP error status and the Problem Details model in [§11.1](#111-rfc-9457-problem-details).

<!-- verification:start -->
**Verification:** Partial linter check and semantic review.

The linter checks that the Problem schema requires `type`, `title`, `status` and `traceId`. It flags `timestamp`, a non-string `code` and literal `type` examples outside the canonical URI form. A reviewer checks the meaning of `code`, URI documentation and disclosure of sensitive details. Implementation tests compare `status` with the HTTP status and `traceId` with the originating request's effective `traceparent` trace-id. Replaying a stored Problem preserves its original `traceId`.
<!-- verification:end -->

## 11.4 Report JSON body validation errors by field <a href="#114-field-level-errors-array" id="114-field-level-errors-array"></a>

<!-- rule-class: M+R -->

If an HTTP request fails because of specific fields in its JSON body, the problem **MUST** report those field errors in an `errors` array. Each entry **MUST** include `pointer` (a JSON Pointer relative to the request body) and `message`. An entry **MUST NOT** include a field-level `code`. The enclosing problem's `type` identifies the problem class.

Use `errors` for both structural errors (`400`) and domain violations (`422`) when you can identify the offending body fields. For malformed JSON that cannot be parsed, report the problem without field pointers.

For failures unrelated to a field, the response omits `errors`. One example is an idempotency-key fingerprint mismatch, described in [the CFR proposal](../appendix/proposed-for-cfr.md#key-reuse-and-fingerprint-mismatch).

For query, path, or header parameters, a BB **MAY** report field errors if its contract defines the JSON document the pointers refer to. Otherwise, it **MAY** describe the invalid parameter in `detail` and omit `errors`.

**Example (informative).** The client sent a number for the phone number and an array for the date of birth. Both fields expect strings. This [`400` response](../part-b/7-http-status-codes.md#75-400-for-malformed-requests) shows the client where to correct each value.

```json
{
  "type": "https://govstack.global/problems/registration/invalid-field",
  "title": "Request validation failed",
  "status": 400,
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
**Verification:** Partial linter check and semantic review.

If a Problem schema declares `errors`, the linter checks that it requires the array. It checks each item for required `pointer` and `message` fields and flags any `code` field. A reviewer identifies failures that concern specific JSON body fields and checks any mapping from other parameters to pointers.
<!-- verification:end -->
