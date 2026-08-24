# Vehicle Maintenance Photo Formatter (Mom Tool)

A tool for organizing truck maintenance photos, packing them onto A4 portrait layouts to minimize page count, and exporting editable presentations for Google Slides.

## Language

**Repair Event**:
A single maintenance occurrence for a vehicle, represented on disk by a folder holding its photos.
_Avoid_: Repair job, work order, maintenance ticket

**Event Title**:
The verbatim name of a Repair Event folder, rendered as a bold heading with an underline above its photos without transformation.
_Avoid_: Folder name, repair caption, section header

**Repair Photo**:
An individual image file belonging to a Repair Event, rendered without a caption while preserving its original aspect ratio.
_Avoid_: Snapshot, receipt image, photo file

**Photo Row**:
A horizontal line of Repair Photos within a Repair Event, where all photos in a full row share equal height and stretch to fill the page width in a justified layout; single or trailing photos cap at the target row height without overstretching.
_Avoid_: Image strip, photo line, grid row

**Layout Page**:
A virtual A4 portrait sheet (210mm × 297mm) that packs one or more Repair Events to minimize total sheet count without headers, footers, or page numbers.
_Avoid_: Slide, document page, sheet

**Scale Ratio**:
A user-adjustable target row height (40mm–85mm) controlling packing density and photo dimensions across Layout Pages, subject to maximum photo-per-row guardrails.
_Avoid_: Zoom level, photo size, grid density

**Presentation Output**:
The exported A4 portrait `.pptx` file containing all Layout Pages, named `{Folder}_維修照片排版.pptx` for direct editing in Google Slides.
_Avoid_: Slide deck, report file, document export

## Relationships

- A root folder contains multiple **Repair Events** (one per subfolder) or acts as a single **Repair Event** if it contains only photos directly
- Folders and **Repair Photos** within each event are strictly ordered by natural numerical sorting
- A **Repair Event** contains multiple **Repair Photos** arranged into one or more **Photo Rows**
- An intra-event spacing separates **Photo Rows** within the same event, while a larger inter-event spacing and underlined **Event Title** visually isolate distinct **Repair Events**
- A **Layout Page** packs one or more **Repair Events** with an adaptive tolerance compression (up to ~10%) to minimize total page count
- A multi-page **Repair Event** repeats its full **Event Title** with a continuation suffix on every **Layout Page** it spans
- The **Scale Ratio** dictates target row height, dynamically determining the number of **Photo Rows** and photos fitting onto each **Layout Page** in a pure automated preview with live progress feedback
