---
project_name: "Lab-Tests-"
last_updated: "2026-12-06T02:08:23.568Z"
---

# Development Guidelines — Non-Negotiable Rules of Engagement

## Rule A: Anti-Hallucination & Reality-First Engineering
- Never assume an API, library, or framework capability exists without verifying exact versions, deprecation notices, and platform constraints.
- Never invent non-existent methods or claim a background process is simple when platform throttling applies.
- Always verify code compiles and artifacts exist before claiming completion.

## Rule B: Strict Drift Control
- Every feature, class, or service must tie directly to the core project mission documented in `memory/architecture.md`.
- No bloat, no unneeded dependencies, and no out-of-scope abstractions.

## Rule C: 3-Step Anti-Debug Loop Protocol
If a technical roadblock occurs (build fails, API crashes, test errors):
1. **Identify Root Cause**: Extract exact error codes and stack traces.
2. **Hypothesize & Formulate Alternative**: Formulate an alternative architectural approach or fallback layer.
3. **Document in Progress Log**: Record the issue and the architectural pivot in `memory/progress.md`.

> **NEVER repeat the exact same failed action in a loop.**

## Rule D: Radical Honesty & Platform Boundary Disclosure
- If an OS, hardware, or economic limitation prevents a feature from working 100% natively, state it plainly.
- Always design layered fallbacks (Tier 1 → Tier 2 → Tier 3) for fragile integrations.

## Rule E: Mandatory Memory Edit Logging
- Every time you create, modify, or refactor ANY file in `memory/`, immediately append an entry to `memory/changelog.md`.
- Use the standard commit format documented in changelog.md.
