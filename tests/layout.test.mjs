import test from 'node:test';
import assert from 'node:assert/strict';
import { computeLayout, naturalSort, calculatePhotoDimensions, packEventPhotos, estimateTitleHeight, getPageCountRange, findMaxPhotoAreaForPageCount, extractVendor, calculateDocTitleFontSize } from '../src/layout-engine.js';

test('naturalSort orders strings with numeric segments correctly', () => {
  const input = [
    'KNA-9683鵬興(時速表)里程003925km 115.07.28',
    '1692浩正(115.07.10)',
    'KNA-9683鵬興 000813km 115.07.09',
    'KLB-8181鵬興(連結器)115.07.17'
  ];
  const sorted = naturalSort(input);
  assert.equal(sorted[0], '1692浩正(115.07.10)');
  assert.equal(sorted[1], 'KLB-8181鵬興(連結器)115.07.17');
  assert.equal(sorted[2], 'KNA-9683鵬興 000813km 115.07.09');
  assert.equal(sorted[3], 'KNA-9683鵬興(時速表)里程003925km 115.07.28');
});

test('calculatePhotoDimensions clamps width to maxPrintableWidth for ultra-wide panorama photos', () => {
  const { w, h, aspectRatio } = calculatePhotoDimensions(10000, 1000, 4500, 190);
  assert.equal(w, 190);
  assert.equal(h, 19);
  assert.equal(aspectRatio, 10);
});

test('computeLayout scales photos to equal surface area preserving aspect ratio with 90-degree rotation evaluation', () => {
  const events = [
    {
      title: 'Event 1',
      photos: [
        { id: 'p1', name: 'landscape.jpg', width: 4000, height: 3000 }, // r = 4/3
        { id: 'p2', name: 'portrait.jpg', width: 3000, height: 4000 }   // r = 3/4
      ]
    }
  ];

  const pages = computeLayout(events, { photoAreaCm2: 28 });

  assert.equal(pages.length, 1);
  const page = pages[0];
  const photos = page.items.filter(i => i.type === 'photo');
  assert.equal(photos.length, 2);

  // Area w * h should be ~2800 mm²
  assert.ok(Math.abs(photos[0].width * photos[0].height - 2800) < 5);
  assert.ok(Math.abs(photos[1].width * photos[1].height - 2800) < 5);

  // Landscape aspect ratio preserved (either 4/3 or rotated 3/4)
  const r0 = photos[0].width / photos[0].height;
  assert.ok(Math.abs(r0 - 4/3) < 0.05 || Math.abs(r0 - 3/4) < 0.05);

  const r1 = photos[1].width / photos[1].height;
  assert.ok(Math.abs(r1 - 4/3) < 0.05 || Math.abs(r1 - 3/4) < 0.05);
});

test('computeLayout respects 2mm intra-photo spacing and horizontally centers cluster', () => {
  const events = [
    {
      title: 'Event Centering',
      photos: [
        { id: 'p1', name: '1.jpg', width: 4000, height: 3000 },
        { id: 'p2', name: '2.jpg', width: 4000, height: 3000 }
      ]
    }
  ];

  const pages = computeLayout(events, { photoAreaCm2: 28 });
  const page = pages[0];
  const photos = page.items.filter(i => i.type === 'photo');

  // Intra-photo spacing is 2mm
  const spacing = photos[1].x - (photos[0].x + photos[0].width);
  assert.ok(Math.abs(spacing - 2) < 0.01);

  // Cluster is centered horizontally in printable width 190mm (between margin 10 and 200)
  const leftMargin = photos[0].x;
  const rightMargin = 210 - (photos[1].x + photos[1].width);
  assert.ok(Math.abs(leftMargin - rightMargin) < 0.1);
});

test('computeLayout vertically isolates multiple full-width atomic events with inter-event spacing', () => {
  const events = [
    {
      title: 'Event A Full',
      photos: [
        { id: 'a1', name: 'a1.jpg', width: 4000, height: 3000 },
        { id: 'a2', name: 'a2.jpg', width: 4000, height: 3000 },
        { id: 'a3', name: 'a3.jpg', width: 4000, height: 3000 }
      ]
    },
    {
      title: 'Event B Full',
      photos: [
        { id: 'b1', name: 'b1.jpg', width: 4000, height: 3000 },
        { id: 'b2', name: 'b2.jpg', width: 4000, height: 3000 },
        { id: 'b3', name: 'b3.jpg', width: 4000, height: 3000 }
      ]
    }
  ];

  const pages = computeLayout(events, { photoAreaCm2: 28 });
  assert.equal(pages.length, 1);
  const titles = pages[0].items.filter(i => i.type === 'title');
  assert.equal(titles.length, 2);
  // Events are stacked vertically, second event below the first with at least inter-event spacing (9mm)
  assert.ok(titles[1].y > titles[0].y + 10);
});

