/**
 * Vehicle Maintenance Photo Formatter (Mom Tool) - Layout & Sorting Engine
 * Pure modular implementation supporting zero-build in-browser execution and Node.js testing.
 */

export const PAGE_WIDTH_MM = 210;
export const PAGE_HEIGHT_MM = 297;
export const DEFAULT_MARGIN_MM = 12;
export const DEFAULT_SCALE_RATIO_MM = 55;
export const MIN_SCALE_RATIO_MM = 40;
export const MAX_SCALE_RATIO_MM = 85;
export const DEFAULT_PHOTO_SPACING_MM = 4;
export const DEFAULT_INTRA_EVENT_SPACING_MM = 4;
export const DEFAULT_INTER_EVENT_SPACING_MM = 10;
export const DEFAULT_TITLE_HEIGHT_MM = 11;
export const DEFAULT_COMPRESSION_TOLERANCE = 0.10; // Up to ~10% adaptive compression

/**
 * Natural numerical sorting comparator
 */
const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

export function naturalCompare(a, b) {
  return collator.compare(String(a || ''), String(b || ''));
}

export function naturalSort(arr, keyFn) {
  if (!keyFn) {
    return [...arr].sort(naturalCompare);
  }
  return [...arr].sort((a, b) => collator.compare(String(keyFn(a) || ''), String(keyFn(b) || '')));
}

/**
 * Computes justified Photo Rows for an array of photos in a single Repair Event.
 * 
 * @param {Array<{id: string, name: string, aspectRatio: number, file?: File, blob?: Blob, width?: number, height?: number}>} photos
 * @param {Object} options
 * @param {number} options.printableWidth Usable page width in mm (e.g. 186mm)
 * @param {number} options.photoSpacing Spacing between photos in mm (e.g. 4mm)
 * @param {number} options.scaleRatio Target row height in mm (40mm-85mm)
 * @param {number} [options.maxPhotosPerRow=4] Maximum photos allowed per row guardrail
 * @returns {Array<{photos: Array, heightMm: number, isJustified: boolean}>}
 */
export function computePhotoRows(photos, options) {
  const printableWidth = options.printableWidth ?? (PAGE_WIDTH_MM - (DEFAULT_MARGIN_MM * 2));
  const photoSpacing = options.photoSpacing ?? DEFAULT_PHOTO_SPACING_MM;
  const scaleRatio = options.scaleRatio ?? DEFAULT_SCALE_RATIO_MM;
  const maxPhotosPerRow = options.maxPhotosPerRow ?? 4;

  if (!photos || photos.length === 0) {
    return [];
  }

  const rows = [];
  let i = 0;
  const n = photos.length;

  while (i < n) {
    const remaining = n - i;
    const maxK = Math.min(remaining, maxPhotosPerRow);

    let bestK = 1;
    let bestHeight = 0;
    let bestDiff = Infinity;
    let isFullRow = false;

    // Check candidate row sizes k = 1..maxK
    for (let k = 1; k <= maxK; k++) {
      const candidatePhotos = photos.slice(i, i + k);
      const sumAspect = candidatePhotos.reduce((sum, p) => sum + (p.aspectRatio || 1.333), 0);
      const totalSpacing = (k - 1) * photoSpacing;
      const justifiedHeight = (printableWidth - totalSpacing) / sumAspect;

      const diff = Math.abs(justifiedHeight - scaleRatio);

      // If this is the trailing row (i + k === n), check if it makes sense to justify or cap
      if (i + k === n) {
        // If justifiedHeight is close to target or smaller, it can be a full justified row
        if (justifiedHeight <= scaleRatio * 1.25) {
          if (diff < bestDiff) {
            bestDiff = diff;
            bestK = k;
            bestHeight = justifiedHeight;
            isFullRow = true;
          }
        }
      } else {
        if (diff < bestDiff) {
          bestDiff = diff;
          bestK = k;
          bestHeight = justifiedHeight;
          isFullRow = true;
        }
        // If height dropped below target, this row is full
        if (justifiedHeight <= scaleRatio) {
          break;
        }
      }
    }

    // Trailing row check: if at the end and bestHeight is excessively large or row is not full
    const isTrailing = (i + bestK === n) && (bestHeight > scaleRatio * 1.25 || !isFullRow);

    const slicePhotos = photos.slice(i, i + bestK);

    if (isTrailing) {
      // Trailing photos cap at target row height without overstretching
      const trailingHeight = scaleRatio;
      const rowPhotos = slicePhotos.map(p => {
        const ar = p.aspectRatio || 1.333;
        return {
          ...p,
          heightMm: trailingHeight,
          widthMm: trailingHeight * ar
        };
      });

      rows.push({
        photos: rowPhotos,
        heightMm: trailingHeight,
        isJustified: false
      });
    } else {
      // Justified row: all photos share equal height bestHeight, stretched to printableWidth
      const rowPhotos = slicePhotos.map(p => {
        const ar = p.aspectRatio || 1.333;
        return {
          ...p,
          heightMm: bestHeight,
          widthMm: bestHeight * ar
        };
      });

      rows.push({
        photos: rowPhotos,
        heightMm: bestHeight,
        isJustified: true
      });
    }

    i += bestK;
  }

  return rows;
}

