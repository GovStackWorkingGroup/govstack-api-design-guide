---
title: Read an item
description: An authorised service checks when an item was created.
realises: [item-lookup]
conformance: CORE
requirements:
  - status: DRAFT
    level: REQUIRED
    observability: OBSERVABLE
    mutability: EXTENSIBLE
    interaction: SERVICE_API
    statement: The example Building Block returns the identifier and creation time of an existing item to an authorised service.
    api_operation_id: retrieveItem
---

# Read an item

A service calls `GET /v1/items/{itemId}` with an opaque identifier.
A successful response contains the same identifier and the creation time in UTC.
If the item does not exist, the service receives `404`.
