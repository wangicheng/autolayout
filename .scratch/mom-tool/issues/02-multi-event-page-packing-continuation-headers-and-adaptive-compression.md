# 02: Multi-Event Page Packing, Continuation Headers & Adaptive Compression

**What to build:**
Multi-event support that scans root folders containing multiple subfolders (each representing a Repair Event). Sorts event subfolders naturally, renders an underlined Event Title for each event, packs multiple events onto virtual A4 portrait Layout Pages with inter-event spacing, applies adaptive tolerance compression (up to ~10%) to minimize total page count, and automatically repeats the Event Title with a continuation suffix (e.g. `(續)`) when an event spans across page boundaries.

**Blocked by:**
01: Core Single-Event Photo Ingestion & Justified Row Layout Preview

**Status:**
ready-for-agent

- [ ] Natural numerical sorting for Repair Event subfolders
- [ ] Multi-event page packing engine allocating Photo Rows across A4 pages
- [ ] Inter-event spacing and bold underlined Event Title rendering
- [ ] Continuation Event Title header with `(續)` suffix for multi-page Repair Events
- [ ] Adaptive tolerance compression (up to ~10%) to prevent near-empty overflow pages
