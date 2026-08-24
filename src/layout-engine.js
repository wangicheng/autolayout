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

export function naturalSort(arr, keyExtractor) {
  if (!keyExtractor) {
    return [...arr].sort(naturalCompare);
  }
  return [...arr].sort((a, b) => collator.compare(String(keyExtractor(a) || ''), String(keyExtractor(b) || '')));
}

export function calculateMaxPhotosPerRow(printableWidthMm, targetHeightMm) {
  // Prevent overcrowding at small scale ratios (e.g. max 5-6 at 40mm, max 3-4 at 85mm)
  return Math.max(2, Math.min(6, Math.floor(printableWidthMm / (targetHeightMm * 0.75))));
}

/**
 * Computes justified Photo Rows for an array of photos in a single Repair Event.
 * 
 * @param {Array<{id: string, name: string, aspectRatio: number, file?: File, blob?: Blob, width?: number, height?: number}>} photos
 * @param {Object} options
 * @param {number} options.printableWidth Usable page width in mm (e.g. 186mm)
 * @param {number} options.photoSpacing Spacing between photos in mm (e.g. 4mm)
 * @param {number} options.scaleRatio Target row height in mm (40mm-85mm)
 * @param {number} [options.maxPhotosPerRow] Maximum photos allowed per row guardrail
 * @returns {Array<{photos: Array, heightMm: number, isJustified: boolean}>}
 */
