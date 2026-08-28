# 05: Root-Level Single Event Fallback, Artifact Filtering, Width Clamping & Testdata Validation

**What to build:**
Handle edge cases gracefully: root folder with photos directly (single-event fallback), ignore non-image files (.DS_Store, text files), clamp ultra-wide photos to maximum printable width (190mm), provide clear progress/loading feedback, and perform automated end-to-end verification against all 15 real-world repair folders in `testdata/`.

**Blocked by:** 01: Single Repair Event Ingestion, Equal-Area 2D Bin-Packing Layout & Browser Preview, 02: Multi-Event Page Packing, Natural Sorting, Orphan Prevention & Continuation Titles, 03: Interactive Photo Area Slider (20cm²–120cm²) with Live Preview Recalculation, 04: High-Fidelity A4 Portrait Presentation Export (.pptx) with Raw Blob Preservation

**Status:** ready-for-agent

- [x] Support root-level photos without subfolders as single Repair Event
- [x] Filter out non-image files and OS artifacts
- [x] Clamp wide photos exceeding 190mm printable width while preserving aspect ratio
- [x] Add loading progress and status indicator during processing
- [x] Validate end-to-end against all 15 directories in `testdata/`
