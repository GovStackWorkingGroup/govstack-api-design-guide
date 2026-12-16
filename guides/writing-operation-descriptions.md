---
description: "Write operation summaries and descriptions that explain the purpose and capability of each operation in plain language."
---

# Writing operation descriptions

Use this template to write the `summary` and `description` of an OpenAPI operation. It helps readers who are not developers, such as service owners, policy officers and procurement teams, understand what an operation is for. Developers benefit too: they can tell what an operation does before reading its parameters and responses.

The template is good practice. It does not add a rule. It helps you meet [rule 2.7](../part-a/2-openapi-document-standards.md#27-complete-operation-metadata), which requires an accurate `description` on every operation, and [rule 4.1](../part-a/4-documentation-requirements.md#41-useful-schema-descriptions), which requires the description to explain what the operation actually does.

## The template

Copy the block into the operation and replace everything in angle brackets. Delete the optional sections you do not need.

```yaml
summary: <Verb> <object>
description: |
  **Purpose:** <One sentence: what this lets someone do and why it matters.>

  **When to use:** <The real-world situation or step in a process that triggers this.>

  **You provide:** <The key information needed, in plain terms.>

  **You get back:** <The outcome or result, not the data structure.>

  **Rules (optional):** <Who may use it, preconditions, and what happens if something is wrong.>

  **Related (optional):** <What usually comes before or after, or alternatives.>

  ---

  **Technical notes (optional):** <Details developers need: status codes, headers, encoding, edge cases.>
```

## What each section contains

| Section | Required | Write |
| --- | --- | --- |
| `summary` | Yes | An imperative verb and the object it acts on, in about eight words or fewer. |
| Purpose | Yes | One sentence on what the operation lets someone do and why it matters. |
| When to use | Yes | The real-world situation or process step in which a client calls the operation. |
| You provide | Yes | The key inputs, in business terms rather than field names. |
| You get back | Yes | The outcome for the caller, not the shape of the response. |
| Rules | No | Who may call the operation, its preconditions and what happens when something is wrong. Leave it out when the operation has no rules beyond those of the whole API. |
| Related | No | Operations that usually come before or after, or alternatives for a similar need. |
| Technical notes | No | Developer details such as status codes, headers, encoding and edge cases. Keep them below the horizontal rule so the plain-language part stays readable. |

## Example

This example describes a generic operation that reads one record from a registry.

```yaml
paths:
  /v1/collections/{collectionId}/records/{recordId}:
    get:
      operationId: retrieveRecord
      summary: Retrieve one Record by its identifier
      description: |
        **Purpose:** Shows the details of a single Record in a Registry, such as
        one registered person, organisation, asset or event.

        **When to use:** When you already know which Record you need, for example
        from an earlier search, a list, or a reference stored in another system.

        **You provide:** The Collection the Record belongs to and the Record's
        identifier.

        **You get back:** The Record's information, limited to what you are allowed
        to see. Some details may be hidden or removed depending on your permissions.

        **Rules:** You must be signed in and allowed to read this Collection. If the
        Record doesn't exist, belongs to another Collection, or you are not allowed
        to know it exists, you get the same "not found" answer, so hidden Records
        are never revealed.

        **Related:** Use "Look up one Record" if you only know a registration
        number, "Search Records" or "List Records" to find Records, and "Update one
        Record" to change it.

        ---

        **Technical notes:** Encode `recordId` as one path segment. Not-found,
        out-of-collection and non-disclosable Records all return `404`. Returns
        current state only. Use the revision operations for history.
```

## Writing tips

- Write for a reader who does not know HTTP. Describe what happens in the real world, not in the system. Write "Shows the details of one Record", not "Returns the resource representation".
- Keep HTTP methods, status codes, headers and field names out of the plain-language sections. Put them in the technical notes when they matter.
- Use the concepts of your Building Block (BB) consistently, such as Registry, Collection and Record, and use the same verbs across the API: retrieve, look up, list, search, create, update.
- Use bold labels, not Markdown headings, inside a `description`. Documentation renderers show headings inside an operation inconsistently.
- Test the result. If someone can say what the operation is for after reading only the `summary` and the purpose, the description works.
- Do not paste the same description into several operations. The strict profile of the linter warns about identical descriptions ([rule 4.1](../part-a/4-documentation-requirements.md#41-useful-schema-descriptions)).
