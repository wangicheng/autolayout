import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { computeLayout, naturalSort, getPageCountRange, findMaxPhotoAreaForPageCount } from '../src/layout-engine.js';
import { buildPresentationData } from '../src/pptx-exporter.js';

function getImageDimensions(filePath) {
  const buf = fs.readFileSync(filePath);
  // PNG
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    const width = buf.readUInt32BE(16);
    const height = buf.readUInt32BE(20);
    return { width, height };
  }
  // JPEG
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
  // Default fallback if unsupported format
  return { width: 4000, height: 3000 };
}

test('validates layout computation on real testdata directory', () => {
  const testdataDir = path.join(process.cwd(), 'testdata');
  if (!fs.existsSync(testdataDir)) {
    return;
  }

  const entries = fs.readdirSync(testdataDir, { withFileTypes: true });
  const subdirs = entries.filter(e => e.isDirectory()).map(e => e.name);

  assert.ok(subdirs.length >= 10, 'Should have at least 10 sample repair event folders');

  const repairEvents = [];
  for (const dirName of subdirs) {
    const dirPath = path.join(testdataDir, dirName);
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

  // Compute layout with default 45 cm²
  const pages = computeLayout(repairEvents, { photoAreaCm2: 45 });
  assert.ok(pages.length > 0);
  assert.ok(pages.length <= 8, `Optimized layout should achieve <= 8 pages for testdata (got ${pages.length})`);

  // Verify all photos across all events are accounted for in pages
  const totalInputPhotos = repairEvents.reduce((sum, e) => sum + e.photos.length, 0);
  let totalLayoutPhotos = 0;

  for (const page of pages) {
    assert.equal(page.widthMm, 210);
    assert.equal(page.heightMm, 297);

    for (const item of page.items) {
      // Invariant: coordinates must be within printable area bounds
      assert.ok(item.x >= 9.99, `Item x (${item.x}) should be >= 10mm`);
      assert.ok(item.x + item.width <= 200.01, `Item right edge (${item.x + item.width}) should be <= 200mm`);
      assert.ok(item.y >= 9.99, `Item y (${item.y}) should be >= 10mm`);
      assert.ok(item.y + item.height <= 287.01, `Item bottom edge (${item.y + item.height}) should be <= 287mm`);

      if (item.type === 'photo') {
        totalLayoutPhotos++;
      }
    }
  }

  assert.equal(totalLayoutPhotos, totalInputPhotos, 'Every photo should be placed exactly once on a layout page');

  // Verify PPTX generation data structure
  const mockPhotoDataMap = {};
  for (const event of repairEvents) {
    for (const p of event.photos) {
      mockPhotoDataMap[p.id] = 'data:image/jpeg;base64,sample';
    }
  }

  const pptxData = buildPresentationData(pages, mockPhotoDataMap);
  assert.equal(pptxData.slides.length, pages.length);

  // Test getPageCountRange and findMaxPhotoAreaForPageCount on testdata
  const range = getPageCountRange(repairEvents);
  assert.equal(range.minPages, 1);
  assert.equal(range.maxPages, repairEvents.length);

  for (let target = range.minPages; target <= range.maxPages; target++) {
    const result = findMaxPhotoAreaForPageCount(repairEvents, target);
    assert.ok(result.photoAreaCm2 >= 1);
    if (result.photoAreaCm2 > 1) {
      assert.ok(result.pageCount <= target, `Resulting pages (${result.pageCount}) must be <= target (${target})`);
    }
  }
});

