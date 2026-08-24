# 04: High-Fidelity A4 Portrait Presentation Export (.pptx)

**What to build:**
One-click presentation generation exporting all Layout Pages to an A4 portrait PowerPoint presentation (`.pptx`) using CDN-loaded PptxGenJS. Embedded photos maintain 100% original binary resolution without re-compression. The output file is named `{Folder}_維修照片排版.pptx` and preserves exact positions, underlines, bold headings, and aspect ratios for editing in Google Slides.

**Blocked by:**
02: Multi-Event Page Packing, Continuation Headers & Adaptive Compression

**Status:**
ready-for-agent

- [ ] PptxGenJS integration configured for A4 portrait layout (210mm × 297mm)
- [ ] Direct original binary photo embedding without client-side downscaling or quality loss
- [ ] Precise mapping of millimeters to inches/points for photo boxes and underlined Event Titles
- [ ] Export file naming matching `{Folder}_維修照片排版.pptx`
- [ ] One-click export button with progress indicator and download trigger
