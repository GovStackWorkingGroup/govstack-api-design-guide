# Shared component fixtures

The golden specs and tests use these local fixtures to resolve `$ref` links without a BB checkout. They mirror `openapi/govstack-openapi-common.yaml` and `asyncapi/govstack-asyncapi-common.yaml` in `govstack-api-common`. The template does not need to ship them. See [how to vendor the optional components](../../../part-a/2-openapi-document-standards.md#vendor-the-shared-common-schemas).

When the shared components change, copy the new versions here and rerun `npm test` in `linter/`.
