# AutoLayout (Vehicle Maintenance Photo Formatter)

A tool for organizing truck maintenance photos, packing them onto A4 portrait layouts to minimize page count, and exporting editable presentations for Google Slides.

## Language

**Repair Event**:
A single maintenance occurrence for a vehicle, represented on disk by a folder holding its photos.
_Avoid_: Repair job, work order, maintenance ticket

**Event Title**:
The verbatim name of a Repair Event folder, rendered in PMingLiU (新細明體) font without bold above its photos with automatic text wrapping if needed.
_Avoid_: Folder name, repair caption, section header

**Repair Photo**:
An individual image file belonging to a Repair Event, rendered without a caption while preserving its original aspect ratio, with optional 90-degree rotation.
_Avoid_: Snapshot, receipt image, photo file

**Photo Cluster**:
A tightly packed 2D geometric arrangement of equal-area Repair Photos within a Repair Event on a Layout Page, optimized via skyline bin-packing with 90-degree rotation support and fixed 2mm spacing.
_Avoid_: Photo row, image strip, photo grid

**Layout Page**:
A virtual A4 portrait sheet (210mm × 297mm) that packs one or more atomic Repair Events to minimize total sheet count without headers, footers, or page numbers.
_Avoid_: Slide, document page, sheet

**Photo Area**:
The maximum calculated photo surface area fitting within the user-selected target Layout Page count (ranging from 1 page to the total count of Repair Events), where every Repair Photo is sized to identical area while strictly preserving its original aspect ratio.
_Avoid_: Scale ratio, row height, zoom level, photo size

**Presentation Output**:
The exported A4 portrait `.pptx` file containing all Layout Pages, named `{Folder}_維修照片排版.pptx` for direct editing in Google Slides.
_Avoid_: Slide deck, report file, document export

## Relationships

- A root folder contains multiple **Repair Events** (one per subfolder) or acts as a single **Repair Event** if it contains only photos directly
- Folders within the root directory are initially loaded by natural numerical sorting
- A **Repair Event** contains multiple **Repair Photos** packed into a **Photo Cluster** using 2D rectangle skyline bin-packing with 90-degree rotation evaluation
- All **Repair Photos** maintain the exact same **Photo Area** and original aspect ratio (\(w = \sqrt{A \cdot r}, h = \sqrt{A / r}\) or \(w = \sqrt{A / r}, h = \sqrt{A \cdot r}\) when rotated), capped at maximum printable width (190mm)
- Intra-photo spacing within a **Photo Cluster** is fixed at 2mm, and each cluster is horizontally centered on the **Layout Page**
- An inter-event spacing of 8mm (and 1.5mm title-to-photo spacing) visually isolates distinct **Repair Events** with their non-bold **Event Title**
- Small **Repair Events** (with \(\le 2\) photos fitting within half printable width 92mm) are paired side-by-side in dual-column rows with 6mm horizontal gap to optimize page utilization
- A **Repair Event** is an atomic block that cannot be split across pages unless the event itself cannot fit within a single full A4 page
- When an oversized **Repair Event** spans multiple pages, subsequent pages repeat the **Event Title** with a `(續)` continuation suffix
- **Layout Pages** are packed with atomic **Repair Events** using Best Fit Decreasing (BFD) 1D bin packing to minimize total page count
- The target **Layout Page** count slider dynamically determines the maximum **Photo Area** across all **Layout Pages** in a pure automated preview with live feedback

