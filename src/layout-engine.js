/**
 * Layout Engine for Vehicle Maintenance Photo Formatter (Mom Tool)
 * Implements equal-area 2D rectangle bin-packing, multi-event page packing,
 * continuation titles, orphan heading prevention, and natural numerical sorting.
 */

/**
 * Natural numerical sort for strings (e.g. folder names)
 * @param {Array<string|Object>} items
 * @param {Function} [keySelector]
 * @returns {Array<string|Object>}
 */
export function naturalSort(items, keySelector = (x) => x) {
  const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
  return [...items].sort((a, b) => collator.compare(keySelector(a), keySelector(b)));
}

/**
 * Calculates photo width and height in mm based on equal target area and aspect ratio.
 * Formula: w = sqrt(A * r), h = sqrt(A / r)
 * Capped at maxPrintableWidth.
 * @param {number} widthPx
 * @param {number} heightPx
 * @param {number} targetAreaMm2
 * @param {number} maxPrintableWidthMm
 * @returns {{ w: number, h: number }}
 */
export function calculatePhotoDimensions(widthPx, heightPx, targetAreaMm2, maxPrintableWidthMm = 190) {
  const r = (widthPx && heightPx) ? (widthPx / heightPx) : 1;
  let w = Math.sqrt(targetAreaMm2 * r);
  let h = Math.sqrt(targetAreaMm2 / r);

  if (w > maxPrintableWidthMm) {
    w = maxPrintableWidthMm;
    h = maxPrintableWidthMm / r;
  }

  return { w, h, aspectRatio: r };
}

/**
 * Packs photos into horizontal shelves (rows) within the printable width using 2D bin-packing.
 * @param {Array} photos - photos with calculated { w, h }
 * @param {number} maxPrintableWidthMm
 * @param {number} photoSpacingMm
 * @returns {Array<{ photos: Array, shelfWidth: number, shelfHeight: number }>}
 */
export function packPhotoShelves(photos, maxPrintableWidthMm = 190, photoSpacingMm = 2) {
  const shelves = [];
  let currentShelf = [];
  let currentShelfWidth = 0;

  for (const photo of photos) {
    const neededWidth = currentShelf.length === 0 ? photo.w : currentShelfWidth + photoSpacingMm + photo.w;
    // Allow slight floating point tolerance (0.01mm)
    if (neededWidth <= maxPrintableWidthMm + 0.01 || currentShelf.length === 0) {
      currentShelf.push(photo);
      currentShelfWidth = neededWidth;
    } else {
      // Finish current shelf
      const shelfHeight = Math.max(...currentShelf.map(p => p.h));
      shelves.push({
        photos: currentShelf,
        shelfWidth: currentShelfWidth,
        shelfHeight
      });
      // Start new shelf
      currentShelf = [photo];
      currentShelfWidth = photo.w;
    }
  }

  if (currentShelf.length > 0) {
    const shelfHeight = Math.max(...currentShelf.map(p => p.h));
    shelves.push({
      photos: currentShelf,
      shelfWidth: currentShelfWidth,
      shelfHeight
    });
  }

  return shelves;
}

/**
 * Computes layout pages for a list of Repair Events.
 * @param {Array<{ title: string, photos: Array<{ id: string, name: string, width: number, height: number }> }>} repairEvents
 * @param {Object} [options]
 * @returns {Array<LayoutPage>}
 */
export function computeLayout(repairEvents, options = {}) {
  const {
    photoAreaCm2 = 45,
    photoAreaMm2 = photoAreaCm2 * 100,
    pageWidthMm = 210,
    pageHeightMm = 297,
    marginMm = 10,
    photoSpacingMm = 2,
    interEventSpacingMm = 6,
    titleHeightMm = 8,
    titleSpacingMm = 2
  } = options;

  const printableWidth = pageWidthMm - 2 * marginMm; // 190mm
  const printableHeight = pageHeightMm - 2 * marginMm; // 277mm
  const yMin = marginMm; // 10mm
  const yMax = pageHeightMm - marginMm; // 287mm

  // Sort events by natural numerical sorting
  const sortedEvents = naturalSort(repairEvents, e => e.title);

  const pages = [];

  function createNewPage() {
    const pageIndex = pages.length;
    const newPage = {
      pageIndex,
      widthMm: pageWidthMm,
      heightMm: pageHeightMm,
      marginMm,
      items: []
    };
    pages.push(newPage);
    return newPage;
  }

  let currentPage = null;
  let currentY = yMin;

  for (const event of sortedEvents) {
    // 1. Calculate photo dimensions
    const sizedPhotos = (event.photos || []).map(p => {
      const { w, h, aspectRatio } = calculatePhotoDimensions(p.width, p.height, photoAreaMm2, printableWidth);
      return {
        ...p,
        w,
        h,
        aspectRatio
      };
    });

    // 2. Pack photos into shelves
    const shelves = packPhotoShelves(sizedPhotos, printableWidth, photoSpacingMm);
    const firstShelfHeight = shelves.length > 0 ? shelves[0].shelfHeight : 0;

    // 3. Determine if we need a new page before starting this event
    if (!currentPage) {
      currentPage = createNewPage();
      currentY = yMin;
    } else {
      // Check orphan heading prevention:
      // Must have room for: interEventSpacing + titleHeight + titleSpacing + (firstShelfHeight if photos exist)
      const requiredSpace = interEventSpacingMm + titleHeightMm + titleSpacingMm + firstShelfHeight;
      if (currentY + requiredSpace > yMax) {
        currentPage = createNewPage();
        currentY = yMin;
      } else {
        currentY += interEventSpacingMm;
      }
    }

    // 4. Place initial Event Title
    currentPage.items.push({
      type: 'title',
      text: event.title,
      x: marginMm,
      y: currentY,
      width: printableWidth,
      height: titleHeightMm,
      isContinuation: false,
      eventTitle: event.title
    });
    currentY += titleHeightMm + titleSpacingMm;

    // 5. Place shelves
    for (let sIdx = 0; sIdx < shelves.length; sIdx++) {
      const shelf = shelves[sIdx];

      // Check if shelf fits on current page
      if (currentY + shelf.shelfHeight > yMax && currentY > yMin + titleHeightMm + titleSpacingMm) {
        // Shelf does not fit and page already has content -> Page break
        currentPage = createNewPage();
        currentY = yMin;

        // Add continuation title
        currentPage.items.push({
          type: 'title',
          text: `${event.title} (續)`,
          x: marginMm,
          y: currentY,
          width: printableWidth,
          height: titleHeightMm,
          isContinuation: true,
          eventTitle: event.title
        });
        currentY += titleHeightMm + titleSpacingMm;
      }

      // Horizontal centering of the shelf on the page
      const rowLeft = marginMm + (printableWidth - shelf.shelfWidth) / 2;
      let photoX = rowLeft;

      for (const photo of shelf.photos) {
        // Vertically center photo within the shelf height
        const photoY = currentY + (shelf.shelfHeight - photo.h) / 2;

        currentPage.items.push({
          type: 'photo',
          photoId: photo.id,
          name: photo.name,
          x: photoX,
          y: photoY,
          width: photo.w,
          height: photo.h,
          eventTitle: event.title
        });

        photoX += photo.w + photoSpacingMm;
      }

      currentY += shelf.shelfHeight + photoSpacingMm;
    }
  }

  return pages;
}
