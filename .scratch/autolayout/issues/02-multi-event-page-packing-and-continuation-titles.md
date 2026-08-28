# 02: Multi-Event Page Packing, Natural Sorting, Orphan Prevention & Continuation Titles

**What to build:**
Support root directories containing multiple Repair Event subfolders. Sort Repair Events in natural numerical order. Pack multiple Repair Events onto the same Layout Page if remaining space permits. Enforce orphan heading prevention (a subsequent event starts on current page only if there is space for Event Title plus at least one photo). When a Repair Event overflows to subsequent pages, repeat the Event Title with a continuation suffix.

**Blocked by:** 01: Single Repair Event Ingestion, Equal-Area 2D Bin-Packing Layout & Browser Preview

**Status:** ready-for-agent

- [x] Sort Repair Events using natural numerical sorting
- [x] Pack multiple Repair Events onto a single Layout Page to minimize total page count
- [x] Add inter-event spacing between distinct Repair Events
- [x] Prevent orphan headings by requiring space for Event Title + 1 photo before starting on current page
- [x] Repeat Event Title with continuation suffix on continuation pages
- [x] Render multi-page preview in browser
- [x] Automated tests verify multi-event layout, sorting, and continuation behavior
