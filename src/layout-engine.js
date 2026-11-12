/**
 * Layout Engine for AutoLayout (Vehicle Maintenance Photo Formatter)
 * Implements 3-Phase Pipeline:
 * Phase 1: Photo Geometry & Title Sizing
 * Phase 2: Intra-Event 2D Strip Packing (Skyline Heuristic + 90-degree Rotation)
 * Phase 3: Oversized Event Splitting & Pagination via BFD 1D Bin Packing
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
 * Formula: w0 = sqrt(A * r), h0 = sqrt(A / r)
 * @param {number} widthPx
 * @param {number} heightPx
 * @param {number} targetAreaMm2
 * @param {number} maxPrintableWidthMm
 * @returns {{ w0: number, h0: number, w90: number, h90: number, aspectRatio: number }}
 */
export function calculatePhotoDimensions(widthPx, heightPx, targetAreaMm2, maxPrintableWidthMm = 190) {
  const r = (widthPx && heightPx) ? (widthPx / heightPx) : (4 / 3);
  let w0 = Math.sqrt(targetAreaMm2 * r);
  let h0 = Math.sqrt(targetAreaMm2 / r);

  if (w0 > maxPrintableWidthMm) {
    w0 = maxPrintableWidthMm;
    h0 = maxPrintableWidthMm / r;
  }
  let w90 = h0;
  let h90 = w0;
  if (w90 > maxPrintableWidthMm) {
    w90 = maxPrintableWidthMm;
    h90 = maxPrintableWidthMm * r;
  }

  return { w0, h0, w90, h90, w: w0, h: h0, aspectRatio: r };
}

/**
 * Estimates title rendering height in mm with automatic text wrapping support.
 * @param {string} titleText
 * @param {number} [printableWidthMm=190]
 * @param {number} [fontSizePt=15]
 * @returns {number}
 */