test('packEventPhotos packs mixed portrait and landscape photos with 90-degree rotation', () => {
  const photos = [
    { id: 'p1', name: 'portrait.jpg', w0: 45.8, h0: 61.1, w90: 61.1, h90: 45.8 },
    { id: 'p2', name: 'landscape1.jpg', w0: 61.1, h0: 45.8, w90: 45.8, h90: 61.1 },
    { id: 'p3', name: 'landscape2.jpg', w0: 61.1, h0: 45.8, w90: 45.8, h90: 61.1 }
  ];

  const result = packEventPhotos(photos, 190, Infinity, 2);
  assert.equal(result.placedPhotos.length, 3);
  assert.equal(result.unplacedPhotos.length, 0);

  // All photos placed compactly within printable width
  assert.ok(result.clusterWidth <= 190);
  assert.ok(result.clusterHeight < 100);
});

test('computeLayout enforces event atomicity (no cross-page split for single-page events)', () => {
  // Construct 2 events where Event 1 takes most of Page 1.
  // Event 2 is an atomic event that fits on a single page, so it should move completely to Page 2.
  const photosEvent1 = Array.from({ length: 12 }, (_, i) => ({
    id: `p1_${i}`, name: `${i}.jpg`, width: 4000, height: 3000
  }));

  const photosEvent2 = Array.from({ length: 6 }, (_, i) => ({
    id: `p2_${i}`, name: `p2_${i}.jpg`, width: 4000, height: 3000
  }));

  const events = [
    { title: 'Event 1 Large', photos: photosEvent1 },
    { title: 'Event 2 Atomic', photos: photosEvent2 }
  ];

  const pages = computeLayout(events, { photoAreaCm2: 28 });
  assert.equal(pages.length, 2);
  assert.equal(pages[0].items.filter(i => i.type === 'title')[0].text, 'Event 1 Large');
  assert.equal(pages[1].items.filter(i => i.type === 'title')[0].text, 'Event 2 Atomic');
});

test('computeLayout repeats Event Title with continuation suffix on multi-page oversized event', () => {
  const photos = Array.from({ length: 20 }, (_, i) => ({
    id: `p_${i}`, name: `${i}.jpg`, width: 4000, height: 3000
  }));

  const events = [{ title: 'Oversized Long Event', photos }];
  const pages = computeLayout(events, { photoAreaCm2: 28 });

  assert.ok(pages.length >= 2);
  const p1Titles = pages[0].items.filter(i => i.type === 'title');
  const p2Titles = pages[1].items.filter(i => i.type === 'title');

  assert.equal(p1Titles[0].text, 'Oversized Long Event');
  assert.equal(p1Titles[0].isContinuation, false);

  assert.equal(p2Titles[0].text, 'Oversized Long Event (續)');
  assert.equal(p2Titles[0].isContinuation, true);
});

test('computeLayout dynamically recalculates page count across Photo Area slider values', () => {
  const photos = Array.from({ length: 8 }, (_, i) => ({
    id: `p_${i}`, name: `${i}.jpg`, width: 4000, height: 3000
  }));
  const events = [{ title: 'Scaling Event', photos }];

  const pages20 = computeLayout(events, { photoAreaCm2: 20 });
  const pages60 = computeLayout(events, { photoAreaCm2: 60 });

  // Smaller area should require equal or fewer pages than huge area
  assert.ok(pages20.length <= pages60.length);
});

