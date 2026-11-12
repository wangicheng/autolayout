/**
 * PPTX Exporter for AutoLayout (Vehicle Maintenance Photo Formatter)
 * Exports high-fidelity A4 portrait presentations using PptxGenJS
 * preserving original image binaries and exact layout coordinates.
 */

/**
 * Converts millimeters to inches (PowerPoint unit)
 * @param {number} mm
 * @returns {number}
 */
export function mmToInch(mm) {
  return mm / 25.4;
}

/**
 * Formats standard presentation output file name
 * @param {string} folderName
 * @returns {string}
 */
export function formatFileName(folderName) {
  const sanitized = (folderName || '').replace(/[\r\n]+/g, ' ').trim();
  return sanitized ? `${sanitized}_維修照片排版.pptx` : '維修照片排版.pptx';
}

/**
 * Builds intermediate presentation data from layout pages and photo binary/data URLs.
 * @param {Array<Object>} layoutPages
 * @param {Object|Map} photoDataMap - maps photoId to base64 or blob URL or ArrayBuffer
 * @returns {{ widthInches: number, heightInches: number, slides: Array }}
 */
export function buildPresentationData(layoutPages, photoDataMap) {
  const slides = [];

  for (const page of layoutPages) {
    const slideItems = [];

    for (const item of page.items) {
      if (item.type === 'title') {
        slideItems.push({
          type: 'text',
          text: item.text,
          x: mmToInch(item.x),
          y: mmToInch(item.y),
          w: mmToInch(item.width),
          h: mmToInch(item.height),
          options: {
            fontSize: item.fontSize || 15,
            fontFace: 'PMingLiU',
            bold: !!item.bold,
            underline: false,
            color: item.color || '000000',
            margin: [0, 0, 0, 0],
            valign: item.valign || 'top',
            wrap: item.wrap !== undefined ? item.wrap : true,
            align: item.align || 'left',
            isTextBox: true
          }
        });
      } else if (item.type === 'photo') {
        const photoData = (photoDataMap instanceof Map)
          ? photoDataMap.get(item.photoId)
          : (photoDataMap[item.photoId] || photoDataMap[item.name]);

        if (item.rotation === 90) {
          const unrotW = item.unrotatedW || item.height;
          const unrotH = item.unrotatedH || item.width;
          const centerX = item.x + item.width / 2;
          const centerY = item.y + item.height / 2;
          const pptxX = centerX - unrotW / 2;
          const pptxY = centerY - unrotH / 2;

          slideItems.push({
            type: 'image',
            data: photoData,
            x: mmToInch(pptxX),
            y: mmToInch(pptxY),
            w: mmToInch(unrotW),
            h: mmToInch(unrotH),
            rotate: 90,
            name: item.name
          });
        } else {
          slideItems.push({
            type: 'image',
            data: photoData,
            x: mmToInch(item.x),
            y: mmToInch(item.y),
            w: mmToInch(item.width),
            h: mmToInch(item.height),
            rotate: 0,
            name: item.name
          });
        }
      }
    }

    // Add page number at bottom of every slide
    const totalPages = layoutPages.length;
    const pageNum = page.pageNumber || (page.pageIndex + 1);
    slideItems.push({
      type: 'text',
      text: `${pageNum} / ${totalPages}`,
      x: mmToInch(10),
      y: mmToInch(289),
      w: mmToInch(190),
      h: mmToInch(5),
      options: {
        fontSize: 10,
        fontFace: 'PMingLiU',
        bold: false,
        underline: false,
        color: '555555',
        margin: [0, 0, 0, 0],
        align: 'center',
        valign: 'middle',
        wrap: false,
        isTextBox: true
      }
    });

    slides.push({
      pageIndex: page.pageIndex,
      items: slideItems
    });
  }

  return {
    widthInches: mmToInch(210),
    heightInches: mmToInch(297),
    slides
  };
}

/**
 * Exports presentation to PPTX using PptxGenJS instance.
 * @param {Array<Object>} layoutPages
 * @param {Object|Map} photoDataMap
 * @param {Object} [options]
 * @returns {Promise<any>}
 */
export async function exportPptx(layoutPages, photoDataMap, options = {}) {
  const {
    rootFolderName = '維修照片',
    documentTitle = '',
    PptxGenJSClass = (typeof window !== 'undefined' ? window.PptxGenJS : null),
    outputType = 'download' // 'download' | 'blob' | 'nodebuffer'
  } = options;

  if (!PptxGenJSClass) {
    throw new Error('PptxGenJS library is required for PPTX export.');
  }

  const pptx = new PptxGenJSClass();

  // Define standard A4 portrait layout (210mm x 297mm in inches)
  const a4WidthInches = mmToInch(210);
  const a4HeightInches = mmToInch(297);

  pptx.defineLayout({
    name: 'A4_PORTRAIT',
    width: a4WidthInches,
    height: a4HeightInches
  });
  pptx.layout = 'A4_PORTRAIT';

  const presentationData = buildPresentationData(layoutPages, photoDataMap);

  for (const slideData of presentationData.slides) {
    const slide = pptx.addSlide();

    for (const item of slideData.items) {
      if (item.type === 'text') {
        slide.addText(item.text, {
          x: item.x,
          y: item.y,
          w: item.w,
          h: item.h,
          ...item.options
        });
      } else if (item.type === 'image' && item.data) {
        slide.addImage({
          data: item.data,
          x: item.x,
          y: item.y,
          w: item.w,
          h: item.h,
          rotate: item.rotate || 0
        });
      }
    }
  }

  const filename = formatFileName(documentTitle || rootFolderName);

  if (outputType === 'download') {
    return await pptx.writeFile({ fileName: filename });
  } else if (outputType === 'blob') {
    return await pptx.write({ outputType: 'blob' });
  } else if (outputType === 'nodebuffer') {
    return await pptx.write({ outputType: 'nodebuffer' });
  }

  return pptx;
}
