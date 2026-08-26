# Spec: 2-Column Side-by-Side Pairing for Small Repair Events

## Problem Statement

When vehicle repair documentation contains multiple small **Repair Events** with only 1 or 2 **Repair Photos** (e.g., replacing light bulbs, wiper blades, tire valves), rendering every event across the entire 190mm printable width creates substantial horizontal white space. Stacking these small events vertically rapidly consumes the 277mm vertical page height, generating unnecessary extra **Layout Pages** in the **Presentation Output** and inflating sheet counts.

## Solution

Implement Strategy A (2-Column Row Pairing) in the layout engine:
- Identify small **Repair Events** whose **Photo Cluster** and **Event Title** can fit within a half-width column ($92\text{mm}$).
- Pair consecutive small **Repair Events** side-by-side into a dual-column row with a $6\text{mm}$ inter-column spacing (Left column: $x=10\text{mm}$, Right column: $x=108\text{mm}$).
- Treat the combined paired row as a single atomic unit with height $\max(H_{\text{left}}, H_{\text{right}})$ during 1D BFD bin packing across **Layout Pages**.
- Automatically wrap **Event Titles** within the $92\text{mm}$ column constraint and maintain isolated vertical and horizontal clearances.

## User Stories

1. As a fleet administrator, I want two single-photo **Repair Events** to be displayed side-by-side on the same **Layout Page**, so that they occupy only one row of vertical height instead of two.
2. As a fleet administrator, I want a 1-photo **Repair Event** and a 2-photo **Repair Event** to be paired side-by-side when both fit within $92\text{mm}$ width, so that total **Layout Page** count is minimized.
3. As a report reader, I want each paired **Repair Event** to clearly display its own **Event Title** directly above its own **Repair Photos**, so that the relationship between titles and photos remains unambiguous.
4. As a report reader, I want a $6\text{mm}$ horizontal gap between side-by-side **Repair Events**, so that the two repair items are visually distinct and do not bleed together.
5. As a fleet administrator, I want long **Event Titles** in a half-width column to automatically wrap to multiple lines without overlapping photos underneath, so that all repair details remain legible.
6. As a fleet administrator, I want large **Repair Events** (with many photos or cluster width exceeding $92\text{mm}$) to remain full-width ($190\text{mm}$), so that complex repairs have ample space.
7. As a fleet administrator, when there is an odd number of small **Repair Events**, I want the remaining unpaired small event to render cleanly without layout corruption or overlapping other items.
8. As a user adjusting the **Photo Area** slider, I want the side-by-side pairing to dynamically re-evaluate whether events fit within $92\text{mm}$, so that changing photo sizes never causes photos to exceed column boundaries.
9. As a user exporting to Google Slides, I want all side-by-side **Repair Events** to export to the **Presentation Output** (`.pptx`) with exact coordinates, so that the slides match the web preview identically.
10. As a developer, I want paired rows to be treated as atomic units in 1D BFD bin packing, so that paired events never split across page boundaries.

## Implementation Decisions

1. **Column Geometry & Dimensions**:
   - Printable page width: $190\text{mm}$ ($210\text{mm} - 2 \times 10\text{mm}$ margin).
   - Inter-event spacing (both horizontal column gap and vertical row gap): $6\text{mm}$.
   - Half-column width: $(190\text{mm} - 6\text{mm}) / 2 = 92\text{mm}$.
   - Left column X origin: $10\text{mm}$; Right column X origin: $108\text{mm}$.

2. **Half-Width Candidate Qualification**:
   - A **Repair Event** qualifies as a half-width candidate if its **Repair Photos** pack into a **Photo Cluster** with width $\le 92\text{mm}$ and its photo count is $\le 2$ (or packing at max width $92\text{mm}$ succeeds within single-page height constraints).

3. **Pairing & Block Assembly**:
   - Eligible small **Repair Events** are grouped in pairs of two.
   - For a pair $(E_{\text{left}}, E_{\text{right}})$:
     - Left event title & cluster are offset to $X = 10\text{mm}$, with width constrained to $92\text{mm}$.
     - Right event title & cluster are offset to $X = 108\text{mm}$, with width constrained to $92\text{mm}$.
     - Combined total block height is $H_{\text{block}} = \max(H_{\text{left}}, H_{\text{right}})$.
   - Unpaired small events (e.g. odd count) render in the left column ($92\text{mm}$) or centered as a standalone block.

4. **Title Sizing & Wrapping**:
   - `estimateTitleHeight` is evaluated with `printableWidthMm = 92` for half-width events to accurately allocate vertical space for wrapped lines.

5. **Pagination & Presentation Output Pipeline**:
   - Paired blocks and full-width atomic blocks are passed into the existing Best Fit Decreasing (BFD) 1D bin packing algorithm.
   - `buildPresentationData` and `exportPptx` require zero structural changes because they operate purely on absolute item coordinates `(x, y, width, height)`.

## Testing Decisions

- **Testing Seam**: The top-level `computeLayout(repairEvents, options)` function is the primary test seam for all layout, pairing, geometry, collision, and pagination behaviors.
- **Test Criteria**:
  - Test external behavior: verify item coordinates `(x, y, width, height)` for left and right columns ($X \in [10, 102]$ for left, $X \in [108, 200]$ for right).
  - Verify zero bounding-box collisions between left-column items and right-column items.
  - Verify that pairing reduces total page count on fixtures with multiple 1-photo and 2-photo events.
  - Verify title text wrapping calculation when title width is $92\text{mm}$.
  - Verify PPTX export receives valid slide shapes matching the computed layout.

## Out of Scope

- 3-column or 4-column packing (A4 portrait width is too narrow for legible titles and photos across 3+ columns).
- Manual drag-and-drop column positioning.
- Merging multiple distinct **Repair Events** under a shared **Event Title**.

## Further Notes

- Maintains 100% compliance with zero-build single HTML architecture (ADR 0001, ADR 0003) and equal photo area packing (ADR 0004).