test('computeLayout guarantees no photo bounding box collisions and all coordinates within printable boundaries', () => {
  const events = [
    {
      title: 'Event 1 Small',
      photos: [{ id: 'e1_1', name: '1.jpg', width: 4000, height: 3000 }]
    },
    {
      title: 'Event 2 Small',
      photos: [{ id: 'e2_1', name: '2.jpg', width: 3000, height: 4000 }]
    },
    {
      title: 'Event 3 Medium Mixed',
      photos: [
        { id: 'e3_1', name: '3a.jpg', width: 4000, height: 3000 },
        { id: 'e3_2', name: '3b.jpg', width: 3000, height: 4000 },
        { id: 'e3_3', name: '3c.jpg', width: 4000, height: 3000 },
        { id: 'e3_4', name: '3d.jpg', width: 4000, height: 3000 }
      ]
    },
    {
      title: 'Event 4 Large',
      photos: Array.from({ length: 12 }, (_, i) => ({
        id: `e4_${i}`, name: `e4_${i}.jpg`, width: (i % 2 === 0 ? 4000 : 3000), height: (i % 2 === 0 ? 3000 : 4000)
      }))
    }
  ];

  const pages = computeLayout(events, { photoAreaCm2: 28 });
  assert.ok(pages.length >= 2);

  for (const page of pages) {
    const photos = page.items.filter(i => i.type === 'photo');

    for (let i = 0; i < photos.length; i++) {
      const pA = photos[i];

      // Printable area boundary check (margin 10mm on 210x297 page)
      assert.ok(pA.x >= 9.99, `Photo x ${pA.x} must be >= 10mm`);
      assert.ok(pA.x + pA.width <= 200.01, `Photo right edge ${pA.x + pA.width} must be <= 200mm`);
      assert.ok(pA.y >= 9.99, `Photo y ${pA.y} must be >= 10mm`);
      assert.ok(pA.y + pA.height <= 287.01, `Photo bottom edge ${pA.y + pA.height} must be <= 287mm`);

      // Collision check with other photos on same page
      for (let j = i + 1; j < photos.length; j++) {
        const pB = photos[j];
        const overlapX = (pA.x < pB.x + pB.width - 0.01) && (pA.x + pA.width > pB.x + 0.01);
        const overlapY = (pA.y < pB.y + pB.height - 0.01) && (pA.y + pA.height > pB.y + 0.01);
        assert.ok(!(overlapX && overlapY), `Collision detected between photo ${pA.photoId} and ${pB.photoId} on page ${page.pageIndex}`);
      }
    }
  }
});

test('BFD bin packing packs multiple atomic events into minimal pages', () => {
  const mkPhotos = (prefix, count) => Array.from({ length: count }, (_, i) => ({
    id: `${prefix}_${i}`, name: `${prefix}_${i}.jpg`, width: 4000, height: 3000
  }));

  const events = [
    { title: 'Event A (4 photos)', photos: mkPhotos('a', 4) },
    { title: 'Event B (4 photos)', photos: mkPhotos('b', 4) },
    { title: 'Event C (3 photos)', photos: mkPhotos('c', 3) },
    { title: 'Event D (2 photos)', photos: mkPhotos('d', 2) }
  ];

  const pages = computeLayout(events, { photoAreaCm2: 28 });
  assert.ok(pages.length <= 2, `BFD should pack 13 photos across 4 events into <= 2 pages (got ${pages.length})`);
});

test('multiline long titles wrap correctly and do NOT overlap with photos underneath', () => {
  const longTitle = '01 柴油引擎排氣系統微粒過濾器 (DPF) 及尿素噴射閥清潔與感測器校正更換作業流程紀錄';
  const events = [
    {
      title: longTitle,
      photos: [
        { id: 'long_1', name: '1.jpg', width: 4000, height: 3000 },
        { id: 'long_2', name: '2.jpg', width: 4000, height: 3000 }
      ]
    }
  ];

  const pages = computeLayout(events, { photoAreaCm2: 28 });
  assert.equal(pages.length, 1);

  const page = pages[0];
  const titleItem = page.items.find(i => i.type === 'title');
  const photos = page.items.filter(i => i.type === 'photo');

  // Title with 45+ CJK chars should wrap to at least 2 lines (height >= 15mm)
  assert.ok(titleItem.height >= 15, `Title height (${titleItem.height}mm) should be >= 15mm for wrapped text`);

  // Every photo must start strictly below titleItem.y + titleItem.height
  for (const photo of photos) {
    assert.ok(
      photo.y >= titleItem.y + titleItem.height + 0.49,
      `Photo Y (${photo.y}mm) must be >= title bottom (${titleItem.y + titleItem.height}mm) + titleSpacing`
    );
  }
});