export function computePhotoRows(photos, options = {}) {
  const printableWidth = options.printableWidth ?? (PAGE_WIDTH_MM - (DEFAULT_MARGIN_MM * 2));
  const photoSpacing = options.photoSpacing ?? DEFAULT_PHOTO_SPACING_MM;
  const scaleRatio = options.scaleRatio ?? DEFAULT_SCALE_RATIO_MM;
  const maxPhotosPerRow = options.maxPhotosPerRow ?? calculateMaxPhotosPerRow(printableWidth, scaleRatio);

  if (!photos || photos.length === 0) {
    return [];
  }

  const rows = [];
  let photoIndex = 0;
  const totalPhotos = photos.length;

  while (photoIndex < totalPhotos) {
    const remainingCount = totalPhotos - photoIndex;
    const maxCandidateCount = Math.min(remainingCount, maxPhotosPerRow);

    let optimalCount = 1;
    let optimalHeight = 0;
    let minDifferenceFromTarget = Infinity;
    let isFullRow = false;

    // Check candidate row sizes count = 1..maxCandidateCount
    for (let count = 1; count <= maxCandidateCount; count++) {
      const candidatePhotos = photos.slice(photoIndex, photoIndex + count);
      const sumAspectRatio = candidatePhotos.reduce((sum, p) => sum + (p.aspectRatio || 1.333), 0);
      const totalRowSpacing = (count - 1) * photoSpacing;
      const justifiedHeight = (printableWidth - totalRowSpacing) / sumAspectRatio;

      const difference = Math.abs(justifiedHeight - scaleRatio);

      // If this is the trailing chunk at end of event
      if (photoIndex + count === totalPhotos) {
        if (justifiedHeight <= scaleRatio * 1.25) {
          if (difference < minDifferenceFromTarget) {
            minDifferenceFromTarget = difference;
            optimalCount = count;
            optimalHeight = justifiedHeight;
            isFullRow = true;
          }
        }
      } else {
        if (difference < minDifferenceFromTarget) {
          minDifferenceFromTarget = difference;
          optimalCount = count;
          optimalHeight = justifiedHeight;
          isFullRow = true;
        }
        // When justified height drops below target height, the row is full
        if (justifiedHeight <= scaleRatio) {
          break;
        }
      }
    }

    const isTrailingRow = (photoIndex + optimalCount === totalPhotos) && (optimalHeight > scaleRatio * 1.25 || !isFullRow);
    const selectedPhotos = photos.slice(photoIndex, photoIndex + optimalCount);

    if (isTrailingRow) {
      // Trailing photos cap at target row height without overstretching
      const trailingRowHeight = scaleRatio;
      const rowPhotos = selectedPhotos.map(photo => {
        const ar = photo.aspectRatio || 1.333;
        return {
          ...photo,
          heightMm: trailingRowHeight,
          widthMm: trailingRowHeight * ar
        };
      });

      rows.push({
        photos: rowPhotos,
        heightMm: trailingRowHeight,
        isJustified: false
      });
    } else {
      // Justified row: all photos share equal height optimalHeight, stretched to fill printableWidth
      const rowPhotos = selectedPhotos.map(photo => {
        const ar = photo.aspectRatio || 1.333;
        return {
          ...photo,
          heightMm: optimalHeight,
          widthMm: optimalHeight * ar
        };
      });

      rows.push({
        photos: rowPhotos,
        heightMm: optimalHeight,
        isJustified: true
      });
    }

    photoIndex += optimalCount;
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
  const maxPhotosPerRow = options.maxPhotosPerRow ?? calculateMaxPhotosPerRow(pageWidthMm - 2 * marginMm, scaleRatio);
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
  let currentPageItems = []; // Array of { type, heightMm, spacingBeforeMm, data, isContinuation, eventTitle, text }
  let currentUsedHeight = 0;

  function finalizePage() {
    if (currentPageItems.length === 0) return;

    const totalHeight = currentUsedHeight;
    const isOverflowing = totalHeight > printableHeight;
    const canCompress = isOverflowing && totalHeight <= printableHeight * (1 + compressionTolerance + 0.001);

    // When adaptive compression is applied:
    // Compress vertical spacing first, and scale row heights vertically while preserving full justified width.
    let verticalScaleFactor = 1.0;
    if (canCompress) {
      verticalScaleFactor = printableHeight / totalHeight;
    }

    let currentY = marginMm;
    const elements = [];

    for (const item of currentPageItems) {
      const scaledSpacing = item.spacingBeforeMm * verticalScaleFactor;
      const scaledHeight = item.heightMm * verticalScaleFactor;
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

        // If justified, photos fill printable width exactly.
        // If trailing, photos use their width based on height and aspect ratio.
        for (let pIdx = 0; pIdx < row.photos.length; pIdx++) {
          const photo = row.photos[pIdx];
          const photoWidth = photo.widthMm; // Maintain full horizontal width for justified rows

          elements.push({
            ...photo,
            type: 'photo',
            xMm: currentX,
            yMm: currentY,
            widthMm: photoWidth,
            heightMm: scaledHeight,
            rowHeightMm: scaledHeight,
            isJustified: row.isJustified
          });

          currentX += photoWidth + photoSpacing;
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

    let eventHasStarted = false;

    for (let rowIndex = 0; rowIndex < evt.rows.length; rowIndex++) {
      const row = evt.rows[rowIndex];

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

        const requiredHeight = spacingBeforeTitle + titleHeightMm + spacingBeforeRow + row.heightMm;

        if (currentUsedHeight + requiredHeight <= printableHeight * (1 + compressionTolerance)) {
          currentPageItems.push(titleItem);
          currentUsedHeight += spacingBeforeTitle + titleHeightMm;

          currentPageItems.push(rowItem);
          currentUsedHeight += spacingBeforeRow + row.heightMm;
          eventHasStarted = true;
        } else {
          if (currentPageItems.length > 0) {
            finalizePage();
          }
          const freshTitleItem = { ...titleItem, spacingBeforeMm: 0 };
          currentPageItems.push(freshTitleItem);
          currentUsedHeight += titleHeightMm;

          currentPageItems.push(rowItem);
          currentUsedHeight += spacingBeforeRow + row.heightMm;
          eventHasStarted = true;
        }
      } else {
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
          finalizePage();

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

  finalizePage();
  return pages;
}
