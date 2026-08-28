# 04: High-Fidelity A4 Portrait Presentation Export (.pptx) with Raw Blob Preservation

**What to build:**
Generate and download an editable A4 portrait `.pptx` presentation (`{Folder}_維修照片排版.pptx`) using PptxGenJS. Map layout coordinates to PowerPoint inches ($1\text{ in} = 25.4\text{ mm}$) and embed original raw image binary blobs without downscaling or re-encoding.

**Blocked by:** 01: Single Repair Event Ingestion, Equal-Area 2D Bin-Packing Layout & Browser Preview, 02: Multi-Event Page Packing, Natural Sorting, Orphan Prevention & Continuation Titles, 03: Interactive Photo Area Slider (20cm²–120cm²) with Live Preview Recalculation

**Status:** ready-for-agent

- [x] Convert Layout Page millimeter coordinates to PowerPoint inches
- [x] Generate A4 portrait slides with PptxGenJS matching layout dimensions
- [x] Embed original raw image binary blobs directly without recompression
- [x] Render underlined Event Titles with exact styling
- [x] Export presentation file named `{Folder}_維修照片排版.pptx`
- [x] Automated tests verify PPTX generation structure