test('computeLayout pairs small 1-photo and 2-photo events side-by-side on the same row with 6mm gap', () => {
  const events = [
    {
      title: 'Event Left (1 photo)',
      photos: [{ id: 'l_1', name: 'left1.jpg', width: 4000, height: 3000 }]
    },
    {
      title: 'Event Right (1 photo)',
      photos: [{ id: 'r_1', name: 'right1.jpg', width: 4000, height: 3000 }]
    }
  ];

  const pages = computeLayout(events, { photoAreaCm2: 28 });
  assert.equal(pages.length, 1);

  const page = pages[0];
  const titles = page.items.filter(i => i.type === 'title');
  const photos = page.items.filter(i => i.type === 'photo');

  assert.equal(titles.length, 2);
  assert.equal(photos.length, 2);

  const leftTitle = titles.find(t => t.text === 'Event Left (1 photo)');
  const rightTitle = titles.find(t => t.text === 'Event Right (1 photo)');

  assert.ok(leftTitle, 'Left title must exist');
  assert.ok(rightTitle, 'Right title must exist');

  // Left column width = 92mm, starting at x = 10mm
  assert.ok(Math.abs(leftTitle.x - 10) < 0.1, `Left title X should be 10 (got ${leftTitle.x})`);
  assert.ok(Math.abs(leftTitle.width - 92) < 0.1, `Left title width should be 92 (got ${leftTitle.width})`);

  // Right column width = 92mm, starting at x = 108mm (10 + 92 + 6)
  assert.ok(Math.abs(rightTitle.x - 108) < 0.1, `Right title X should be 108 (got ${rightTitle.x})`);
  assert.ok(Math.abs(rightTitle.width - 92) < 0.1, `Right title width should be 92 (got ${rightTitle.width})`);

  // Same starting Y for both titles in the paired row
  assert.ok(Math.abs(leftTitle.y - rightTitle.y) < 0.1, 'Both titles in pair should share top Y');

  // Left photo in left column (x >= 10, x + w <= 102)
  const leftPhoto = photos.find(p => p.photoId === 'l_1');
  assert.ok(leftPhoto.x >= 9.99 && leftPhoto.x + leftPhoto.width <= 102.01, `Left photo must be within [10, 102] (got x=${leftPhoto.x}, w=${leftPhoto.width})`);

  // Right photo in right column (x >= 108, x + w <= 200)
  const rightPhoto = photos.find(p => p.photoId === 'r_1');
  assert.ok(rightPhoto.x >= 107.99 && rightPhoto.x + rightPhoto.width <= 200.01, `Right photo must be within [108, 200] (got x=${rightPhoto.x}, w=${rightPhoto.width})`);
});

test('computeLayout handles odd number of small events by pairing pairs and rendering remainder full-width', () => {
  const events = [
    { title: 'Small 1', photos: [{ id: 's1', name: 's1.jpg', width: 4000, height: 3000 }] },
    { title: 'Small 2', photos: [{ id: 's2', name: 's2.jpg', width: 4000, height: 3000 }] },
    { title: 'Small 3 (Remainder)', photos: [{ id: 's3', name: 's3.jpg', width: 4000, height: 3000 }] }
  ];

  const pages = computeLayout(events, { photoAreaCm2: 28 });
  assert.equal(pages.length, 1);

  const page = pages[0];
  const titles = page.items.filter(i => i.type === 'title');
  assert.equal(titles.length, 3);

  const t1 = titles.find(t => t.text === 'Small 1');
  const t2 = titles.find(t => t.text === 'Small 2');
  const t3 = titles.find(t => t.text === 'Small 3 (Remainder)');

  // t1 and t2 are paired side-by-side
  assert.ok(Math.abs(t1.width - 92) < 0.1);
  assert.ok(Math.abs(t2.width - 92) < 0.1);
  assert.ok(Math.abs(t1.y - t2.y) < 0.1);

  // t3 is rendered full-width (190mm)
  assert.ok(Math.abs(t3.width - 190) < 0.1);
  assert.ok(Math.abs(t3.x - 10) < 0.1);
});

test('computeLayout pairs 1-photo event with 2-photo event and correctly computes combined height without photo collision', () => {
  const events = [
    {
      title: 'Event 1 (1 photo)',
      photos: [{ id: 'e1_1', name: '1.jpg', width: 4000, height: 3000 }]
    },
    {
      title: 'Event 2 (2 photos)',
      photos: [
        { id: 'e2_1', name: '2a.jpg', width: 4000, height: 3000 },
        { id: 'e2_2', name: '2b.jpg', width: 4000, height: 3000 }
      ]
    }
  ];

  const pages = computeLayout(events, { photoAreaCm2: 28 });
  assert.equal(pages.length, 1);

  const page = pages[0];
  const photos = page.items.filter(i => i.type === 'photo');
  assert.equal(photos.length, 3);

  // Verify no collisions between any photos
  for (let i = 0; i < photos.length; i++) {
    for (let j = i + 1; j < photos.length; j++) {
      const pA = photos[i];
      const pB = photos[j];
      const overlapX = (pA.x < pB.x + pB.width - 0.01) && (pA.x + pA.width > pB.x + 0.01);
      const overlapY = (pA.y < pB.y + pB.height - 0.01) && (pA.y + pA.height > pB.y + 0.01);
      assert.ok(!(overlapX && overlapY), `Collision between ${pA.photoId} and ${pB.photoId}`);
    }
  }
});