export function estimateTitleHeight(titleText, printableWidthMm = 190, fontSizePt = 15) {
  if (!titleText) return 7.5;
  const singleLineHeightMm = 7.5;
  const lines = String(titleText).split('\n');
  let totalLines = 0;

  const measureLineWidth = (text) => {
    if (!text) return 0;
    if (typeof document !== 'undefined' && document.createElement) {
      if (!estimateTitleHeight._ctx) {
        const canvas = document.createElement('canvas');
        estimateTitleHeight._ctx = canvas.getContext('2d');
      }
      const ctx = estimateTitleHeight._ctx;
      const pxSize = Math.round(fontSizePt * (96 / 72));
      ctx.font = `${pxSize}px "PMingLiU", "新細明體", "MingLiU", "細明體", serif`;
      const metrics = ctx.measureText(text);
      return metrics.width * (25.4 / 96);
    } else {
      const em = fontSizePt * (25.4 / 72);
      let width = 0;
      for (const char of text) {
        if (/[\u4e00-\u9fa5\u3000-\u303f\uff00-\uffef]/.test(char)) {
          width += em * 1.0;
        } else if (/[A-Z%#@&WMwm]/.test(char)) {
          width += em * 0.65;
        } else if (/[ijl1!|:;.,'"()\[\]{}\\/ -]/.test(char)) {
          width += em * 0.30;
        } else {
          width += em * 0.50;
        }
      }
      return width;
    }
  };

  for (const line of lines) {
    const textWidthMm = measureLineWidth(line);
    const wrappedLines = Math.max(1, Math.ceil((textWidthMm - 0.5) / printableWidthMm));
    totalLines += wrappedLines;
  }

  return Math.max(7.5, totalLines * singleLineHeightMm);
}

/**
 * Calculates auto-fit font size for document title to guarantee single-line fit within printable width.
 * Defaults to 16pt bold PMingLiU. If measured width exceeds printableWidthMm, scales down proportionally.
 * @param {string} titleText
 * @param {number} [printableWidthMm=190]
 * @param {number} [baseFontSizePt=16]
 * @returns {number}
 */
export function calculateDocTitleFontSize(titleText, printableWidthMm = 190, baseFontSizePt = 16) {
  if (!titleText) return baseFontSizePt;
  const cleanText = String(titleText).replace(/[\r\n]+/g, ' ').trim();
  if (!cleanText) return baseFontSizePt;

  const measureWidth = (text, fontSizePt) => {
    if (typeof document !== 'undefined' && document.createElement) {
      if (!calculateDocTitleFontSize._ctx) {
        const canvas = document.createElement('canvas');
        calculateDocTitleFontSize._ctx = canvas.getContext('2d');
      }
      const ctx = calculateDocTitleFontSize._ctx;
      const pxSize = Math.round(fontSizePt * (96 / 72));
      ctx.font = `bold ${pxSize}px "PMingLiU", "新細明體", "MingLiU", "細明體", serif`;
      const metrics = ctx.measureText(text);
      return metrics.width * (25.4 / 96);
    } else {
      const em = fontSizePt * (25.4 / 72);
      let width = 0;
      for (const char of text) {
        if (/[\u4e00-\u9fa5\u3000-\u303f\uff00-\uffef]/.test(char)) {
          width += em * 1.0;
        } else if (/[A-Z%#@&WMwm]/.test(char)) {
          width += em * 0.65;
        } else if (/[ijl1!|:;.,'"()\[\]{}\\/ -]/.test(char)) {
          width += em * 0.30;
        } else {
          width += em * 0.50;
        }
      }
      return width;
    }
  };

  const textWidthMm = measureWidth(cleanText, baseFontSizePt);
  if (textWidthMm <= printableWidthMm) {
    return baseFontSizePt;
  }

  const targetWidth = printableWidthMm * 0.98;
  const scaledSize = baseFontSizePt * (targetWidth / textWidthMm);
  return Math.max(8, Math.round(scaledSize * 10) / 10);
}

/**
 * Phase 2: Intra-Event 2D Strip Packing (Skyline Heuristic + 90-degree Rotation)
 * @param {Array} photos - array of photos with { w0, h0, w90, h90 }
 * @param {number} maxWidthMm - maximum allowed width
 * @param {number} [maxHeightMm=Infinity] - maximum allowed height
 * @param {number} [photoSpacingMm=2] - spacing between photos
 * @returns {{ placedPhotos: Array, unplacedPhotos: Array, clusterWidth: number, clusterHeight: number, xOffset: number }}
 */
export function packEventPhotos(photos, maxWidthMm = 190, maxHeightMm = Infinity, photoSpacingMm = 2) {
  if (!photos || photos.length === 0) {
    return { placedPhotos: [], unplacedPhotos: [], clusterWidth: 0, clusterHeight: 0, xOffset: 0 };
  }

  const sortedPhotos = [...photos].sort((a, b) => {
    const maxA = Math.max(a.w0, a.h0);
    const maxB = Math.max(b.w0, b.h0);
    return maxB - maxA;
  });

  let skyline = [{ x: 0, width: maxWidthMm, y: 0 }];
  const placed = [];
  const unplaced = [];

  for (let pIdx = 0; pIdx < sortedPhotos.length; pIdx++) {
    const photo = sortedPhotos[pIdx];

    const candidates = [
      { w: photo.w0, h: photo.h0, rotation: 0, unrotatedW: photo.w0, unrotatedH: photo.h0 },
      { w: photo.w90, h: photo.h90, rotation: 90, unrotatedW: photo.w0, unrotatedH: photo.h0 }
    ];

    let bestScore = Infinity;
    let bestPlacement = null;

    for (const cand of candidates) {
      const pw = Math.min(cand.w, maxWidthMm);
      const ph = cand.h;

      for (let i = 0; i < skyline.length; i++) {
        const seg = skyline[i];
        if (seg.x + pw <= maxWidthMm + 0.01) {
          let maxYInInterval = 0;
          let rightEdge = seg.x + pw;

          for (let j = i; j < skyline.length; j++) {
            const s = skyline[j];
            if (s.x >= rightEdge - 0.001) break;
            if (s.y > maxYInInterval) {
              maxYInInterval = s.y;
            }
          }

          if (maxYInInterval + ph <= maxHeightMm + 0.01) {
            let wasteHeight = 0;
            for (let j = i; j < skyline.length; j++) {
              const s = skyline[j];
              if (s.x >= rightEdge - 0.001) break;
              const overlapW = Math.min(s.x + s.width, rightEdge) - Math.max(s.x, seg.x);
              if (overlapW > 0) {
                wasteHeight += overlapW * (maxYInInterval - s.y);
              }
            }

            const score = (maxYInInterval + ph) * 1000 + wasteHeight + (seg.x * 0.1);
            if (score < bestScore) {
              bestScore = score;
              bestPlacement = {
                cand,
                pw,
                ph,
                rx: seg.x,
                ry: maxYInInterval
              };
            }
          }
        }
      }
    }

    if (!bestPlacement) {
      unplaced.push(photo);
      continue;
    }

    const { cand, pw, ph, rx, ry } = bestPlacement;
    placed.push({
      ...photo,
      rx,
      ry,
      placedW: pw,
      placedH: ph,
      unrotatedW: cand.unrotatedW,
      unrotatedH: cand.unrotatedH,
      rotation: cand.rotation
    });

    const newY = ry + ph + photoSpacingMm;
    const newWidthWithSpacing = Math.min(pw + photoSpacingMm, maxWidthMm - rx);
    const newSeg = { x: rx, width: newWidthWithSpacing, y: newY };

    const newSkyline = [];
    const occRight = rx + newWidthWithSpacing;

    for (const seg of skyline) {
      const segRight = seg.x + seg.width;
      if (segRight <= rx || seg.x >= occRight) {
        newSkyline.push(seg);
      } else {
        if (seg.x < rx) {
          newSkyline.push({ x: seg.x, width: rx - seg.x, y: seg.y });
        }
        if (segRight > occRight) {
          newSkyline.push({ x: occRight, width: segRight - occRight, y: seg.y });
        }
      }
    }

    newSkyline.push(newSeg);
    newSkyline.sort((a, b) => a.x - b.x);

    const mergedSkyline = [];
    for (const seg of newSkyline) {
      if (seg.width <= 0.001) continue;
      if (mergedSkyline.length > 0) {
        const last = mergedSkyline[mergedSkyline.length - 1];
        if (Math.abs(last.x + last.width - seg.x) < 0.01 && Math.abs(last.y - seg.y) < 0.01) {
          last.width += seg.width;
          continue;
        }
      }
      mergedSkyline.push(seg);
    }
    skyline = mergedSkyline;
  }

  let maxRx = 0;
  let maxRy = 0;
  for (const p of placed) {
    if (p.rx + p.placedW > maxRx) maxRx = p.rx + p.placedW;
    if (p.ry + p.placedH > maxRy) maxRy = p.ry + p.placedH;
  }

  const clusterWidth = maxRx;
  const clusterHeight = maxRy;
  const xOffset = clusterWidth < maxWidthMm ? (maxWidthMm - clusterWidth) / 2 : 0;

  const centeredPlaced = placed.map(p => ({
    ...p,
    rx: p.rx + xOffset
  }));

  return {
    placedPhotos: centeredPlaced,
    unplacedPhotos: unplaced,
    clusterWidth,
    clusterHeight,
    xOffset
  };
}

// Backward compatibility helper
export function packPhotos2D(photos, maxWidthMm = 190, maxHeightMm = Infinity, photoSpacingMm = 2) {
  const prepared = (photos || []).map(p => {
    if (p.w0 !== undefined && p.h0 !== undefined) return p;
    const w = p.w || 50;
    const h = p.h || 50;
    return { ...p, w0: w, h0: h, w90: h, h90: w };
  });
  return packEventPhotos(prepared, maxWidthMm, maxHeightMm, photoSpacingMm);
}

/**
 * Extracts vendor name from folder title or text.
 * Common format: [Vehicle Plate][Vendor]([Items])[Mileage][Date]
 * Examples:
 * - "1692浩正(115.07.10)" -> "浩正"
 * - "KLB-8181鵬興(連結器)115.07.17" -> "鵬興"
 * - "KLB-9559板台65-HS鵬興(115.07.10)" -> "鵬興"
 * - "KNB-7113 A3板台鵬興(更換風龜)403497KM(115.07.10)" -> "鵬興"
 * - "KNB-7317博學台糖加油站救車(更換駐車開關)102008km 115.07.10" -> "博學"
 * - "KNB-7317昇興水箱(水箱，集風罩，上水管,中冷器)115.07.28" -> "昇興水箱"
 * @param {string} title
 * @returns {string}
 */
export function extractVendor(title) {
  if (!title || typeof title !== 'string') return '';

  // 1. Primary rule (Standard format): [Vehicle Plate]([Vendor])[Repair Items]...
  const plateWithParenRegex = /^[\s_,-]*([A-Z0-9]{2,4}[-_][A-Z0-9]{2,4}|\d{3,5})(?:\s*(?:[A-Z0-9]{1,4})?板台(?:[A-Z0-9]{2,4}[-_]?[A-Z0-9]{2,4})?)?[\s_,-]*[\(（]([^\)）]+)[\)）]/i;
  const parenMatch = title.match(plateWithParenRegex);
  if (parenMatch) {
    const candidate = parenMatch[2].trim();
    if (!/^(?:\d{2,4}[./-]\d{1,2}[./-]\d{1,2}|\d{6,8})$/.test(candidate) && !/^\d+\s*(?:km|KM)$/i.test(candidate)) {
      if (/[\u4e00-\u9fa5a-zA-Z]/.test(candidate)) {
        return candidate;
      }
    }
  }

  // 2. Fallback rule: [Vehicle Plate][Vendor]([Repair Items])...
  const plateRegex = /^[\s_,-]*([A-Z0-9]{2,4}[-_][A-Z0-9]{2,4}|\d{3,5})(?:\s*(?:[A-Z0-9]{1,4})?板台(?:[A-Z0-9]{2,4}[-_]?[A-Z0-9]{2,4})?)?[\s_,-]*/i;
  const match = title.match(plateRegex);
  if (!match || !match[0]) return '';

  let rest = title.slice(match[0].length).trim();
  if (!rest) return '';

  rest = rest.replace(/\([^)]*\)/g, ' ').replace(/（[^）]*）/g, ' ');
  rest = rest.replace(/(?:里程)?\s*\d+\s*(?:km|KM)/gi, ' ');
  rest = rest.replace(/[\s_,-]*(?:\d{2,4}[./-]\d{1,2}[./-]\d{1,2}|\d{6,8})\s*$/g, ' ');

  const actionMatch = rest.match(/^(.+?)(?:台糖加油站|加油站|交流道|路邊|休息站|救車|外修|保養|維修)/);
  if (actionMatch && actionMatch[1].trim()) {
    rest = actionMatch[1].trim();
  }

  const vendorToken = rest.trim().split(/[\s_,-]+/)[0];
  if (/[\u4e00-\u9fa5a-zA-Z]/.test(vendorToken)) {
    return vendorToken;
  }
  return '';
}

/**
 * Phase 3: Oversized Event Splitting & Pagination via BFD 1D Bin Packing
 * @param {Array<Object>} repairEvents
 * @param {Object} [options]
 * @returns {Array<Object>}
 */
export function compute3PhaseLayout(repairEvents, options = {}) {
  const {
    photoAreaCm2 = 28,
    photoAreaMm2 = photoAreaCm2 * 100,
    pageWidthMm = 210,
    pageHeightMm = 297,
    marginMm = 10,
    photoSpacingMm = 2,
    interEventSpacingMm = 9,
    columnGapMm = 6,
    titleSpacingMm = 0.5,
    documentTitle = '',
    docTitleHeightMm = 7.5,
    docTitleSpacingMm = 3.5
  } = options;

  const docTitleClean = (documentTitle || '').replace(/[\r\n]+/g, ' ').trim();
  const hasDocTitle = docTitleClean.length > 0;
  const docTitleTotalH = docTitleHeightMm + docTitleSpacingMm;

  const printableWidth = pageWidthMm - 2 * marginMm; // 190mm
  const printableHeight = pageHeightMm - 2 * marginMm; // 277mm
  const colGap = columnGapMm ?? 6;
  const colWidth = (printableWidth - colGap) / 2; // 92mm
  const yMin = marginMm; // 10mm
  const yMax = pageHeightMm - marginMm; // 287mm

  if (!repairEvents || repairEvents.length === 0) {
    return [];
  }

  // 1. Group events by vendor (preserving first-appearance order, with events naturally sorted within each vendor)
  const vendorGroups = new Map();
  for (const event of repairEvents) {
    const v = event.vendor || extractVendor(event.title) || '';
    if (!vendorGroups.has(v)) {
      vendorGroups.set(v, []);
    }
    vendorGroups.get(v).push(event);
  }

  const pages = [];

  function createPage() {
    const isFirstPage = (pages.length === 0);
    const startY = (isFirstPage && hasDocTitle) ? (yMin + docTitleTotalH) : yMin;
    const page = {
      pageIndex: pages.length,
      currentY: startY,
      items: []
    };
    if (isFirstPage && hasDocTitle) {
      const fontSize = calculateDocTitleFontSize(docTitleClean, printableWidth, 16);
      page.items.push({
        type: 'title',
        isDocumentTitle: true,
        text: docTitleClean,
        x: marginMm,
        y: yMin,
        width: printableWidth,
        height: docTitleHeightMm,
        fontSize,
        bold: true,
        align: 'center',
        wrap: false,
        valign: 'middle'
      });
    }
    pages.push(page);
    return page;
  }

  function emitPhotos(page, placedPhotos, originX, photoBaseY, eventTitle) {
    for (const p of placedPhotos) {
      page.items.push({
        type: 'photo',
        photoId: p.id,
        name: p.name,
        x: originX + p.rx,
        y: photoBaseY + p.ry,
        width: p.placedW,
        height: p.placedH,
        unrotatedW: p.unrotatedW,
        unrotatedH: p.unrotatedH,
        rotation: p.rotation || 0,
        eventTitle
      });
    }
  }

  function renderBlockToPage(page, block, startY) {
    if (block.isPair) {
      // Render left event
      page.items.push({
        type: 'title',
        text: block.left.eventTitle,
        x: marginMm,
        y: startY,
        width: colWidth,
        height: block.left.titleHeight,
        isContinuation: false,
        eventTitle: block.left.eventTitle
      });
      emitPhotos(page, block.left.packResult.placedPhotos, marginMm, startY + block.left.overheadHeight, block.left.eventTitle);

      // Render right event
      const rightX = marginMm + colWidth + colGap;
      page.items.push({
        type: 'title',
        text: block.right.eventTitle,
        x: rightX,
        y: startY,
        width: colWidth,
        height: block.right.titleHeight,
        isContinuation: false,
        eventTitle: block.right.eventTitle
      });
      emitPhotos(page, block.right.packResult.placedPhotos, rightX, startY + block.right.overheadHeight, block.right.eventTitle);
    } else {
      const displayTitle = block.displayTitle || block.eventTitle;
      const blockWidth = block.isHalfWidth ? colWidth : printableWidth;

      page.items.push({
        type: 'title',
        text: displayTitle,
        x: marginMm,
        y: startY,
        width: blockWidth,
        height: block.titleHeight,
        isContinuation: !!block.isContinuation,
        eventTitle: block.eventTitle
      });
      emitPhotos(page, block.packResult.placedPhotos, marginMm, startY + block.overheadHeight, block.eventTitle);
    }
  }

  for (const [vendor, events] of vendorGroups.entries()) {
    const oversizedBlocks = [];
    const atomicCandidates = [];

    for (const event of events) {
      const rawPhotos = (event.photos || []).map(p => {
        const dims = calculatePhotoDimensions(p.width, p.height, photoAreaMm2, printableWidth);
        return {
          id: p.id,
          name: p.name,
          ...dims
        };
      });

      if (rawPhotos.length === 0) continue;

      // Check half-width eligibility (small events with <= 2 photos fitting in colWidth)
      let halfWidthEligible = false;
      let halfPackResult = null;
      let titleHHalf = 0;
      let overheadHHalf = 0;

      if (rawPhotos.length <= 2) {
        titleHHalf = estimateTitleHeight(event.title, colWidth);
        overheadHHalf = titleHHalf + titleSpacingMm;
        const maxPhotoHOnBlankCol = printableHeight - overheadHHalf;
        halfPackResult = packEventPhotos(rawPhotos, colWidth, maxPhotoHOnBlankCol, photoSpacingMm);
        if (halfPackResult.unplacedPhotos.length === 0 && halfPackResult.clusterWidth <= colWidth + 0.01) {
          halfWidthEligible = true;
        }
      }

      // Full-width trial pack
      const titleH = estimateTitleHeight(event.title, printableWidth);
      const overheadH = titleH + titleSpacingMm;
      const maxPhotoHOnBlankPage = printableHeight - overheadH;
      const trialPack = packEventPhotos(rawPhotos, printableWidth, maxPhotoHOnBlankPage, photoSpacingMm);

      if (trialPack.unplacedPhotos.length === 0) {
        const totalH = overheadH + trialPack.clusterHeight;
        atomicCandidates.push({
          isHalfWidthEligible: halfWidthEligible,
          eventTitle: event.title,
          vendor,
          titleHeight: titleH,
          overheadHeight: overheadH,
          clusterWidth: trialPack.clusterWidth,
          clusterHeight: trialPack.clusterHeight,
          totalHeight: totalH,
          packResult: trialPack,
          halfPack: halfWidthEligible ? {
            titleHeight: titleHHalf,
            overheadHeight: overheadHHalf,
            clusterWidth: halfPackResult.clusterWidth,
            clusterHeight: halfPackResult.clusterHeight,
            totalHeight: overheadHHalf + halfPackResult.clusterHeight,
            packResult: halfPackResult
          } : null
        });
      } else {
        let remaining = rawPhotos;
        let partIndex = 0;

        while (remaining.length > 0) {
          const isContinuation = partIndex > 0;
          const displayTitle = isContinuation ? `${event.title} (續)` : event.title;
          const partTitleH = estimateTitleHeight(displayTitle, printableWidth);
          const partOverheadH = partTitleH + titleSpacingMm;
          const pageDocOverhead = (partIndex === 0 && pages.length === 0 && hasDocTitle && oversizedBlocks.length === 0) ? docTitleTotalH : 0;
          const availH = printableHeight - partOverheadH - pageDocOverhead;

          const partPack = packEventPhotos(remaining, printableWidth, availH, photoSpacingMm);

          if (partPack.placedPhotos.length === 0 && remaining.length > 0) {
            const forcedPhoto = remaining[0];
            const singlePack = packEventPhotos([forcedPhoto], printableWidth, Infinity, photoSpacingMm);
            oversizedBlocks.push({
              isOversized: true,
              isContinuation,
              displayTitle,
              eventTitle: event.title,
              vendor,
              titleHeight: partTitleH,
              overheadHeight: partOverheadH,
              clusterWidth: singlePack.clusterWidth,
              clusterHeight: singlePack.clusterHeight,
              totalHeight: Math.min(printableHeight, partOverheadH + singlePack.clusterHeight),
              packResult: singlePack
            });
            remaining = remaining.slice(1);
          } else {
            oversizedBlocks.push({
              isOversized: true,
              isContinuation,
              displayTitle,
              eventTitle: event.title,
              vendor,
              titleHeight: partTitleH,
              overheadHeight: partOverheadH,
              clusterWidth: partPack.clusterWidth,
              clusterHeight: partPack.clusterHeight,
              totalHeight: Math.min(printableHeight, partOverheadH + partPack.clusterHeight),
              packResult: partPack
            });
            remaining = partPack.unplacedPhotos;
          }

          partIndex++;
        }
      }
    }

    // Assemble atomic blocks: pair consecutive half-width eligible items ONLY within this vendor
    const atomicBlocks = [];
    let pendingHalfWidth = null;

    for (const cand of atomicCandidates) {
      if (cand.isHalfWidthEligible) {
        if (pendingHalfWidth) {
          const left = {
            eventTitle: pendingHalfWidth.eventTitle,
            ...pendingHalfWidth.halfPack
          };
          const right = {
            eventTitle: cand.eventTitle,
            ...cand.halfPack
          };
          atomicBlocks.push({
            isPair: true,
            vendor,
            left,
            right,
            totalHeight: Math.max(left.totalHeight, right.totalHeight)
          });
          pendingHalfWidth = null;
        } else {
          pendingHalfWidth = cand;
        }
      } else {
        if (pendingHalfWidth) {
          atomicBlocks.push({
            isPair: false,
            isHalfWidth: false,
            vendor,
            ...pendingHalfWidth
          });
          pendingHalfWidth = null;
        }
        atomicBlocks.push({
          isPair: false,
          isHalfWidth: false,
          vendor,
          ...cand
        });
      }
    }

    if (pendingHalfWidth) {
      atomicBlocks.push({
        isPair: false,
        isHalfWidth: false,
        vendor,
        ...pendingHalfWidth
      });
    }

    // Place oversized blocks for this vendor
    for (const ob of oversizedBlocks) {
      const page = createPage();
      const startY = page.currentY;
      renderBlockToPage(page, ob, startY);
      page.currentY = startY + ob.totalHeight + interEventSpacingMm;
    }

    // Sort atomic blocks descending by height for Best Fit Decreasing (BFD) within this vendor
    atomicBlocks.sort((a, b) => b.totalHeight - a.totalHeight);

    // Vendor's atomic blocks only search pages starting from vendorStartPageIndex to keep vendors contiguous
    const vendorStartPageIndex = Math.max(0, pages.length - 1);

    for (const block of atomicBlocks) {
      let bestPageIndex = -1;
      let minRemainingHeight = Infinity;

      for (let p = vendorStartPageIndex; p < pages.length; p++) {
        const page = pages[p];
        const spaceLeft = yMax - page.currentY;
        if (spaceLeft >= block.totalHeight - 0.01) {
          const rem = spaceLeft - block.totalHeight;
          if (rem < minRemainingHeight) {
            minRemainingHeight = rem;
            bestPageIndex = p;
          }
        }
      }

      let targetPage;
      if (bestPageIndex !== -1) {
        targetPage = pages[bestPageIndex];
      } else {
        targetPage = createPage();
      }

      renderBlockToPage(targetPage, block, targetPage.currentY);
      targetPage.currentY += block.totalHeight + interEventSpacingMm;
    }
  }

  return pages.map(p => ({
    pageIndex: p.pageIndex,
    pageNumber: p.pageIndex + 1,
    totalPages: pages.length,
    widthMm: pageWidthMm,
    heightMm: pageHeightMm,
    marginMm: marginMm,
    items: p.items
  }));
}

/**
 * Computes layout pages for a list of Repair Events using 3-phase packing.
 * @param {Array<{ title: string, photos: Array<{ id: string, name: string, width: number, height: number }> }>} repairEvents
 * @param {Object} [options]
 * @returns {Array<Object>}
 */
export function computeLayout(repairEvents, options = {}) {
  return compute3PhaseLayout(repairEvents, options);
}

/**
 * Calculates the min and max achievable page counts.
 * Target page count ranges from 1 page to the total number of Repair Events.
 * @param {Array<Object>} repairEvents
 * @param {Object} [options]
 * @returns {{ minPages: number, maxPages: number }}
 */
export function getPageCountRange(repairEvents, options = {}) {
  if (!repairEvents || repairEvents.length === 0) {
    return { minPages: 0, maxPages: 0 };
  }
  const minPages = 1;
  const maxPages = Math.max(1, repairEvents.length);
  return { minPages, maxPages };
}

/**
 * Finds the maximum photo area (in cm²) that fits within the target page count without hardcoded 15~60 cm² limits.
 * Scans from maxAreaCm2 down to minAreaCm2 to find the largest photo area whose layout page count <= targetPageCount.
 * @param {Array<Object>} repairEvents
 * @param {number} targetPageCount
 * @param {Object} [options]
 * @param {number} [options.minAreaCm2=1]
 * @param {number} [options.maxAreaCm2=250]
 * @param {number} [options.stepCm2=1]
 * @returns {{ photoAreaCm2: number, pages: Array<Object>, pageCount: number }}
 */
export function findMaxPhotoAreaForPageCount(repairEvents, targetPageCount, options = {}) {
  const {
    minAreaCm2 = 1,
    maxAreaCm2 = 250,
    stepCm2 = 1
  } = options;

  if (!repairEvents || repairEvents.length === 0) {
    return { photoAreaCm2: minAreaCm2, pages: [], pageCount: 0 };
  }

  let optimalResult = null;

  for (let area = maxAreaCm2; area >= minAreaCm2; area -= stepCm2) {
    const pages = computeLayout(repairEvents, { ...options, photoAreaCm2: area });
    if (pages.length <= targetPageCount) {
      optimalResult = {
        photoAreaCm2: area,
        pages,
        pageCount: pages.length
      };
      break;
    }
  }

  if (!optimalResult) {
    const pages = computeLayout(repairEvents, { ...options, photoAreaCm2: minAreaCm2 });
    optimalResult = {
      photoAreaCm2: minAreaCm2,
      pages,
      pageCount: pages.length
    };
  }

  return optimalResult;
}


