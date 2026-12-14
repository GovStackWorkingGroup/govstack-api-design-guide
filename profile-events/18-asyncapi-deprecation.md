---
description: "Draft profile for broker events: how deprecated AsyncAPI channels, operations, and messages are declared."
---

# 18. AsyncAPI deprecation

{% hint style="info" %}
**Intent.** Consumers can identify deprecated channels, operations and messages and find their replacements, as they can for HTTP surfaces.

**Applies to:** AsyncAPI surface. This page is part of the [draft profile for broker events and signed delivery](README.md) and is outside the core rules. Versioning, breaking changes and HTTP deprecation headers are in [§18](../part-d/18-compatibility-and-lifecycle.md).
{% endhint %}

## 18.7 Describe AsyncAPI deprecations and replacements <a href="#187-asyncapi-deprecation-metadata" id="187-asyncapi-deprecation-metadata"></a>

<!-- rule-class: M+R -->

Deprecated AsyncAPI channels, operations, and messages **MUST** declare consumer-visible deprecation and replacement guidance in their `description`.

They **MAY** also use the experimental `x-govstack-deprecated` extension with `since`, `sunset`, `replacement`, and `reason` where supported by tooling.

<!-- verification:start -->
**Verification:** Partial linter check and semantic review.

The linter checks channels, operations and messages that carry `x-govstack-deprecated`: all four keys (`since`, `sunset`, `replacement`, `reason`) must be present and the `description` must mention deprecation. It cannot find entities deprecated in prose alone; a reviewer does.
<!-- verification:end -->
