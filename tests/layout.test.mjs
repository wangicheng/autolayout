import test from 'node:test';
import assert from 'node:assert/strict';
import { computeLayout, naturalSort, calculatePhotoDimensions } from '../src/layout-engine.js';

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
  // Ultra-wide 10:1 panorama
  const { w, h, aspectRatio } = calculatePhotoDimensions(10000, 1000, 4500, 190);
  assert.equal(w, 190);
  assert.equal(h, 19);
  assert.equal(aspectRatio, 10);
});

test('computeLayout scales photos to equal surface area preserving aspect ratio', () => {
  const events = [
    {
      title: 'Event 1',
      photos: [
        { id: 'p1', name: 'landscape.jpg', width: 4000, height: 3000 }, // r = 4/3
        { id: 'p2', name: 'portrait.jpg', width: 3000, height: 4000 }   // r = 3/4
      ]
    }
  ];

  const pages = computeLayout(events, { photoAreaCm2: 45 });

  assert.equal(pages.length, 1);
  const page = pages[0];
  const photos = page.items.filter(i => i.type === 'photo');
  assert.equal(photos.length, 2);

  // Area w * h should be ~4500 mm²
  assert.ok(Math.abs(photos[0].width * photos[0].height - 4500) < 1);
  assert.ok(Math.abs(photos[1].width * photos[1].height - 4500) < 1);

  // Landscape aspect ratio preserved
  assert.ok(Math.abs(photos[0].width / photos[0].height - 4/3) < 0.01);
  // Portrait aspect ratio preserved
  assert.ok(Math.abs(photos[1].width / photos[1].height - 3/4) < 0.01);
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

  const pages = computeLayout(events, { photoAreaCm2: 45 });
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

test('computeLayout packs multiple small events onto a single Layout Page', () => {
  const events = [
    {
      title: 'Event A',
      photos: [{ id: 'a1', name: 'a1.jpg', width: 4000, height: 3000 }]
    },
    {
      title: 'Event B',
      photos: [{ id: 'b1', name: 'b1.jpg', width: 4000, height: 3000 }]
    }
  ];

  const pages = computeLayout(events, { photoAreaCm2: 30 });
  assert.equal(pages.length, 1);
  const titles = pages[0].items.filter(i => i.type === 'title');
  assert.equal(titles.length, 2);
  assert.equal(titles[0].text, 'Event A');
  assert.equal(titles[1].text, 'Event B');
  assert.ok(titles[1].y > titles[0].y);
});

test('computeLayout enforces orphan heading prevention', () => {
  // Event 1 has 7 photos (4 shelves: 2 + 2 + 2 + 1), taking ~260mm height on page 1
  // If Event 2 was placed, title + spacing + shelf would exceed 287mm.
  // Orphan prevention pushes Event 2 to page 2.
  const photosEvent1 = Array.from({ length: 7 }, (_, i) => ({
    id: `p1_${i}`, name: `${i}.jpg`, width: 4000, height: 3000
  }));

  const photosEvent2 = [
    { id: 'p2_1', name: 'p2_1.jpg', width: 4000, height: 3000 }
  ];

  const events = [
    { title: 'Event 1 Big', photos: photosEvent1 },
    { title: 'Event 2 Small', photos: photosEvent2 }
  ];

  const pages = computeLayout(events, { photoAreaCm2: 45 });
  assert.equal(pages.length, 2);
  assert.equal(pages[0].items.filter(i => i.type === 'title')[0].text, 'Event 1 Big');
  assert.equal(pages[1].items.filter(i => i.type === 'title')[0].text, 'Event 2 Small');
});

test('computeLayout repeats Event Title with continuation suffix on multi-page event', () => {
  // An event with 10 photos that spans multiple pages
  const photos = Array.from({ length: 10 }, (_, i) => ({
    id: `p_${i}`, name: `${i}.jpg`, width: 4000, height: 3000
  }));

  const events = [{ title: 'Long Event', photos }];
  const pages = computeLayout(events, { photoAreaCm2: 50 });

  assert.ok(pages.length >= 2);
  const p1Titles = pages[0].items.filter(i => i.type === 'title');
  const p2Titles = pages[1].items.filter(i => i.type === 'title');

  assert.equal(p1Titles[0].text, 'Long Event');
  assert.equal(p1Titles[0].isContinuation, false);

  assert.equal(p2Titles[0].text, 'Long Event (續)');
  assert.equal(p2Titles[0].isContinuation, true);
});

test('computeLayout dynamically recalculates page count across Photo Area slider values', () => {
  const photos = Array.from({ length: 8 }, (_, i) => ({
    id: `p_${i}`, name: `${i}.jpg`, width: 4000, height: 3000
  }));
  const events = [{ title: 'Scaling Event', photos }];

  const pages20 = computeLayout(events, { photoAreaCm2: 20 });
  const pages120 = computeLayout(events, { photoAreaCm2: 120 });

  // Smaller area should require equal or fewer pages than huge area
  assert.ok(pages20.length <= pages120.length);
});