/**
 * Computes full Layout Pages across multiple Repair Events with natural sorting,
 * inter/intra event spacing, underlined Event Titles, continuation headers,
 * and adaptive compression.
 * 
 * @param {Array<{title: string, photos: Array}>} events
 * @param {Object} [options]
 * @returns {Array<LayoutPage>}
 */
export function computeLayoutPages(events, options = {}) {
  const pageWidthMm = options.pageWidthMm ?? PAGE_WIDTH_MM;
  const pageHeightMm = options.pageHeightMm ?? PAGE_HEIGHT_MM;
  const marginMm = options.marginMm ?? DEFAULT_MARGIN_MM;
  const scaleRatio = options.scaleRatio ?? DEFAULT_SCALE_RATIO_MM;
  const photoSpacing = options.photoSpacing ?? DEFAULT_PHOTO_SPACING_MM;
  const intraEventSpacing = options.intraEventSpacing ?? DEFAULT_INTRA_EVENT_SPACING_MM;
  const interEventSpacing = options.interEventSpacing ?? DEFAULT_INTER_EVENT_SPACING_MM;
  const titleHeightMm = options.titleHeightMm ?? DEFAULT_TITLE_HEIGHT_MM;
  const maxPhotosPerRow = options.maxPhotosPerRow ?? 4;
  const compressionTolerance = options.compressionTolerance ?? DEFAULT_COMPRESSION_TOLERANCE;

  const printableWidth = pageWidthMm - (marginMm * 2);
  const printableHeight = pageHeightMm - (marginMm * 2);

  if (!events || events.length === 0) {
    return [];
  }

  // Sort events naturally
  const sortedEvents = naturalSort(events, e => e.title);

  // Prepare all items (Titles and Rows) per event
  const eventPlan = sortedEvents.map(evt => {
    // Natural sort photos within event
    const sortedPhotos = naturalSort(evt.photos || [], p => p.name || p.id);
    const rows = computePhotoRows(sortedPhotos, {
      printableWidth,
      photoSpacing,
      scaleRatio,
      maxPhotosPerRow
    });
    return {
      title: evt.title,
      rows
    };
  });

  const pages = [];
  let currentPageItems = []; // Array of { type, heightMm, spacingBeforeMm, data, isContinuation }
  let currentUsedHeight = 0;

  function finalizePage() {
    if (currentPageItems.length === 0) return;

    // Calculate actual total height
    const totalHeight = currentUsedHeight;
    const needsCompression = totalHeight > printableHeight && totalHeight <= printableHeight * (1 + compressionTolerance + 0.001);
    const scaleFactor = needsCompression ? (printableHeight / totalHeight) : 1.0;

    // Build placed elements with exact millimeter coordinates
    let currentY = marginMm;
    const elements = [];

    for (const item of currentPageItems) {
      const scaledSpacing = item.spacingBeforeMm * scaleFactor;
      const scaledHeight = item.heightMm * scaleFactor;
      currentY += scaledSpacing;

      if (item.type === 'title') {
        elements.push({
          type: 'title',
          text: item.text,
          eventTitle: item.eventTitle,
          isContinuation: item.isContinuation,
          xMm: marginMm,
          yMm: currentY,
          widthMm: printableWidth,
          heightMm: scaledHeight,
          fontSizePt: 15
        });
      } else if (item.type === 'row') {
        const row = item.data;
        let currentX = marginMm;
        const rowPhotos = [];

        // If row height is scaled by compression, adjust photo dimensions proportionally
        for (let pIdx = 0; pIdx < row.photos.length; pIdx++) {
          const photo = row.photos[pIdx];
          const photoWidth = photo.widthMm * scaleFactor;
          const photoHeight = photo.heightMm * scaleFactor;

          const photoElement = {
            ...photo,
            type: 'photo',
            xMm: currentX,
            yMm: currentY,
            widthMm: photoWidth,
            heightMm: photoHeight,
            rowHeightMm: scaledHeight,
            isJustified: row.isJustified
          };
          rowPhotos.push(photoElement);
          elements.push(photoElement);

          currentX += photoWidth + (photoSpacing * scaleFactor);
        }
      }

      currentY += scaledHeight;
    }

    pages.push({
      pageNumber: pages.length + 1,
      pageWidthMm,
      pageHeightMm,
      marginMm,
      printableWidth,
      printableHeight,
      elements
    });

    currentPageItems = [];
    currentUsedHeight = 0;
  }

  for (const evt of eventPlan) {
    if (!evt.rows || evt.rows.length === 0) continue;

    let isFirstRowOfEvent = true;
    let eventHasStarted = false;

    for (let rIdx = 0; rIdx < evt.rows.length; rIdx++) {
      const row = evt.rows[rIdx];

      // If event has not started yet on this or previous page, we need to place the primary Event Title
      if (!eventHasStarted) {
        const spacingBeforeTitle = currentPageItems.length === 0 ? 0 : interEventSpacing;
        const titleItem = {
          type: 'title',
          text: evt.title,
          eventTitle: evt.title,
          isContinuation: false,
          heightMm: titleHeightMm,
          spacingBeforeMm: spacingBeforeTitle
        };

        const spacingBeforeRow = intraEventSpacing;
        const rowItem = {
          type: 'row',
          data: row,
          heightMm: row.heightMm,
          spacingBeforeMm: spacingBeforeRow
        };

        // We want at least Title + 1st Row together
        const requiredHeight = spacingBeforeTitle + titleHeightMm + spacingBeforeRow + row.heightMm;

        // Check if Title + Row fit on current page
        if (currentUsedHeight + requiredHeight <= printableHeight * (1 + compressionTolerance)) {
          // Fits on current page
          currentPageItems.push(titleItem);
          currentUsedHeight += spacingBeforeTitle + titleHeightMm;

          currentPageItems.push(rowItem);
          currentUsedHeight += spacingBeforeRow + row.heightMm;
          eventHasStarted = true;
          isFirstRowOfEvent = false;
        } else {
          // Break to fresh page
          if (currentPageItems.length > 0) {
            finalizePage();
          }
          // On fresh page
          const freshTitleItem = {
            ...titleItem,
            spacingBeforeMm: 0
          };
          currentPageItems.push(freshTitleItem);
          currentUsedHeight += titleHeightMm;

          currentPageItems.push(rowItem);
          currentUsedHeight += spacingBeforeRow + row.heightMm;
          eventHasStarted = true;
          isFirstRowOfEvent = false;
        }
      } else {
        // Event has already started. We want to add the subsequent row
        const spacingBeforeRow = intraEventSpacing;
        const neededHeight = spacingBeforeRow + row.heightMm;

        if (currentUsedHeight + neededHeight <= printableHeight * (1 + compressionTolerance)) {
          currentPageItems.push({
            type: 'row',
            data: row,
            heightMm: row.heightMm,
            spacingBeforeMm: spacingBeforeRow
          });
          currentUsedHeight += neededHeight;
        } else {
          // Break to fresh page and add continuation title
          finalizePage();

          // On new page, add continuation title
          const continuationTitleItem = {
            type: 'title',
            text: `${evt.title} (續)`,
            eventTitle: evt.title,
            isContinuation: true,
            heightMm: titleHeightMm,
            spacingBeforeMm: 0
          };
          currentPageItems.push(continuationTitleItem);
          currentUsedHeight += titleHeightMm;

          // Add this row
          currentPageItems.push({
            type: 'row',
            data: row,
            heightMm: row.heightMm,
            spacingBeforeMm: intraEventSpacing
          });
          currentUsedHeight += intraEventSpacing + row.heightMm;
        }
      }
    }
  }

  // Finalize any remaining items on last page
  finalizePage();

  return pages;
}
