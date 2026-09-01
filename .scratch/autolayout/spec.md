# Spec: AutoLayout (Vehicle Maintenance Photo Formatter)

Status: ready-for-agent

## Problem Statement

Fleet maintenance managers and administrative staff frequently need to organize hundreds of vehicle maintenance photos into formal A4 documentation to submit for client billing, insurance claims, and maintenance records.

Currently, photos taken by mechanics vary drastically in aspect ratio, orientation, and volume across different maintenance occurrences. Manually arranging these photos into presentation slides or documents is tedious, consumes hours of manual cropping and resizing, results in inconsistent visual sizes, and frequently creates wasted white space or excessive page counts. Non-technical users also struggle with command-line tools or software requiring local runtime environments (like Python or Node.js). Furthermore, downstream reviewers require the ability to make final minor edits and adjustments in Google Slides while demanding that original high-resolution photo evidence is never degraded or downscaled.

## Solution

A zero-installation, client-side web application running directly in modern desktop browsers (Chrome/Edge) that ingests vehicle repair folders via the File System Access API.

The application automatically groups photos into distinct Repair Events, scales every photo to an identical surface area while strictly preserving its original aspect ratio, and uses 2D geometric rectangle bin-packing to assemble tight Photo Clusters onto virtual A4 portrait Layout Pages. Users can adjust a Photo Area slider (20cm² to 120cm²) with live interactive preview to optimize page utilization. The application then exports an editable A4 portrait .pptx presentation ({Folder}_維修照片排版.pptx) embedding untouched high-resolution raw image binaries, ready for direct editing in Google Slides.

## User Stories

1. As a fleet administrator, I want to select a root vehicle folder containing subfolders for each maintenance occurrence via a single directory picker, so that all photos are ingested and grouped without manual file selection.
2. As a fleet administrator, I want the tool to support selecting a folder containing repair photos directly at the root, so that single-event folders are formatted seamlessly without requiring nested subfolders.
3. As a fleet administrator, I want Repair Events to be sorted by natural numerical order of their folder names, so that chronological or numbered events appear in the correct sequence.
4. As an administrative user, I want every Repair Photo within a Repair Event to have the exact same surface area regardless of whether it was taken in portrait or landscape orientation, so that all photos have equal visual prominence.
5. As an administrative user, I want Repair Photos to strictly maintain their original aspect ratio without cropping, stretching, or distortion, so that maintenance details and proof remain accurate.
6. As a fleet administrator, I want photos within a Repair Event to be packed into tight 2D geometric clusters using bin-packing heuristics with 2mm intra-photo spacing, so that white space is minimized and photos fit efficiently on the page.
7. As an administrative user, I want each Photo Cluster to be horizontally centered on the Layout Page, so that the document looks balanced and professional.
8. As a fleet administrator, I want each Repair Event to be headed by its verbatim Event Title formatted in PMingLiU (新細明體) font without bold, so that distinct repair occurrences are clearly identified.
9. As an administrative user, I want multiple Repair Events to pack onto the same Layout Page if space allows, so that the total page count is minimized.
10. As an administrative user, I want an inter-event spacing above each subsequent Event Title, so that separate repair occurrences are visually isolated.
11. As a fleet administrator, I want subsequent Repair Events to start on the current page only if there is sufficient vertical height for the Event Title plus at least one photo, so that orphan headings at the bottom of a page are completely prevented.
12. As an administrative user, I want Repair Events that span across multiple Layout Pages to repeat their full Event Title with a continuation suffix on each subsequent page, so that context is never lost when viewing multi-page events.
13. As a fleet administrator, I want to adjust a Photo Area slider ranging from 20cm² to 120cm² (default 45cm²), so that I can fine-tune packing density and target page count.
14. As an administrative user, I want instant live preview of the formatted Layout Pages as I adjust the Photo Area slider, so that I can immediately evaluate the layout before exporting.
15. As a fleet administrator, I want to export the layout directly to an A4 portrait .pptx presentation named {Folder}_維修照片排版.pptx, so that I can open and fine-tune it in Google Slides.
16. As a compliance officer, I want the exported presentation to embed original raw image binary blobs without client-side re-encoding or downscaling, so that high-resolution legal and technical proof is preserved.
17. As an end user, I want the web application to run entirely client-side without any backend servers or local runtime installations (Python/Node.js), so that I can use it instantly in any modern browser.
18. As an administrative user, I want non-image files (such as .DS_Store, thumbs, or text files) inside repair folders to be ignored automatically, so that ingestion does not fail on miscellaneous directory artifacts.
19. As an administrative user, I want the Layout Page to have standard margins (10mm left/right, 10mm top/bottom) and no unwanted headers, footers, or page numbers, so that all printable area is dedicated to maintenance documentation.
20. As a fleet administrator, I want very wide panorama photos or large images to be capped at the maximum printable width (190mm) while maintaining aspect ratio, so that photos never overflow the printable page boundaries.