test('computeLayout wraps long title within 92mm column width for paired event', () => {
  const longTitle = '更換煞車總泵、真空輔助器、油管及全車煞車油循環清洗作業紀錄';
  const events = [
    {
      title: longTitle,
      photos: [{ id: 'w1', name: 'w1.jpg', width: 4000, height: 3000 }]
    },
    {
      title: 'Short Title',
      photos: [{ id: 'w2', name: 'w2.jpg', width: 4000, height: 3000 }]
    }
  ];

  const pages = computeLayout(events, { photoAreaCm2: 28 });
  assert.equal(pages.length, 1);

  const page = pages[0];
  const longTitleItem = page.items.find(i => i.text === longTitle);
  assert.ok(longTitleItem, 'Long title item must exist');
  assert.ok(Math.abs(longTitleItem.width - 92) < 0.1, 'Title width should be 92mm in pair');
  // Long title (26 CJK chars) in 92mm should wrap to at least 2 lines (>= 15mm)
  assert.ok(longTitleItem.height >= 15, `Long title height in 92mm column should be >= 15mm (got ${longTitleItem.height})`);

  // Photo must be below title + titleSpacing
  const photo1 = page.items.find(i => i.photoId === 'w1');
  assert.ok(photo1.y >= longTitleItem.y + longTitleItem.height + 0.49);
});

test('estimateTitleHeight accurately estimates single line titles without overestimating to multiple lines', () => {
  // Title that fits within 92mm (~15-16 CJK chars or typical repair folder names)
  assert.equal(estimateTitleHeight('1692浩正(115.07.10)', 92), 7.5);
  assert.equal(estimateTitleHeight('KLB-8181鵬興(連結器)115.07.17', 92), 7.5);

  // Title that fits within 190mm full width (~32-34 CJK chars)
  assert.equal(estimateTitleHeight('KNA-9683鵬興(時速表)里程003925km 115.07.28 作業紀錄', 190), 7.5);

  // Long titles that truly exceed column width wrap accurately
  assert.equal(estimateTitleHeight('更換煞車總泵、真空輔助器、油管及全車煞車油循環清洗作業紀錄', 92), 15); // 2 lines
  assert.equal(estimateTitleHeight('01 柴油引擎排氣系統微粒過濾器 (DPF) 及尿素噴射閥清潔與感測器校正更換作業流程紀錄', 190), 15); // 2 lines
});

test('getPageCountRange returns range from 1 to number of events', () => {
  const mkPhotos = (count) => Array.from({ length: count }, (_, i) => ({
    id: `p_${i}`, name: `${i}.jpg`, width: 4000, height: 3000
  }));

  const events = [
    { title: 'Event 1', photos: mkPhotos(2) },
    { title: 'Event 2', photos: mkPhotos(2) },
    { title: 'Event 3', photos: mkPhotos(2) },
    { title: 'Event 4', photos: mkPhotos(2) }
  ];

  const range = getPageCountRange(events);
  assert.equal(range.minPages, 1);
  assert.equal(range.maxPages, 4);
});

test('findMaxPhotoAreaForPageCount finds maximum photo area for each page count from 1 to N without 15-60 limit', () => {
  const mkPhotos = (prefix, count) => Array.from({ length: count }, (_, i) => ({
    id: `${prefix}_${i}`, name: `${prefix}_${i}.jpg`, width: 4000, height: 3000
  }));

  const events = [
    { title: 'Event A', photos: mkPhotos('a', 2) },
    { title: 'Event B', photos: mkPhotos('b', 2) },
    { title: 'Event C', photos: mkPhotos('c', 2) }
  ];

  const range = getPageCountRange(events);
  assert.equal(range.minPages, 1);
  assert.equal(range.maxPages, 3);

  let prevArea = 0;
  for (let targetPages = range.minPages; targetPages <= range.maxPages; targetPages++) {
    const result = findMaxPhotoAreaForPageCount(events, targetPages);
    assert.ok(result.pageCount <= targetPages, `Resulting page count (${result.pageCount}) must be <= targetPages (${targetPages})`);
    assert.ok(result.photoAreaCm2 >= 1);
    // As target pages increase, allowed maximum photo area should increase or stay same
    assert.ok(result.photoAreaCm2 >= prevArea, `Area at ${targetPages} pages (${result.photoAreaCm2}) should be >= area at ${targetPages - 1} pages (${prevArea})`);
    prevArea = result.photoAreaCm2;
  }
});

