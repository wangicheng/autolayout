# 05: Root-Level Single Event Fallback, Error Handling & Testdata Validation

**What to build:**
Comprehensive edge case handling and validation against real-world test data. If a user selects a folder with photos directly (no subfolders), treat it as a single Repair Event using the folder name. Ignore non-image files gracefully, handle missing/corrupt image files, and verify end-to-end against all folders in `testdata/`.

**Blocked by:**
03: Interactive Scale Ratio Slider, Row Guardrails & Live Progress Feedback, 04: High-Fidelity A4 Portrait Presentation Export (.pptx)

**Status:**
ready-for-agent

- [ ] Support root folders containing images directly as a single Repair Event
- [ ] Non-image file filtering and corrupt image error resilience
- [ ] End-to-end verification and visual regression testing across all `testdata/` folders
