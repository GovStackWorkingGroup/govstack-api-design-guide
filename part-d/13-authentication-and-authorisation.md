---
description: "Rules for how BB API specs declare security schemes, OAuth scopes, and the credential channel for authentication and authorisation."
---

# 13. Authentication and authorisation

{% hint style="info" %}
**Intent.** Integrators can find the credentials and permissions they need for each Building Block (BB) operation.

**Applies to:** Universal. The rules refer to OpenAPI `securitySchemes`. In AsyncAPI 3, use `components.securitySchemes` and `security` on operations or servers.
{% endhint %}

## 13.1 Set default security for every operation <a href="#131-default-security-on-every-operation" id="131-default-security-on-every-operation"></a>

<!-- rule-class: M -->

Each BB API specification **MUST** declare a security scheme block and apply it by default to every operation. Each override for an individual operation **MUST** be explicit.

- In OpenAPI, the root `security` requirement references schemes in `components.securitySchemes`.
- AsyncAPI 3 has no root `security` requirement. The specification declares schemes in `components.securitySchemes` and applies them on the `servers` and `operations` objects. Together these objects **MUST** cover every operation.

An unauthenticated standard endpoint under [§5.10](../part-b/5-url-structure-and-versioning.md#510-standard-unversioned-endpoints) satisfies this rule only if it explicitly declares `security: []`.

<!-- verification:start -->
**Verification:** Partial linter check.

The linter checks that every alternative in the non-empty root `security` array names a scheme. It checks scheme references at the root and on operations under `paths`. An operation can explicitly override the default with `security: []`. A reviewer checks that each override is justified. Section 17.10 covers AsyncAPI.
<!-- verification:end -->

## 13.2 Declare OAuth and OpenID Connect for protected citizen operations <a href="#132-oauth-and-oidc-for-citizen-operations" id="132-oauth-and-oidc-for-citizen-operations"></a>

<!-- rule-class: M+R -->

Protected operations for citizens **MUST** declare OAuth 2.0 authorisation backed by an OpenID Connect (OIDC) provider. In OpenAPI, use `type: openIdConnect` with `openIdConnectUrl` or `type: oauth2` with an `authorizationCode` flow.

The security scheme description **MUST** state that the API accepts access tokens and **MUST NOT** treat an OIDC ID Token as an API access token.

Clients using the authorisation code flow **MUST** use PKCE with `S256` under RFC 9700. The specification **MUST NOT** declare the resource-owner password grant. For a new surface, it **MUST NOT** declare the implicit grant.

An API that acts only as a resource server **MAY** instead declare `type: http` with `scheme: bearer` and `bearerFormat: JWT` if it validates access tokens from an authorisation server it does not own and the server's endpoints are outside the API contract. Declaring an `oauth2` flow in this case would suggest that the API operates that flow.

For this bearer scheme, the specification **MUST** document the accepted issuers and the required audience value in the scheme description or an adjacent `/.well-known/` metadata document. This tells integrators how to obtain a usable token.

Reference specifications that are independent of a live provider **MAY** use a discovery URL on a reserved documentation domain. Discovery, authorisation, token, and JWKS endpoints specific to an adopter belong in implementation profiles.

<!-- verification:start -->
**Verification:** Partial linter check and semantic review.

The linter warns if OpenAPI declares none of `openIdConnect`, `oauth2` or `http` bearer with JWT. It flags OAuth password and implicit flows. A reviewer identifies protected citizen operations and checks the flow, discovery URL and access token documentation. For the resource server exception, the reviewer checks eligibility, accepted issuers and required audience. Client tests check PKCE with `S256` for the authorisation code flow.
<!-- verification:end -->

## 13.3 Distinguish BB-to-BB calls from citizen operations <a href="#133-distinct-scheme-for-bb-to-bb-calls" id="133-distinct-scheme-for-bb-to-bb-calls"></a>

<!-- rule-class: M+R -->

The specification **MUST** distinguish citizen-facing operations from calls between BBs. When a call between BBs crosses a service-to-service trust boundary, the operation **MUST** declare a distinct scheme for service-to-service authentication. This applies both to direct calls and to calls through an interoperability mediator.

- In OpenAPI, the scheme **MUST** be `type: mutualTLS` or OAuth client credentials with confidential-client authentication.
- In AsyncAPI, the scheme **MUST** be `type: X509`, OAuth client credentials, or a documented protocol-specific scheme such as SASL.

OAuth access tokens **MUST** restrict the audience to the intended BB and the scope to the operation.

Sender-constrained access tokens under RFC 8705 or RFC 9449 **SHOULD** be used across an inter-BB trust boundary.

The resource-server exception in [§13.2](#132-oauth-and-oidc-for-citizen-operations) covers citizen access. A JWT alone does not describe how the calling BB authenticates. For a service using client credentials, describe that flow even when a separate authorisation server issues the token.

**Example (informative).** An operation accepts either a citizen token or a service token. Define `citizenOAuth` with the authorisation code flow and `serviceOAuth` with client credentials. List the alternatives separately. Putting both schemes in one entry would require both credentials.

```yaml
security:
  - citizenOAuth: [bb:example:item:read]
  - serviceOAuth: [bb:example:item:read]
```

For calls through the Information Mediator, the GovStack shared component library has yet to define a service-to-service security scheme and a client-identification header. Until then, the BB defines the scheme locally.

Once the library (`govstack-openapi-common.yaml` in the govstack-api-common repository) defines both, the BB specification **SHOULD** use `$ref` to reference the shared definition in a vendored copy instead of defining its own. See [§2 good practice](../part-a/2-openapi-document-standards.md#vendor-the-shared-common-schemas).

<!-- verification:start -->
**Verification:** Partial linter check and semantic review.

The linter warns if OpenAPI declares neither `mutualTLS` nor `oauth2` with a `clientCredentials` flow. A reviewer identifies calls that cross a trust boundary between BBs and checks the distinct scheme, including for AsyncAPI. Review covers audience and scope restrictions and the recommendation for sender-constrained tokens.
<!-- verification:end -->

## 13.4 Document OAuth scopes or claims for each operation <a href="#134-namespaced-oauth-scopes" id="134-namespaced-oauth-scopes"></a>

<!-- rule-class: M -->

For each operation that uses scopes for authorisation, the specification **MUST** document the OAuth scope strings and give them a namespace that prevents collisions between BBs.

An API that uses verified token claims instead of scopes **MUST** document the required claims and accepted values for each operation. It **MUST NOT** declare scopes it does not enforce.

For an HTTP bearer scheme, use `security: [{bearerAuth: []}]` when no roles are listed. In [OpenAPI 3.1](https://spec.openapis.org/oas/v3.1.2.html#security-requirement-object), entries in a bearer scheme’s array name roles. Only OAuth 2.0 and OpenID Connect arrays express scopes. Describe any enforced scopes or verified claims in the operation description.

New GovStack scopes **SHOULD** use `bb:{bb-code}:{resource}:{action}`. The `{bb-code}` segment is the BB's single registered code per [§9.11](../part-c/9-json-conventions-and-naming.md#911-single-registered-bb-code).

<!-- verification:start -->
**Verification:** Partial linter check.

The linter checks scope names only in OAuth flows. It accepts `bb:{bb-code}:{resource}:{action}`, the `global.govstack` reverse-DNS form and `resource.action`. It warns about other forms. A reviewer checks the registered BB code, naming consistency and each operation's documented scopes or claims and accepted values.
<!-- verification:end -->

## 13.5 Send HTTP tokens in the Authorization header <a href="#135-authorization-is-the-credential-channel" id="135-authorization-is-the-credential-channel"></a>

<!-- rule-class: M+R -->

HTTP authentication tokens **MUST** travel in the `Authorization` header. Credentials **MUST NOT** be declared or carried in URL paths, query parameters, cookies, or fragments.

Protocol-native authentication, such as broker SASL, uses the credential mechanism of its declared security scheme under [§13.3](#133-distinct-scheme-for-bb-to-bb-calls). It needs no HTTP header. Mutual TLS authenticates at the transport layer. Operational API keys permitted by [§13.6](#136-api-keys-only-for-operational-endpoints) use their declared header.

<!-- verification:start -->
**Verification:** Partial linter check and semantic review.

The linter flags `apiKey` schemes in query strings or cookies. It also flags path or query parameter names that suggest credentials, such as `token`, `secret`, `password` or `apiKey`. A reviewer checks other names, fragments, header values and AsyncAPI schemes. Implementation tests check the `Authorization` header for HTTP tokens and credential handling in other protocols.
<!-- verification:end -->

## 13.6 Exclude API keys from operations that handle personal data <a href="#136-api-keys-only-for-operational-endpoints" id="136-api-keys-only-for-operational-endpoints"></a>

<!-- rule-class: R -->

Operations that read or write personal data **MUST NOT** declare API keys.

Operational endpoints **MAY** declare API keys. Examples include `/health` and similar endpoints in [§5.10](../part-b/5-url-structure-and-versioning.md#510-standard-unversioned-endpoints).

<!-- verification:start -->
**Verification:** Partial linter check.

The linter warns when an operation uses `apiKey` on a path without a segment such as `health`, `live`, `ready`, `metrics` or `ping`. A reviewer checks which operations read or write personal data and confirms they declare no API keys.
<!-- verification:end -->

## Note on consent propagation <a href="#note-on-consent-propagation" id="note-on-consent-propagation"></a>

When one BB calls another on behalf of a data subject, how does it pass on consent or authorisation context? The details belong in the relevant consent, authorisation, and inter-BB trust specifications. This guide expects an OAuth mechanism such as scopes, claims, or RFC 9396 Rich Authorization Requests inside the access token, but does not specify one.