test('findMaxPhotoAreaForPageCount handles edge cases cleanly', () => {
  // Empty events
  const emptyResult = findMaxPhotoAreaForPageCount([], 3);
  assert.equal(emptyResult.pageCount, 0);
  assert.equal(emptyResult.photoAreaCm2, 1);

  // Single photo in 1 event
  const singleEvent = [{ title: 'Single', photos: [{ id: '1', name: '1.jpg', width: 4000, height: 3000 }] }];
  const singleResult = findMaxPhotoAreaForPageCount(singleEvent, 1);
  assert.equal(singleResult.pageCount, 1);
  assert.ok(singleResult.photoAreaCm2 > 60, `Single photo on 1 page can expand beyond 60cm² (got ${singleResult.photoAreaCm2}cm²)`);
});

test('extractVendor extracts vendor correctly from vehicle folder names and returns empty for generic names', () => {
  // Standard format from 11510: [Vehicle Plate]([Vendor])[Repair Items]...
  assert.equal(extractVendor('017-Y3(鵬興)更換煞車鼓789315KM 115.10.28'), '鵬興');
  assert.equal(extractVendor('KLB-8130(鵬興)更換副水箱.變速箱高低檔作動軸蓋115.10.27'), '鵬興');
  assert.equal(extractVendor('KLB-8205(鵬興)排檔模組115.10.19'), '鵬興');
  assert.equal(extractVendor('KLB-9383(志發板台)子車修理護柵.309936KM 115.10.08'), '志發板台');
  assert.equal(extractVendor('KNA-9683(福滿電機)更換高壓冷氣管電線16616KM 115.10.20'), '福滿電機');
  assert.equal(extractVendor('KNB-7113(福滿電機)更換電瓶,發電機417165KM  115.10.28'), '福滿電機');
  assert.equal(extractVendor('KNC-8860(福滿電機)散熱片.冷氣風箱.白干 115.10.31'), '福滿電機');

  // Fallback format
  assert.equal(extractVendor('1692浩正(115.07.10)'), '浩正');
  assert.equal(extractVendor('KLB-8181鵬興(連結器)115.07.17'), '鵬興');
  assert.equal(extractVendor('KLB-9559板台65-HS鵬興(115.07.10)'), '鵬興');
  assert.equal(extractVendor('KNA-9683鵬興 000813km 115.07.09'), '鵬興');
  assert.equal(extractVendor('KNB-7113 A3板台鵬興(更換風龜)403497KM(115.07.10)'), '鵬興');
  assert.equal(extractVendor('KNB-7317博學台糖加油站救車(更換駐車開關)102008km 115.07.10'), '博學');
  assert.equal(extractVendor('KNB-7317昇興水箱(水箱，集風罩，上水管,中冷器)115.07.28'), '昇興水箱');

  // Generic non-vendor names
  assert.equal(extractVendor('Small 1'), '');
  assert.equal(extractVendor('Event Left (1 photo)'), '');
  assert.equal(extractVendor('更換煞車總泵'), '');
});

test('computeLayout groups 11510 standard format events by vendor contiguously with vendor-isolated pairing', () => {
  const events = [
    { title: '017-Y3(鵬興)更換煞車鼓789315KM 115.10.28', photos: [{ id: '1', name: '1.jpg', width: 4000, height: 3000 }, { id: '2', name: '2.jpg', width: 4000, height: 3000 }] },
    { title: 'KLB-9383(志發板台)子車修理護柵.309936KM 115.10.08', photos: [{ id: '3', name: '3.jpg', width: 4000, height: 3000 }, { id: '4', name: '4.jpg', width: 4000, height: 3000 }] },
    { title: 'KLB-8205(鵬興)排檔模組115.10.19', photos: [{ id: '5', name: '5.jpg', width: 4000, height: 3000 }, { id: '6', name: '6.jpg', width: 4000, height: 3000 }] },
    { title: 'KNA-9683(福滿電機)更換高壓冷氣管電線16616KM 115.10.20', photos: [{ id: '7', name: '7.jpg', width: 4000, height: 3000 }] },
    { title: 'KNC-8860(福滿電機)散熱片.冷氣風箱.白干 115.10.31', photos: [{ id: '8', name: '8.jpg', width: 4000, height: 3000 }] }
  ];

  const pages = computeLayout(events, { photoAreaCm2: 28 });
  const allTitles = [];
  pages.forEach(p => allTitles.push(...p.items.filter(i => i.type === 'title')));

  const px1 = allTitles.find(t => t.eventTitle.includes('017-Y3'));
  const px2 = allTitles.find(t => t.eventTitle.includes('KLB-8205'));
  assert.ok(px1 && px2);
  assert.ok(Math.abs(px1.width - 92) < 0.1);
  assert.ok(Math.abs(px2.width - 92) < 0.1);
  assert.ok(Math.abs(px1.y - px2.y) < 0.1);

  const fm1 = allTitles.find(t => t.eventTitle.includes('KNA-9683'));
  const fm2 = allTitles.find(t => t.eventTitle.includes('KNC-8860'));
  assert.ok(fm1 && fm2);
  assert.ok(Math.abs(fm1.width - 92) < 0.1);
  assert.ok(Math.abs(fm2.width - 92) < 0.1);
  assert.ok(Math.abs(fm1.y - fm2.y) < 0.1);

  const zf = allTitles.find(t => t.eventTitle.includes('KLB-9383'));
  assert.ok(zf);
  assert.ok(Math.abs(zf.width - 190) < 0.1);
});

