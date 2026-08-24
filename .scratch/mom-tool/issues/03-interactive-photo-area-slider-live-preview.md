# 03: Interactive Photo Area Slider (20cm²–120cm²) with Live Preview Recalculation

**What to build:**
Provide an interactive Photo Area slider (20cm² to 120cm², default 45cm²) in the UI that immediately triggers live layout recalculation across all Layout Pages, updating the preview and displaying total page count and layout statistics in real time.

**Blocked by:** 01: Single Repair Event Ingestion, Equal-Area 2D Bin-Packing Layout & Browser Preview, 02: Multi-Event Page Packing, Natural Sorting, Orphan Prevention & Continuation Titles

**Status:** ready-for-agent

- [x] Add responsive Photo Area range slider (20cm²–120cm², default 45cm²)
- [x] Debounce/live update layout calculation on slider change
- [x] Re-render preview pages and update total page count and photo stats
- [x] Automated tests verify layout recalculations across varying Photo Area values
