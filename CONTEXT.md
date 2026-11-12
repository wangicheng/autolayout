# AutoLayout (Vehicle Maintenance Photo Formatter)

A tool for organizing truck maintenance photos, packing them onto A4 portrait layouts to minimize page count, and exporting editable presentations for Google Slides.

## Language

**Repair Event**:
A single maintenance occurrence for a vehicle, represented on disk by a folder holding its photos.
_Avoid_: Repair job, work order, maintenance ticket

**Repair Vendor**:
The maintenance contractor or repair shop servicing a vehicle (e.g. 鵬興, 志發板台, 福滿電機, 浩正, 昇興水箱, 博學), identified from the standard folder naming convention `[車號]([廠商])[維修項目][里程][日期]` (e.g. `017-Y3(鵬興)更換煞車鼓789315KM 115.10.28`, `KLB-9383(志發板台)子車修理護柵.309936KM 115.10.08`, `KNA-9683(福滿電機)更換高壓冷氣管電線16616KM 115.10.20`), fallback naming patterns, or folder hierarchy. Repair Events are grouped contiguously by Repair Vendor across Layout Pages, and side-by-side pairing is strictly isolated to events within the same Repair Vendor.
_Avoid_: Contractor, shop name, repair company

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
A virtual A4 portrait sheet (210mm × 297mm) that packs one or more atomic Repair Events to minimize total sheet count, displaying a centered page number footer ("X / Y", e.g. "1 / 6") at the bottom.
_Avoid_: Slide, document page, sheet

**Photo Area**:
The maximum calculated photo surface area fitting within the user-selected target Layout Page count (ranging from 1 page to the total count of Repair Events), where every Repair Photo is sized to identical area while strictly preserving its original aspect ratio.
_Avoid_: Scale ratio, row height, zoom level, photo size

**Presentation Output**:
The exported A4 portrait `.pptx` file containing all Layout Pages, named `{Folder}_維修照片排版.pptx` for direct editing in Google Slides.
_Avoid_: Slide deck, report file, document export

**Document Title**:
The single-line heading displayed at the very top of the first Layout Page ($x = 10\text{mm}, y = 10\text{mm}$, width 190mm, height 7.5mm) with 3.5mm spacing before the first Repair Event, defaulting to the root directory name of the loaded photo collection and editable via the UI input, rendered centered in PMingLiU (新細明體) bold font at 16pt with automatic font size downscaling (auto-fit) to guarantee single-line fit without line wraps.
_Avoid_: Header, sheet title, cover title, top caption

## Relationships

- A root folder contains multiple **Repair Events** (one per subfolder) or acts as a single **Repair Event** if it contains only photos directly
- Folders within the root directory are initially loaded by natural numerical sorting
- A **Repair Event** contains multiple **Repair Photos** packed into a **Photo Cluster** using 2D rectangle skyline bin-packing with 90-degree rotation evaluation
- All **Repair Photos** maintain the exact same **Photo Area** and original aspect ratio (\(w = \sqrt{A \cdot r}, h = \sqrt{A / r}\) or \(w = \sqrt{A / r}, h = \sqrt{A \cdot r}\) when rotated), capped at maximum printable width (190mm)
- Intra-photo spacing within a **Photo Cluster** is fixed at 2mm, and each cluster is horizontally centered on the **Layout Page**
- An inter-event spacing of 9mm (and 0.5mm title-to-photo spacing) visually isolates distinct **Repair Events** with their non-bold **Event Title**
- Small **Repair Events** (with \(\le 2\) photos fitting within half printable width 92mm) are paired side-by-side in dual-column rows with 6mm horizontal gap strictly within the same **Repair Vendor** to optimize page utilization without cross-vendor mixing
- A **Repair Event** is an atomic block that cannot be split across pages unless the event itself cannot fit within a single full A4 page
- When an oversized **Repair Event** spans multiple pages, subsequent pages repeat the **Event Title** with a `(續)` continuation suffix
- **Repair Events** are grouped contiguously by **Repair Vendor** across **Layout Pages** without cross-vendor interleaving
- **Layout Pages** are packed with atomic **Repair Events** using Best Fit Decreasing (BFD) 1D bin packing within each vendor's page budget to minimize total page count while keeping vendor photos together
- Every **Layout Page** displays a centered page number footer ("X / Y", e.g. "1 / 6") at the bottom ($y = 289\text{mm}$, height $5\text{mm}$) in PMingLiU (新細明體) font in both interactive preview and **Presentation Output**
- The target **Layout Page** count slider dynamically determines the maximum **Photo Area** across all **Layout Pages** in a pure automated preview with live feedback
- The first **Layout Page** displays an optional **Document Title** at the very top ($y = 10\text{mm}$), shifting the starting vertical coordinate for subsequent events on page 1 down to $y = 21\text{mm}$, while subsequent **Layout Pages** (page 2+) start at $y = 10\text{mm}$