test('computeLayout groups photos from the same vendor contiguously and prevents cross-vendor interleaving', () => {
  const events = [
    { title: 'KLB-8181鵬興(項目1)', photos: [{ id: 'p1', name: '1.jpg', width: 4000, height: 3000 }, { id: 'p2', name: '2.jpg', width: 4000, height: 3000 }, { id: 'p3', name: '3.jpg', width: 4000, height: 3000 }, { id: 'p4', name: '4.jpg', width: 4000, height: 3000 }] },
    { title: '1692浩正(項目1)', photos: [{ id: 'h1', name: 'h1.jpg', width: 4000, height: 3000 }, { id: 'h2', name: 'h2.jpg', width: 4000, height: 3000 }, { id: 'h3', name: 'h3.jpg', width: 4000, height: 3000 }, { id: 'h4', name: 'h4.jpg', width: 4000, height: 3000 }] },
    { title: 'KLF-1691鵬興(項目2)', photos: [{ id: 'p5', name: '5.jpg', width: 4000, height: 3000 }, { id: 'p6', name: '6.jpg', width: 4000, height: 3000 }, { id: 'p7', name: '7.jpg', width: 4000, height: 3000 }, { id: 'p8', name: '8.jpg', width: 4000, height: 3000 }] }
  ];

  const pages = computeLayout(events, { photoAreaCm2: 45 });
  const eventPages = new Map();
  pages.forEach((page, pIdx) => {
    for (const item of page.items) {
      if (item.type === 'title') {
        if (!eventPages.has(item.eventTitle)) eventPages.set(item.eventTitle, []);
        eventPages.get(item.eventTitle).push(pIdx);
      }
    }
  });

  const p1Pages = eventPages.get('KLB-8181鵬興(項目1)');
  const p2Pages = eventPages.get('KLF-1691鵬興(項目2)');
  const hPages = eventPages.get('1692浩正(項目1)');

  const pxMin = Math.min(...p1Pages, ...p2Pages);
  const pxMax = Math.max(...p1Pages, ...p2Pages);
  const hMin = Math.min(...hPages);
  const hMax = Math.max(...hPages);

  assert.ok(pxMax <= hMin || hMax <= pxMin, 'Vendor events must not interleave across pages');
});

test('computeLayout pairs small events side-by-side ONLY within the same vendor', () => {
  const events = [
    { title: 'KLB-8181鵬興(小件1)', photos: [{ id: 'px1', name: '1.jpg', width: 4000, height: 3000 }] },
    { title: '1692浩正(小件1)', photos: [{ id: 'hz1', name: 'h.jpg', width: 4000, height: 3000 }] },
    { title: 'KLF-1691鵬興(小件2)', photos: [{ id: 'px2', name: '2.jpg', width: 4000, height: 3000 }] }
  ];

  const pages = computeLayout(events, { photoAreaCm2: 28 });
  const allTitles = [];
  pages.forEach(p => allTitles.push(...p.items.filter(i => i.type === 'title')));

  const px1 = allTitles.find(t => t.eventTitle === 'KLB-8181鵬興(小件1)');
  const px2 = allTitles.find(t => t.eventTitle === 'KLF-1691鵬興(小件2)');
  const hz1 = allTitles.find(t => t.eventTitle === '1692浩正(小件1)');

  // px1 and px2 (both 鵬興) should be paired side-by-side (width ~ 92mm, same Y)
  assert.ok(Math.abs(px1.width - 92) < 0.1, 'px1 should be half width (paired)');
  assert.ok(Math.abs(px2.width - 92) < 0.1, 'px2 should be half width (paired)');
  assert.ok(Math.abs(px1.y - px2.y) < 0.1, 'px1 and px2 should share same Y in paired row');

  // hz1 (浩正) is the only event of its vendor, must NOT be paired with 鵬興 (width ~ 190mm)
  assert.ok(Math.abs(hz1.width - 190) < 0.1, 'hz1 must remain full-width and not pair with another vendor');
});

