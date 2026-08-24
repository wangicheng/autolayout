/**
 * Presentation Exporter Module
 * Translates LayoutPage structures into PptxGenJS calls with millimeter-to-inch conversion
 * and raw blob preservation.
 */

export const MM_TO_INCH = 1 / 25.4;

export function mmToInches(mm) {
  return mm * MM_TO_INCH;
}

/**
 * Converts a Blob or File into a base64 Data URL without Canvas re-encoding
 * @param {Blob|File} blob
 * @returns {Promise<string>}
 */
export function blobToDataURL(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Failed to read image blob as Data URL'));
    reader.readAsDataURL(blob);
  });
}

/**
 * Builds PPTX slide generation commands from LayoutPages
 * @param {Array<import('./layout-engine.js').LayoutPage>} pages
 * @param {Object} pptx PptxGenJS instance
 * @param {Function} [onProgress] Progress callback (current, total)
 */
export async function exportLayoutToPptx(pages, pptx, onProgress) {
  // Define A4 Portrait Layout: 210mm x 297mm in inches
  pptx.defineLayout({
    name: 'A4_PORTRAIT',
    width: 210 * MM_TO_INCH,
    height: 297 * MM_TO_INCH
  });
  pptx.layout = 'A4_PORTRAIT';

  const totalPages = pages.length;

  for (let pIdx = 0; pIdx < totalPages; pIdx++) {
    const page = pages[pIdx];
    const slide = pptx.addSlide();

    for (const el of page.elements) {
      if (el.type === 'title') {
        slide.addText(el.text, {
          x: mmToInches(el.xMm),
          y: mmToInches(el.yMm),
          w: mmToInches(el.widthMm),
          h: mmToInches(el.heightMm),
          fontSize: 15,
          bold: true,
          underline: { style: 'sng' },
          color: '111827',
          fontFace: 'Microsoft JhengHei',
          valign: 'middle',
          margin: 0
        });
      } else if (el.type === 'photo') {
        let imageData = el.dataUrl;

        // If dataUrl not pre-cached, read directly from raw blob
        if (!imageData && el.blob) {
          imageData = await blobToDataURL(el.blob);
        } else if (!imageData && el.file) {
          imageData = await blobToDataURL(el.file);
        }

        if (imageData) {
          slide.addImage({
            data: imageData,
            x: mmToInches(el.xMm),
            y: mmToInches(el.yMm),
            w: mmToInches(el.widthMm),
            h: mmToInches(el.heightMm),
            sizing: {
              type: 'cover',
              w: mmToInches(el.widthMm),
              h: mmToInches(el.heightMm)
            }
          });
        }
      }
    }

    if (onProgress) {
      onProgress(pIdx + 1, totalPages);
    }
  }
}
