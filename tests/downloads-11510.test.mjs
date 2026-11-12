import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { computeLayout, naturalSort, getPageCountRange, findMaxPhotoAreaForPageCount, extractVendor } from '../src/layout-engine.js';
import { buildPresentationData } from '../src/pptx-exporter.js';

function getImageDimensions(filePath) {
  const buf = fs.readFileSync(filePath);
  if (buf[0] === 0xff && buf[1] === 0xd8) {
    let offset = 2;
    while (offset < buf.length) {
      if (buf[offset] !== 0xff) break;
      const marker = buf[offset + 1];
      if (marker === 0xc0 || marker === 0xc2) {
        const height = buf.readUInt16BE(offset + 5);
        const width = buf.readUInt16BE(offset + 7);
        return { width, height };
      }
      const len = buf.readUInt16BE(offset + 2);
      offset += 2 + len;
    }
  }
  return { width: 4000, height: 3000 };
}

test('validates layout computation on real 11510 directory format', () => {
  const targetDir = 'C:/Users/h_bugw7/Downloads/11510';
  if (!fs.existsSync(targetDir)) {
    // Skip if running in an environment without the local Downloads folder
    return;
  }

  const entries = fs.readdirSync(targetDir, { withFileTypes: true });
  const subdirs = entries.filter(e => e.isDirectory()).map(e => e.name);

  assert.ok(subdirs.length >= 10, 'Should have at least 10 sample repair event folders in 11510');

  const repairEvents = [];
  for (const dirName of subdirs) {
    const dirPath = path.join(targetDir, dirName);
    const files = fs.readdirSync(dirPath);
    const imageFiles = files.filter(f => /\.(jpe?g|png|webp|gif)$/i.test(f));

    const photos = imageFiles.map(f => {
      const fullPath = path.join(dirPath, f);
      const dims = getImageDimensions(fullPath);
      return {
        id: `${dirName}/${f}`,
        name: f,
        width: dims.width,
        height: dims.height
      };
    });

    if (photos.length > 0) {
      repairEvents.push({
        title: dirName,
        photos
      });
    }
  }

  assert.ok(repairEvents.length > 0);

  // Compute layout with standard 45 cm²
  const pages = computeLayout(repairEvents, { photoAreaCm2: 45 });
  assert.ok(pages.length > 0);

  // Verify all photos across all events are placed
  const totalInputPhotos = repairEvents.reduce((sum, e) => sum + e.photos.length, 0);
  let totalLayoutPhotos = 0;

  for (const page of pages) {
    assert.equal(page.widthMm, 210);
    assert.equal(page.heightMm, 297);

    for (const item of page.items) {
      assert.ok(item.x >= 9.99, `Item x (${item.x}) should be >= 10mm`);
      assert.ok(item.x + item.width <= 200.01, `Item right edge (${item.x + item.width}) should be <= 200mm`);
      assert.ok(item.y >= 9.99, `Item y (${item.y}) should be >= 10mm`);
      assert.ok(item.y + item.height <= 287.01, `Item bottom edge (${item.y + item.height}) should be <= 287mm`);

      if (item.type === 'photo') {
        totalLayoutPhotos++;
      }
    }
  }

  assert.equal(totalLayoutPhotos, totalInputPhotos, 'Every photo in 11510 should be placed exactly once');

  // Verify vendor contiguity on 11510:
  // Vendors present: 鵬興, 志發板台, 福滿電機
  const vendorPageMap = new Map();
  pages.forEach((page, pIdx) => {
    for (const item of page.items) {
      if (item.type === 'title') {
        const v = extractVendor(item.eventTitle);
        if (!vendorPageMap.has(v)) vendorPageMap.set(v, new Set());
        vendorPageMap.get(v).add(pIdx);
      }
    }
  });

  // Each vendor's pages must be contiguous
  for (const [v, pageSet] of vendorPageMap.entries()) {
    assert.ok(['鵬興', '志發板台', '福滿電機'].includes(v), `Recognized vendor must be one of the known vendors, got: ${v}`);
    const pageArr = Array.from(pageSet).sort((a, b) => a - b);
    for (let i = 0; i < pageArr.length - 1; i++) {
      assert.equal(pageArr[i + 1], pageArr[i] + 1, `Vendor ${v} pages must be contiguous (got ${pageArr.join(', ')})`);
    }
  }

  // Verify that any side-by-side paired row contains ONLY events from the same vendor
  for (const page of pages) {
    const pairedTitles = page.items.filter(i => i.type === 'title' && Math.abs(i.width - 92) < 1);
    const rowMap = new Map();
    for (const t of pairedTitles) {
      const yKey = Math.round(t.y * 10);
      if (!rowMap.has(yKey)) rowMap.set(yKey, []);
      rowMap.get(yKey).push(t);
    }
    for (const [yKey, rowTitles] of rowMap.entries()) {
      if (rowTitles.length === 2) {
        const vLeft = extractVendor(rowTitles[0].eventTitle);
        const vRight = extractVendor(rowTitles[1].eventTitle);
        assert.equal(vLeft, vRight, `11510 paired row at y=${yKey/10} must have identical vendor (got ${vLeft} and ${vRight})`);
      }
    }
  }

  // Verify PPTX generation data structure
  const mockPhotoDataMap = {};
  for (const event of repairEvents) {
    for (const p of event.photos) {
      mockPhotoDataMap[p.id] = 'data:image/jpeg;base64,sample';
    }
  }
  const pptxData = buildPresentationData(pages, mockPhotoDataMap);
  assert.equal(pptxData.slides.length, pages.length);
});

