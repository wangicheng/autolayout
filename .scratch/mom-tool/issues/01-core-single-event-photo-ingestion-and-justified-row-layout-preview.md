# 01: Core Single-Event Photo Ingestion & Justified Row Layout Preview

**What to build:**
A standalone zero-build single HTML web application where a user can select a folder containing repair photos. The system naturally sorts the photos (e.g., 1.jpg, 2.jpg, 10.jpg), extracts their aspect ratios, packs them into justified Photo Rows based on a default Scale Ratio (sharing equal height and stretching to fill printable A4 width, with trailing photos capped at target height), and renders a real-time A4 portrait Layout Page visual preview.

**Blocked by:**
None (can start immediately)

**Status:**
ready-for-agent

- [ ] Chromium File System Access API (`showDirectoryPicker`) folder picker with standard directory `<input>` fallback
- [ ] Natural numerical sorting for photo filenames
- [ ] On-demand image dimension and aspect ratio extraction preserving original File/Blob handles
- [ ] Justified Photo Row layout calculation for single Repair Event with trailing photo height cap
- [ ] Screen rendering of virtual A4 portrait Layout Page (210mm × 297mm) preview matching exact layout geometry