test('calculateDocTitleFontSize maintains 16pt for standard titles and downscales for ultra-long titles to guarantee single-line fit', () => {
  const normalTitle = '11510維修照片';
  const sizeNormal = calculateDocTitleFontSize(normalTitle, 190, 16);
  assert.equal(sizeNormal, 16, 'Normal title should retain default 16pt');

  const longTitle = '這是一個超級長的維修照片根目錄名稱用來測試自動縮小字級功能是否能夠確保只有一行顯示並且不超出列印邊界寬度限制測試文字一二三四五六七八九十';
  const sizeLong = calculateDocTitleFontSize(longTitle, 190, 16);
  assert.ok(sizeLong < 16, 'Long title should scale down below 16pt');
  assert.ok(sizeLong >= 8, 'Font size should not drop below minimum 8pt');

  const titleWithNewlines = '首行標題內容\r\n第二行內容\n第三行內容';
  const sizeWithNewlines = calculateDocTitleFontSize(titleWithNewlines, 190, 16);
  assert.ok(typeof sizeWithNewlines === 'number' && sizeWithNewlines > 0);
});

test('computeLayout renders document title on the very top of first page only with no collision', () => {
  const events = [
    {
      title: '017-Y3(鵬興)維修一',
      photos: [
        { id: 'p1', name: '1.jpg', width: 4000, height: 3000 },
        { id: 'p2', name: '2.jpg', width: 4000, height: 3000 }
      ]
    },
    {
      title: '017-Y3(鵬興)維修二',
      photos: [
        { id: 'p3', name: '3.jpg', width: 4000, height: 3000 },
        { id: 'p4', name: '4.jpg', width: 4000, height: 3000 }
      ]
    }
  ];

  const docTitle = '11510全車維修紀錄照片';
  const pages = computeLayout(events, {
    photoAreaCm2: 28,
    documentTitle: docTitle
  });

  assert.ok(pages.length >= 1, 'Should have at least 1 page');

  // Verify page 0 has document title
  const page0 = pages[0];
  const docTitleItem = page0.items.find(it => it.isDocumentTitle);
  assert.ok(docTitleItem, 'Page 0 must contain the document title');
  assert.equal(docTitleItem.text, docTitle);
  assert.equal(docTitleItem.x, 10);
  assert.equal(docTitleItem.y, 10);
  assert.equal(docTitleItem.width, 190);
  assert.equal(docTitleItem.bold, true);
  assert.equal(docTitleItem.align, 'center');
  assert.equal(docTitleItem.wrap, false);

  // Verify all other items on page 0 start below the document title
  const titleBottom = docTitleItem.y + docTitleItem.height;
  for (const item of page0.items) {
    if (item === docTitleItem) continue;
    assert.ok(
      item.y >= titleBottom,
      `Item of type ${item.type} at y=${item.y} overlaps with document title bottom=${titleBottom}`
    );
  }

  // If there are subsequent pages, verify they do NOT have document title and start at y=10
  if (pages.length > 1) {
    for (let p = 1; p < pages.length; p++) {
      const pageN = pages[p];
      const hasDoc = pageN.items.some(it => it.isDocumentTitle);
      assert.equal(hasDoc, false, `Page ${p + 1} must NOT contain document title`);

      const firstItem = pageN.items[0];
      if (firstItem) {
        assert.ok(Math.abs(firstItem.y - 10) < 0.1, `First item on Page ${p + 1} should start at top margin 10mm`);
      }
    }
  }
});

test('findMaxPhotoAreaForPageCount respects document title space budget', () => {
  const events = [
    {
      title: 'Event A',
      photos: [{ id: 'p1', name: '1.jpg', width: 4000, height: 3000 }]
    }
  ];

  const resWithDoc = findMaxPhotoAreaForPageCount(events, 1, {
    documentTitle: '11510維修照片'
  });

  assert.equal(resWithDoc.pageCount, 1);
  const docItem = resWithDoc.pages[0].items.find(i => i.isDocumentTitle);
  assert.ok(docItem, 'Document title must be present on page 0');
});

