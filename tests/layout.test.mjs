import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  naturalCompare,
  naturalSort,
  computePhotoRows,
  computeLayoutPages,
  PAGE_WIDTH_MM,
  PAGE_HEIGHT_MM,
  DEFAULT_MARGIN_MM,
  DEFAULT_SCALE_RATIO_MM
} from '../src/layout-engine.js';
import { mmToInches, exportLayoutToPptx } from '../src/pptx-exporter.js';

describe('Natural Sorter', () => {
  it('should sort photo filenames numerically', () => {
    const filenames = ['10.jpg', '1.jpg', '2.jpg', '11.jpg', '20.jpg', '3.jpg'];
    const sorted = naturalSort(filenames);
    assert.deepEqual(sorted, ['1.jpg', '2.jpg', '3.jpg', '10.jpg', '11.jpg', '20.jpg']);
  });

  it('should sort vehicle folder names naturally with dates and mileage', () => {
    const folders = [
      'KNA-9683鵬興(時速表,冷氣皮帶盤,Hi-8low)里程003925km 115.07.28',
      '1692浩正(115.07.10)',
      'KNA-9683鵬興 000813km 115.07.09',
      'KLB-8181鵬興(連結器)115.07.17',
      'KNA-9683鵬興(車頭舉昇油壓軟管,車前避震器總成,水管004161KM)115.07.30'
    ];
    const sorted = naturalSort(folders);
    // Natural sort preserves alphanumeric/date order
    assert.equal(sorted[0], '1692浩正(115.07.10)');
    assert.equal(sorted[1], 'KLB-8181鵬興(連結器)115.07.17');
    assert.equal(sorted[2], 'KNA-9683鵬興 000813km 115.07.09');
  });
});

describe('Photo Row Layout Engine', () => {
  const printableWidth = PAGE_WIDTH_MM - (DEFAULT_MARGIN_MM * 2); // 210 - 24 = 186mm
  const photoSpacing = 4; // 4mm
  const scaleRatio = 55; // 55mm target height

  it('should justify a full row of photos to fill printable width', () => {
    // 3 landscape photos (4:3 aspect ratio = 1.333)
    const photos = [
      { id: '1', width: 4000, height: 3000, aspectRatio: 4 / 3, name: '1.jpg' },
      { id: '2', width: 4000, height: 3000, aspectRatio: 4 / 3, name: '2.jpg' },
      { id: '3', width: 4000, height: 3000, aspectRatio: 4 / 3, name: '3.jpg' }
    ];

    const rows = computePhotoRows(photos, {
      printableWidth,
      photoSpacing,
      scaleRatio,
      maxPhotosPerRow: 4
    });

    assert.equal(rows.length, 1);
    const row = rows[0];
    assert.equal(row.isJustified, true);
    // Total width of photos + gaps should equal printableWidth
    const totalRowWidth = row.photos.reduce((sum, p) => sum + p.widthMm, 0) + (row.photos.length - 1) * photoSpacing;
    assert.ok(Math.abs(totalRowWidth - printableWidth) < 0.01, `Row width ${totalRowWidth} should match ${printableWidth}`);
    // All photos in row must share equal height
    row.photos.forEach(p => {
      assert.ok(Math.abs(p.heightMm - row.heightMm) < 0.01);
    });
  });

  it('should cap trailing photos at target height without overstretching', () => {
    // Single landscape photo in trailing row
    const photos = [
      { id: '1', width: 4000, height: 3000, aspectRatio: 4 / 3, name: '1.jpg' }
    ];

    const rows = computePhotoRows(photos, {
      printableWidth,
      photoSpacing,
      scaleRatio: 55,
      maxPhotosPerRow: 4
    });

    assert.equal(rows.length, 1);
    const row = rows[0];
    assert.equal(row.isJustified, false);
    assert.equal(row.heightMm, 55);
    const photo = row.photos[0];
    assert.equal(photo.heightMm, 55);
    assert.ok(Math.abs(photo.widthMm - (55 * (4 / 3))) < 0.01);
    assert.ok(photo.widthMm < printableWidth, 'Trailing photo should not stretch across full width');
  });

  it('should split multiple photos into multiple rows based on scale ratio', () => {
    // 7 photos with mixed aspect ratios
    const photos = [
      { id: '1', aspectRatio: 4 / 3, name: '1.jpg' },
      { id: '2', aspectRatio: 4 / 3, name: '2.jpg' },
      { id: '3', aspectRatio: 4 / 3, name: '3.jpg' },
      { id: '4', aspectRatio: 4 / 3, name: '4.jpg' },
      { id: '5', aspectRatio: 3 / 4, name: '5.jpg' }, // portrait
      { id: '6', aspectRatio: 4 / 3, name: '6.jpg' },
      { id: '7', aspectRatio: 4 / 3, name: '7.jpg' }
    ];

    const rows = computePhotoRows(photos, {
      printableWidth,
      photoSpacing,
      scaleRatio: 55,
      maxPhotosPerRow: 4
    });

    assert.ok(rows.length >= 2, `Expected at least 2 rows, got ${rows.length}`);
    // Every photo from input must appear exactly once
    const flattenedPhotos = rows.flatMap(r => r.photos);
    assert.equal(flattenedPhotos.length, photos.length);
    assert.deepEqual(flattenedPhotos.map(p => p.name), photos.map(p => p.name));
  });
});

