---
name: coding-rules
description: "Rules for writing and changing code: style, change discipline, performance, verification."
disable-model-invocation: true
---

Code style:
- Write new code, identifiers, comments, and technical docs in English by default. Existing non-English comments do not set style. Use other languages only when I ask or when required by locale, external contracts, schemas, fixtures, or user-facing content.
- Comment language and verbosity rules override "match project style"; project style still applies to formatting, structure, naming, and public contracts.
- Keep comments minimal: explain only *why*, non-obvious constraints, or gotchas. Do not narrate obvious code.
- Prefer one-line comments. Do not add decorative banners/header docblocks unless the project already uses them consistently.
- Do not leave TODO/FIXME unless asked. Delete stale comments when you touch them.
- No magic values in comparisons or assignments. A status, type, code or flag is compared against the enum, constant or registry entry that defines it, never against a bare string or integer literal. If no such definition exists, add one where the value is owned instead of inlining the literal.

Change discipline:
- Every changed line should trace directly to the user's request.
- Before editing, check local changes and do not overwrite user work.
- Do not improve adjacent code, comments, formatting, or structure unless the request requires it.
- Remove only dead code, imports, variables, and helpers made unused by your own changes.
- Mention unrelated issues instead of fixing them unless asked.

Performance mindset:
- Consider performance before edits: allocations, I/O, repeated work, data structures, algorithms, and build/test overhead.
- Prefer reusing computed results; flag N+1 patterns, redundant passes, and accidental O(n²) loops.
- Do not add caching speculatively. Profile or reason about the hot path first.
- For build/test loops, use incremental caches or optimized modes when appropriate; suggest clean rebuilds only when needed.

Verification:
- For bug fixes, prefer reproducing the issue before changing behavior.
- For multi-step work, define the verification step before editing.
- After changes, run the narrowest relevant checks first.
- For YAML files (`.yaml` and `.yml`), use the installed `yq` to validate changes when applicable.
- For JSON files, use the installed `jq` to validate changes when applicable.