test('validates layout computation on real 11510 directory format with document title', () => {
  const targetDir = 'C:/Users/h_bugw7/Downloads/11510';
  if (!fs.existsSync(targetDir)) {
    return;
  }

  const entries = fs.readdirSync(targetDir, { withFileTypes: true });
  const subdirs = entries.filter(e => e.isDirectory()).map(e => e.name);

  const repairEvents = [];
  for (const dirName of subdirs) {
    const dirPath = path.join(targetDir, dirName);
    const files = fs.readdirSync(dirPath);
    const imageFiles = files.filter(f => /\.(jpe?g|png|webp|gif)$/i.test(f));

    const photos = imageFiles.map(f => {
      const fullPath = path.join(dirPath, f);
      const dims = getImageDimensions(fullPath);
      return {
        id: `${dirName}/${f}`,
        name: f,
        width: dims.width,
        height: dims.height
      };
    });

    if (photos.length > 0) {
      repairEvents.push({
        title: dirName,
        photos
      });
    }
  }

  const pagesWithDoc = computeLayout(repairEvents, {
    photoAreaCm2: 28,
    documentTitle: '11510維修照片'
  });

  assert.ok(pagesWithDoc.length >= 1);
  const docTitleItem = pagesWithDoc[0].items.find(i => i.isDocumentTitle);
  assert.ok(docTitleItem, 'First page must include the document title');
  assert.equal(docTitleItem.text, '11510維修照片');
  assert.equal(docTitleItem.align, 'center');
  assert.equal(docTitleItem.bold, true);
  assert.equal(docTitleItem.wrap, false);

  const mockPhotoDataMap = {};
  for (const event of repairEvents) {
    for (const p of event.photos) {
      mockPhotoDataMap[p.id] = 'data:image/jpeg;base64,sample';
    }
  }

  const pptxData = buildPresentationData(pagesWithDoc, mockPhotoDataMap);
  const slide0DocTitle = pptxData.slides[0].items.find(i => i.text === '11510維修照片');
  assert.ok(slide0DocTitle, 'Slide 0 must have document title text');
  assert.equal(slide0DocTitle.options.align, 'center');
  assert.equal(slide0DocTitle.options.bold, true);
});
