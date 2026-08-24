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

**Photo Cluster**:
A tightly packed 2D geometric arrangement of equal-area Repair Photos within a Repair Event on a Layout Page, optimized via bin-packing with fixed 2mm spacing to maximize space utilization.
_Avoid_: Photo row, image strip, photo grid

**Layout Page**:
A virtual A4 portrait sheet (210mm × 297mm) that packs one or more Repair Events to minimize total sheet count without headers, footers, or page numbers.
_Avoid_: Slide, document page, sheet

**Photo Area**:
A user-adjustable target photo area (20cm²–120cm², default 45cm²) controlling packing density across Layout Pages, where every Repair Photo is sized to identical area while strictly preserving its original aspect ratio.
_Avoid_: Scale ratio, row height, zoom level, photo size

**Presentation Output**:
The exported A4 portrait `.pptx` file containing all Layout Pages, named `{Folder}_維修照片排版.pptx` for direct editing in Google Slides.
_Avoid_: Slide deck, report file, document export

## Relationships

- A root folder contains multiple **Repair Events** (one per subfolder) or acts as a single **Repair Event** if it contains only photos directly
- Folders within the root directory are strictly ordered by natural numerical sorting
- A **Repair Event** contains multiple **Repair Photos** packed into a **Photo Cluster** using 2D rectangle bin-packing
- All **Repair Photos** maintain the exact same **Photo Area** and original aspect ratio (\(w = \sqrt{A \cdot r}, h = \sqrt{A / r}\)), capped at maximum printable width (190mm)
- Intra-photo spacing within a **Photo Cluster** is fixed at 2mm, and each cluster is horizontally centered on the **Layout Page**
- An inter-event spacing and underlined **Event Title** visually isolate distinct **Repair Events**
- A **Layout Page** packs one or more **Repair Events** to minimize total sheet count; starting a subsequent event on the current page requires sufficient height for the **Event Title** plus at least one photo to prevent orphan headings
- A multi-page **Repair Event** repeats its full **Event Title** with a continuation suffix on every **Layout Page** it spans
- The **Photo Area** slider dynamically dictates packing dimensions across all **Layout Pages** in a pure automated preview with live feedback
