# Saqr diagrams

The diagrams in this directory are optional visual references. Read the linked Markdown contract first; open a diagram only when component relationships, arrows, grouping, or hand-off flow cannot be understood from the text alone.

- `architecture.png` — proposed target logical architecture, including the API-owned processing pipeline, deterministic rule engine, bounded investigator, report generator, `ClientReport` / `SupplierNote` persistence, and user-controlled client hand-off. Some report components are not yet implemented; see [`../01-system-architecture.md`](../01-system-architecture.md).
- `architecture-v0.2.png` — versioned figure retained with the v0.2 technical-design publication snapshot; it is byte-identical to `architecture.png` and is not a separate maintained diagram.
- `client-report-flow.png` — report recipient and client-to-supplier forwarding boundary. The client receives the summary and decides whether to pass each prepared note to a supplier. See [`../02-invoice-processing.md`](../02-invoice-processing.md) and [`../05-agent-and-trust-guardrails.md`](../05-agent-and-trust-guardrails.md).

The Markdown files define the requirements and are authoritative when a visual detail is ambiguous. Do not infer behaviour from a diagram that the text contract does not support.
