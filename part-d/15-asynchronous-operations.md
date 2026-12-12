---
description: "The 202 Accepted and polling contract for operations that cannot complete synchronously, and per-request callback URLs."
---

# 15. Asynchronous operations

{% hint style="info" %}
**Intent.** A common way to discover and poll accepted work across BBs. The `202` response and `Location` let a client find its status; the BB's local schema explains how to read that status and its result. *Operation resource* (capitalised) is that polling resource; lowercase *operation* means an OpenAPI or AsyncAPI operation.

**Applies to:** OpenAPI surface (HTTP/REST). The Operation resource is defined locally by each BB; the `202` and polling mechanics are HTTP-specific.
{% endhint %}

## 15.1 202 with Operation Location <a href="#151-202-with-operation-location" id="151-202-with-operation-location"></a>

<!-- rule-class: M+R -->

Work that a BB accepts but does not complete during the request **MUST** be answered with `202 Accepted`. The response **MUST** include a `Location` header pointing to an Operation resource: a resource the BB exposes to report the state and eventual outcome of that work. Where HTTP permits response content, the response **MUST** return the current Operation representation and **MUST** declare that content with a concrete, non-empty schema defined locally by the BB. A `HEAD` response **MUST NOT** declare content. A `202` response **MUST NOT** claim that the requested work succeeded. The specification **MUST** declare a `GET` operation at the URI returned in `Location`, so a client can poll the Operation resource.

Creating a job or Operation resource that is itself addressable when the response returns is a completed creation, and it uses `201` under [§7.2](../part-b/7-http-status-codes.md#72-201-created-with-location). `202` applies when nothing addressable exists yet beyond the Operation resource.

The conventional polling path **SHOULD** be `/v{major}/operations/{operationId}`. A non-terminal polling response **SHOULD** include `Retry-After` when the server can advise a useful minimum polling interval.

The guide does not fix the fields of the Operation representation. [Good practice](#good-practice) below has advice on its shape, lifecycle, cancellation and retention.

**Example (informative).** An in-progress Operation representation, as returned in a `202` body or by a polling `GET`:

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
**Verification:** Partial linter check. Remaining clauses need separate verification. Semantic review is also required.

The linter checks that every declared `202` response includes a `Location` header and, except for `HEAD`, content with a non-empty schema, and flags a `HEAD` `202` that declares content. It warns when an OpenAPI document has an `Operation` schema or an `/operations/` path but no `GET /v{N}/operations/{id}` path (any parameter name). A reviewer checks that the work really is asynchronous, that the body is the local Operation resource, the polling response shape, the `Location` target and `Retry-After`.
<!-- verification:end -->

## 15.8 Per-request callback URL <a href="#158-per-request-callback-url" id="158-per-request-callback-url"></a>

<!-- rule-class: M+R -->

When an operation accepts a per-request callback URL (a URL the server calls when the work completes, as opposed to the subscription-managed webhooks of [§16](16-cloudevents-and-webhooks.md)), the URL **MUST** be carried in the request body in a property named `callbackUrl`, **MUST** use `https`, and **MUST NOT** be carried in a header or query parameter. The OpenAPI operation **MUST** describe the callback request with an OpenAPI `callbacks` object whose runtime expression references that property (`{$request.body#/callbackUrl}`). The callback request body **MUST** be the Operation representation of [§15.1](#151-202-with-operation-location) or a CloudEvent ([§16](16-cloudevents-and-webhooks.md)) carrying it, and the callback request **MUST** be authenticated under [§13](13-authentication-and-authorisation.md), with the mechanism documented in the specification.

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
**Verification:** Partial linter check. Remaining clauses need separate verification. Semantic review is also required.

The linter flags a header or query parameter named like "callback", flags a request body `callbackUrl` with no `callbacks` object, and warns when it lacks `format: uri`. A reviewer checks `https`, the runtime expression, the callback body and its authentication.
<!-- verification:end -->

## Good practice <a href="#good-practice" id="good-practice"></a>

The points below are advice, not rules. They carry no conformance weight. Where the linter has a check for one of them, it reports at most a warning.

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
