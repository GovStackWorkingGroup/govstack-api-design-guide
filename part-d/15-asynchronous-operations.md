---
description: "The 202 Accepted and polling contract for operations that cannot complete synchronously, and per-request callback URLs."
---

# 15. Asynchronous operations

{% hint style="info" %}
**Intent.** Clients use `Location` in a `202` response to check the state of accepted work. Each Building Block (BB) defines a local schema for that state and the eventual result. *Operation resource* means the resource clients poll. Lowercase *operation* means an OpenAPI or AsyncAPI operation.

**Applies to:** OpenAPI surface (HTTP/REST). Each BB defines its own Operation resource. The `202` response and polling rules apply to HTTP.
{% endhint %}

## 15.1 Return 202 and a polling URI for accepted work <a href="#151-202-with-operation-location" id="151-202-with-operation-location"></a>

<!-- rule-class: M+R -->

When a BB accepts work but does not complete it during the request, it **MUST** return `202 Accepted`. The response **MUST** include a `Location` header pointing to an Operation resource and **MUST NOT** claim that the work succeeded.

The specification **MUST** declare a `GET` operation at the URI in `Location`. Clients poll this URI for the state and eventual outcome of the work.

Where HTTP permits response content, the `202` response **MUST** return the current Operation representation. The specification **MUST** declare that content with a concrete, non-empty schema defined locally by the BB. A `HEAD` response **MUST NOT** declare content.

If the request was to create a job or Operation resource and the client can already address it, creation is complete. Use `201` under [§7.2](../part-b/7-http-status-codes.md#72-201-created-with-location). Use `202` for accepted work when only the Operation resource is addressable.

The conventional polling path **SHOULD** be `/v{major}/operations/{operationId}`. A non-terminal polling response **SHOULD** include `Retry-After` when the server can advise a useful minimum polling interval.

The guide does not fix the fields of the Operation representation. [Good practice](#good-practice) below has advice on its shape, lifecycle, cancellation and retention.

**Example (informative).** A `202` body or polling `GET` can show an Operation in progress.

```json
{
  "id": "op_7JpQ9m2W4xK8fR3cT6vN1",
  "status": "RUNNING",
  "createdAt": "2026-07-10T08:30:00Z",
  "updatedAt": "2026-07-10T08:30:05Z",
  "progress": 40
}
```

<!-- verification:start -->
**Verification:** Partial linter check and semantic review.

The linter checks every `202` for `Location`. It checks for a non-empty content schema except on `HEAD`, where it flags any content. An `Operation` schema or an `/operations/` path triggers a warning if `GET /v{N}/operations/{id}` is missing. Any parameter name counts. A reviewer checks that work is asynchronous, the body represents the local Operation and `Location` targets the declared polling `GET`. Review covers the polling response and `Retry-After`. An implementation test follows `Location` and polls for the outcome.
<!-- verification:end -->

## 15.8 Put a per-request callback URL in the request body <a href="#158-per-request-callback-url" id="158-per-request-callback-url"></a>

<!-- rule-class: M+R -->

If an operation accepts a per-request callback URL, the request **MUST** carry it in the body property `callbackUrl`. The URL **MUST** use `https` and **MUST NOT** appear in a header or query parameter.

The server calls this URL when the work finishes. For subscription-managed webhooks, see [§16](16-cloudevents-and-webhooks.md).

The OpenAPI operation **MUST** describe the callback request in a `callbacks` object whose runtime expression references the property (`{$request.body#/callbackUrl}`).

The callback request body **MUST** be the [Operation representation](#151-202-with-operation-location) itself or a [CloudEvent](16-cloudevents-and-webhooks.md) carrying it. The callback request **MUST** use authentication under [§13](13-authentication-and-authorisation.md), with the mechanism documented in the specification.

An operation **MAY** offer a per-request callback as an alternative to polling ([§15.1](#151-202-with-operation-location)) or to subscription-managed webhooks ([§16](16-cloudevents-and-webhooks.md)). For retries and the delivery-failure contract, see the advice in [§16 good practice](16-cloudevents-and-webhooks.md#good-practice).

**Example (informative).**

```yaml
paths:
  /v1/exports:
    post:
      operationId: createExport
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [format]
              properties:
                format:
                  type: string
                callbackUrl:
                  type: string
                  format: uri
                  pattern: "^https://"
      callbacks:
        exportCompleted:
          "{$request.body#/callbackUrl}":
            post:
              security:
                - mutualTLS: []
              requestBody:
                required: true
                content:
                  application/json:
                    schema:
                      $ref: "#/components/schemas/Operation"
              responses:
                "204":
                  description: Callback received.
```

<!-- verification:start -->
**Verification:** Partial linter check and semantic review.

The linter flags header and query parameter names containing `callback`. Outside subscription paths it checks request bodies that declare `callbackUrl`. It flags a missing or empty `callbacks` object and warns if `callbackUrl` lacks `format: uri`. A reviewer checks `https`, the runtime expression, callback body and authentication.
<!-- verification:end -->

## Good practice <a href="#good-practice" id="good-practice"></a>

This advice is optional. Where the linter checks it, it reports at most a warning.

### Operation resource shape <a href="#operation-resource-shape" id="operation-resource-shape"></a>

Document in the local Operation schema how the identifier, lifecycle state, result, error, and any progress metadata are represented, and when each state-dependent field is present. Make the identifier an opaque string, and tell clients not to infer a UUID or any other internal format from it. The guide does not fix field names or shapes. A shared Operation schema waits until several BBs show a stable contract worth reusing.

### Operation lifecycle <a href="#operation-lifecycle" id="operation-lifecycle"></a>

Distinguish terminal from non-terminal states in the Operation contract, and document the result, error, polling, and cancellation behaviour for each state that applies. The guide does not prescribe a status enum or lifecycle model. A client that knows which states are terminal knows when to stop polling.

### Cancellation <a href="#cancellation" id="cancellation"></a>

When an operation can be cancelled, document how, and make cancellation discoverable from the Operation contract. Use `POST /v{major}/operations/{operationId}/cancel` as the action. A consistent path lets clients and gateways handle cancellation the same way across BBs.

### Completion notification by webhook <a href="#completion-notification-by-webhook" id="completion-notification-by-webhook"></a>

For long-running operations, offer completion notification through a webhook ([§16](16-cloudevents-and-webhooks.md)) so clients do not have to poll indefinitely. The point at which a notification becomes worth offering is an operational choice for each BB.

### Result retention <a href="#result-retention" id="result-retention"></a>

Document how long an Operation's result stays available, as part of the contract a consumer sees. In a reference specification, state the required minimum retention or the configuration parameter that controls it. Concrete retention values belong in implementation profiles.