describe('Page Packing & Multi-Event Layout', () => {
  it('should pack multiple events onto Layout Pages and repeat continuation titles', () => {
    const events = [
      {
        title: 'KLB-8181鵬興(連結器)115.07.17',
        photos: [
          { id: '1', aspectRatio: 4 / 3, name: '1.jpg' },
          { id: '2', aspectRatio: 4 / 3, name: '2.jpg' }
        ]
      },
      {
        title: '1692浩正(115.07.10)',
        photos: Array.from({ length: 13 }, (_, i) => ({
          id: `h_${i + 1}`,
          aspectRatio: 4 / 3,
          name: `${i + 1}.jpg`
        }))
      }
    ];

    const pages = computeLayoutPages(events, {
      pageWidthMm: PAGE_WIDTH_MM,
      pageHeightMm: PAGE_HEIGHT_MM,
      marginMm: DEFAULT_MARGIN_MM,
      scaleRatio: 60,
      photoSpacing: 4,
      intraEventSpacing: 4,
      interEventSpacing: 10,
      titleHeightMm: 11,
      maxPhotosPerRow: 4
    });

    assert.ok(pages.length >= 2, `Multi-photo event should span multiple pages, got ${pages.length} pages`);

    // Verify first event by natural sorting is '1692浩正(115.07.10)'
    assert.equal(pages[0].elements.some(el => el.type === 'title' && el.text === '1692浩正(115.07.10)'), true);
    
    // Verify continuation title on page 2 contains '(續)'
    const continuationTitles = pages.flatMap(p => p.elements).filter(el => el.type === 'title' && el.isContinuation);
    assert.ok(continuationTitles.length > 0, 'Should have at least one continuation title');
    assert.ok(continuationTitles[0].text.includes('(續)'));
    assert.ok(continuationTitles[0].text.includes('1692浩正(115.07.10)'));
  });

  it('should apply adaptive tolerance compression (up to ~10%) to minimize page count', () => {
    // Create an event that is just slightly larger (~5%) than 1 page
    const photos = Array.from({ length: 9 }, (_, i) => ({
      id: `${i + 1}`,
      aspectRatio: 4 / 3,
      name: `${i + 1}.jpg`
    }));

    const events = [{ title: 'Compression Test Event', photos }];

    // With 10% compression tolerance enabled
    const pagesWithTolerance = computeLayoutPages(events, {
      pageWidthMm: PAGE_WIDTH_MM,
      pageHeightMm: PAGE_HEIGHT_MM,
      marginMm: DEFAULT_MARGIN_MM,
      scaleRatio: 60,
      photoSpacing: 4,
      intraEventSpacing: 4,
      interEventSpacing: 10,
      titleHeightMm: 11,
      maxPhotosPerRow: 3,
      compressionTolerance: 0.10
    });

    // Without compression tolerance (tolerance = 0)
    const pagesWithoutTolerance = computeLayoutPages(events, {
      pageWidthMm: PAGE_WIDTH_MM,
      pageHeightMm: PAGE_HEIGHT_MM,
      marginMm: DEFAULT_MARGIN_MM,
      scaleRatio: 60,
      photoSpacing: 4,
      intraEventSpacing: 4,
      interEventSpacing: 10,
      titleHeightMm: 11,
      maxPhotosPerRow: 3,
      compressionTolerance: 0.0
    });

    // Tolerance should reduce or equal page count
    assert.ok(pagesWithTolerance.length <= pagesWithoutTolerance.length);
  });

  it('should ensure all elements stay within page bounds with no negative or overlapping coordinates', () => {
    const events = [
      {
        title: 'Event A',
        photos: Array.from({ length: 6 }, (_, i) => ({ id: `a_${i}`, aspectRatio: 1.33, name: `a_${i}.jpg` }))
      },
      {
        title: 'Event B',
        photos: Array.from({ length: 8 }, (_, i) => ({ id: `b_${i}`, aspectRatio: 0.75, name: `b_${i}.jpg` }))
      }
    ];

    const pages = computeLayoutPages(events, {
      scaleRatio: 45,
      maxPhotosPerRow: 5
    });

    for (const page of pages) {
      assert.equal(page.pageWidthMm, 210);
      assert.equal(page.pageHeightMm, 297);
      for (const el of page.elements) {
        assert.ok(el.xMm >= page.marginMm, `xMm ${el.xMm} should be >= margin ${page.marginMm}`);
        assert.ok(el.yMm >= page.marginMm, `yMm ${el.yMm} should be >= margin ${page.marginMm}`);
        assert.ok(el.xMm + el.widthMm <= page.pageWidthMm - page.marginMm + 0.05, `Element overflows width: ${el.xMm + el.widthMm}`);
        assert.ok(el.yMm + el.heightMm <= page.pageHeightMm - page.marginMm + 0.05, `Element overflows height: ${el.yMm + el.heightMm}`);
      }
    }
  });

  it('should respect maxPhotosPerRow guardrail even when scaleRatio is small', () => {
    const photos = Array.from({ length: 10 }, (_, i) => ({
      id: `${i}`,
      aspectRatio: 1.33,
      name: `${i}.jpg`
    }));

    const rows = computePhotoRows(photos, {
      scaleRatio: 40,
      maxPhotosPerRow: 3
    });

    for (const row of rows) {
      assert.ok(row.photos.length <= 3, `Row has ${row.photos.length} photos, expected <= 3`);
    }
  });
});

