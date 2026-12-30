# Architecture and trust boundaries

Proofline uses three layers: an environment-independent engine, a browser UI, and a small local static server. No network requests are made except when users choose to follow an evidence link. The standalone build embeds HTML, CSS and scripts in one file.

## Workspace shape (JSON version 1)

- title, draft (strings)
- claims: array of objects with id, text, status (unreviewed/verified/unsupported/contested), confidence (unspecified/low/medium/high), rationale, evidence array.
- evidence records: id, title, optional complete HTTP(S) URL, note.

Import checks types, sizes, unique IDs, enumerated statuses and review documentation requirements. IDs do not indicate proof or identity. Text is inserted via textContent or input values, never unsanitized HTML. HTTP(S) URLs with credentials, scripts or other protocols are rejected. Evidence links use noopener and noreferrer. Imported texts are untrusted and remain data, never instructions.

Editing claim text resets its review status, confidence and rationale. Attached evidence remains available for reassessment.

A candidate is simply a sentence or a line selected by deterministic heuristics. No LLM, scoring model, source fetch, or probability estimate is involved. Human review status is distinct from evidence attachment: the latter does not guarantee support or authenticity.

localStorage is not encrypted and file URL persistence is browser-specific. No backup means data can be lost. Exports can include sensitive text; protect them accordingly. On shared machines avoid confidential material. The server is bound to 127.0.0.1; it serves allowlisted static assets only and is not intended for public network deployment.

## Metrics

Review coverage = non-unreviewed claims / all claims; evidence coverage = claims with any evidence note / all claims. Empty-workspace percentages are 0%, not 100%. Neither metric expresses correctness. Verified count is a human label count.

## Design

An original editorial visual system: pale butter paper, near-black editorial ink, rich brick and vermilion accents, and semantic green reserved for verified review states, oversized serif headings, numbered worksheet panels, compact evidence states. The design balances the compact clarity and color-coded grouping of modern dashboard references, without reproducing a third-party layout or asset.
