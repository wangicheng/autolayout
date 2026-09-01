# 01: Single Repair Event Ingestion, Equal-Area 2D Bin-Packing Layout & Browser Preview

**What to build:**
Enable selecting a repair folder via the File System Access API in a standalone `index.html`. Sizing every photo to an equal surface area ($w = \sqrt{A \cdot r}, h = \sqrt{A / r}$), packing photos into a tight Photo Cluster with 2mm intra-photo spacing, centering the cluster horizontally on an A4 Layout Page, rendering the Event Title in PMingLiU font without bold, and rendering the visual layout preview in the browser.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [x] Select directory and ingest photos using File System Access API
- [x] Calculate equal photo area ($w = \sqrt{A \cdot r}, h = \sqrt{A / r}$) preserving original aspect ratios
- [x] Pack photos into a 2D geometric Photo Cluster with 2mm spacing bounded by 190mm printable width
- [x] Center the Photo Cluster horizontally on the A4 Layout Page (210mm x 297mm with 10mm margins)
- [x] Render Event Title in PMingLiU font without bold verbatim above the Photo Cluster
- [x] Display visual page preview of the Layout Page in standalone `index.html`
- [x] Automated tests verify layout calculations against known fixtures
