import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {
  naturalSort,
  computeLayoutPages,
  PAGE_WIDTH_MM,
  PAGE_HEIGHT_MM
} from '../src/layout-engine.js';

describe('Real Testdata End-to-End Validation', () => {
  it('should successfully read, sort, and lay out all testdata vehicle folders', async () => {
    const testdataDir = path.resolve('testdata');
    const entries = await fs.readdir(testdataDir, { withFileTypes: true });
    
    const subdirectories = entries.filter(e => e.isDirectory()).map(e => e.name);
    assert.ok(subdirectories.length > 0, 'testdata should have subdirectories');

    // Natural sort subfolders
    const sortedSubfolders = naturalSort(subdirectories);

    const events = [];
    for (const folderName of sortedSubfolders) {
      const folderPath = path.join(testdataDir, folderName);
      const files = await fs.readdir(folderPath);
      const imageFiles = naturalSort(files.filter(f => /\.(jpe?g|png|webp)$/i.test(f)));
      
      const photos = imageFiles.map(filename => ({
        id: `${folderName}/${filename}`,
        name: filename,
        // Mock standard aspect ratio for photos in test
        aspectRatio: 4 / 3
      }));

      if (photos.length > 0) {
        events.push({
          title: folderName,
          photos
        });
      }
    }

    assert.ok(events.length >= 8, `Expected at least 8 repair events in testdata, found ${events.length}`);

    // Compute layout across range of scale ratios
    for (const scaleRatio of [40, 55, 70, 85]) {
      const pages = computeLayoutPages(events, {
        scaleRatio,
        pageWidthMm: PAGE_WIDTH_MM,
        pageHeightMm: PAGE_HEIGHT_MM,
        maxPhotosPerRow: 4,
        compressionTolerance: 0.10
      });

      assert.ok(pages.length > 0, `Pages should be generated for scaleRatio ${scaleRatio}`);

      // Verify every page has valid geometry and no overflowing elements
      for (const page of pages) {
        for (const el of page.elements) {
          assert.ok(el.xMm >= page.marginMm);
          assert.ok(el.yMm >= page.marginMm);
          assert.ok(el.xMm + el.widthMm <= page.pageWidthMm - page.marginMm + 0.1);
          assert.ok(el.yMm + el.heightMm <= page.pageHeightMm - page.marginMm + 0.1);
        }
      }

      // Check continuation headers if any multi-page events exist
      const continuationHeaders = pages.flatMap(p => p.elements).filter(el => el.type === 'title' && el.isContinuation);
      for (const ch of continuationHeaders) {
        assert.ok(ch.text.includes('(續)'));
      }
    }
  });

  it('should handle single-folder direct photo mode as a single Repair Event', () => {
    const singleEvent = [{
      title: '單一維修項目資料夾',
      photos: [
        { id: '1', name: '1.jpg', aspectRatio: 1.33 },
        { id: '2', name: '2.jpg', aspectRatio: 1.33 },
        { id: '3', name: '3.jpg', aspectRatio: 1.33 }
      ]
    }];

    const pages = computeLayoutPages(singleEvent, { scaleRatio: 55 });
    assert.equal(pages.length, 1);
    assert.equal(pages[0].elements[0].text, '單一維修項目資料夾');
    assert.equal(pages[0].elements.filter(el => el.type === 'photo').length, 3);
  });
});
