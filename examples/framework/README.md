# Read one item

This illustrative starter links one [draft requirement](modules/core/functionalities/read-item.md)
to `GET /v1/items/{itemId}` in a [self-contained OpenAPI contract](resources/api.yml).
Both files use `retrieveItem`. The example makes no registration, publication or
conformance claim.

With the [validation tools](../../guides/validating-your-spec.md) installed, run
from the design guide repository root.

```sh
node linter/cli.mjs --repo-root examples/framework --layout framework
```

Expect one `framework-provisional-operation` warning because the requirement is
still a draft. Leave it unnumbered until your governance process assigns an ID.

To adapt the example, merge the operation and its components into your contract
and copy the functionality into your core module. Point `realises` at a capability
in your metadata. Replace the example hosts, contact, OAuth settings and the
placeholder BB code `example` in scopes and problem URIs, including the schema
pattern. Keep `api_operation_id` equal to `operationId`. Use synthetic data and
keep personal information out of identifiers, headers and errors.