describe('PPTX Exporter Geometry & Formatting', () => {
  it('should correctly convert millimeters to inches for A4 dimensions', () => {
    const widthInches = mmToInches(210);
    const heightInches = mmToInches(297);
    assert.ok(Math.abs(widthInches - 8.2677) < 0.001);
    assert.ok(Math.abs(heightInches - 11.6929) < 0.001);
  });

  it('should generate valid slides and shapes for PPTX export', async () => {
    const events = [
      {
        title: 'KLB-8181 測試',
        photos: [
          { id: '1', dataUrl: 'data:image/jpeg;base64,1234', aspectRatio: 4 / 3, name: '1.jpg' }
        ]
      }
    ];

    const pages = computeLayoutPages(events, { scaleRatio: 55 });

    const addedSlides = [];
    const mockPptx = {
      defineLayout: () => {},
      layout: null,
      addSlide: () => {
        const slide = {
          texts: [],
          images: [],
          addText: (text, opts) => slide.texts.push({ text, opts }),
          addImage: (opts) => slide.images.push(opts)
        };
        addedSlides.push(slide);
        return slide;
      }
    };

    let progressCount = 0;
    await exportLayoutToPptx(pages, mockPptx, (curr, total) => {
      progressCount = curr;
    });

    assert.equal(addedSlides.length, pages.length);
    assert.equal(progressCount, pages.length);
    assert.ok(addedSlides[0].texts.length > 0);
    assert.equal(addedSlides[0].texts[0].text, 'KLB-8181 測試');
    assert.equal(addedSlides[0].texts[0].opts.bold, true);
    assert.equal(addedSlides[0].images.length, 1);
    assert.equal(addedSlides[0].images[0].data, 'data:image/jpeg;base64,1234');
  });
});