## Implementation Decisions

- **Domain Model Alignment**: All architecture and nomenclature strictly conform to the project domain model defined in CONTEXT.md: Repair Event, Event Title, Repair Photo, Photo Cluster, Layout Page, Photo Area, and Presentation Output.
- **Zero-Build Architecture**: The entire application is packaged as a standalone zero-build static single HTML file (index.html) using native vanilla modern JavaScript (ES modules), styled with clean CSS, and loading PptxGenJS via CDN. No build steps or server runtimes are required.
- **Chromium File System Access API**: Directory ingestion utilizes window.showDirectoryPicker() to traverse the selected directory structure on-demand, reading image metadata and blobs directly without preloading all binaries into memory at once.
- **Equal Photo Area Calculation**: Given target Photo Area A (in mm², converted from slider cm²) and photo aspect ratio r = width / height, dimensions are calculated as:
  w = Math.sqrt(A * r), h = Math.sqrt(A / r)
  If w > 190mm (the maximum printable width on an A4 page with 10mm margins), the photo width is clamped to 190mm and height adjusted to 190mm / r.
- **2D Bin-Packing Layout Algorithm**:
  - For each Repair Event, photos sized to equal area are arranged into a Photo Cluster using a 2D geometric bin-packing algorithm bounded by the maximum cluster width (190mm) with fixed 2mm inter-photo spacing.
  - The Photo Cluster does not enforce rigid chronological sequencing or full-width stretching, prioritizing compact rectangular packing and equal photo prominence.
  - The calculated Photo Cluster is horizontally centered on the Layout Page.
- **Multi-Event Page Flow and Page Break Rules**:
  - Layout Pages are standard A4 portrait (210mm × 297mm) with 10mm margins on all four sides (printable area: 190mm × 277mm).
  - An initial Repair Event begins with its Event Title (PMingLiU, regular weight).
  - A subsequent Repair Event can fit on the current Layout Page only if the remaining vertical space accommodates the inter-event spacing (8mm), the Event Title height, title spacing (1.5mm), and at least the first row/photo of the new event's Photo Cluster. Otherwise, a page break occurs.
  - If a Repair Event's Photo Cluster exceeds the remaining page height, it splits across pages. On each continuation page, the full Event Title is repeated with a continuation suffix (e.g., ' (續)').
- **High-Fidelity PPTX Export**:
  - Utilizes PptxGenJS to generate an A4 portrait .pptx presentation.
  - Formats Event Titles using fixed PMingLiU (新細明體) font without bold or underline.
  - Embeds the original image files directly as raw binary blobs to prevent any compression artifacts or resolution loss.
  - Accurately translates millimeter layout coordinates to PowerPoint inches (1 in = 25.4 mm).
  - Automatically names the output file {Folder}_維修照片排版.pptx based on the root folder name.

## Testing Decisions

- **Good Test Philosophy**: Tests must exercise external behavior through clean interfaces without mocking internal state or coupling to DOM structure.
- **Seams**:
  - **Primary Seam (Layout Engine)**: A pure JavaScript calculation function that accepts a list of Repair Events (titles and photo dimensions/ratios) and a Photo Area value, and returns fully computed Layout Pages with element coordinates (x, y, w, h) in millimeters.
    - Testing surface: Verifies equal photo area formulas, 2mm intra-photo spacing, cluster centering, orphan heading prevention, multi-page continuation headers, natural numerical sorting, and maximum width clamping.
    - Test execution: Executed directly in Node.js test runner (node --test) using pure mock data and real photo metadata from testdata/.
  - **Secondary Seam (PPTX Exporter)**: Accepts layout calculation structures and blob providers to construct presentation objects.
    - Testing surface: Verifies slide dimensions (A4 portrait), title and image positioning, and file naming.
- **Prior Art**: Automated layout unit tests using Node.js native test runner and validation against sample maintenance directories in testdata/.

## Out of Scope

- User accounts, server-side authentication, or cloud storage syncing.
- Manual photo drag-and-drop repositioning or arbitrary custom cropping within the browser UI.
- Direct integration with proprietary fleet management APIs or ticket database backends.
- Formats other than A4 portrait .pptx (e.g., PDF or Word export are out of scope; PPTX can be converted via Google Slides / PowerPoint).
- Custom photo caption editing or individual photo annotations.

## Further Notes

- Supported image formats include JPEG, PNG, WEBP, and standard web image formats.
- Natural numerical sorting ensures folders like 1692..., KLB-8181..., KNA-9683... (000813km), and KNA-9683... (003925km) order intuitively based on numeric substrings.
