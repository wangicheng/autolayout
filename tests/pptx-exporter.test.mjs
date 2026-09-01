import test from 'node:test';
import assert from 'node:assert/strict';
import { mmToInch, buildPresentationData, formatFileName } from '../src/pptx-exporter.js';

test('mmToInch converts millimeters to inches accurately', () => {
  assert.ok(Math.abs(mmToInch(25.4) - 1.0) < 0.0001);
  assert.ok(Math.abs(mmToInch(210) - 8.2677) < 0.001);
  assert.ok(Math.abs(mmToInch(297) - 11.6929) < 0.001);
});

test('formatFileName appends standard suffix to folder name', () => {
  assert.equal(formatFileName('1692浩正(115.07.10)'), '1692浩正(115.07.10)_維修照片排版.pptx');
  assert.equal(formatFileName(''), '維修照片排版.pptx');
});

test('buildPresentationData maps layout pages into slides with correct coordinates and types', () => {
  const layoutPages = [
    {
      pageIndex: 0,
      widthMm: 210,
      heightMm: 297,
      items: [
        { type: 'title', text: 'Repair Event A', x: 10, y: 10, width: 190, height: 8, isContinuation: false },
        { type: 'photo', photoId: 'photo_1', name: 'p1.jpg', x: 15, y: 20, width: 80, height: 60 }
      ]
    }
  ];

  const photoDataMap = {
    photo_1: 'data:image/jpeg;base64,mockdata'
  };

  const presentationData = buildPresentationData(layoutPages, photoDataMap);

  assert.equal(presentationData.slides.length, 1);
  const slide = presentationData.slides[0];

  assert.equal(slide.items.length, 2);
  const titleItem = slide.items[0];
  assert.equal(titleItem.type, 'text');
  assert.equal(titleItem.text, 'Repair Event A');
  assert.ok(Math.abs(titleItem.x - mmToInch(10)) < 0.0001);
  assert.ok(Math.abs(titleItem.y - mmToInch(10)) < 0.0001);
  assert.equal(titleItem.options.bold, false);
  assert.equal(titleItem.options.fontFace, 'PMingLiU');
  assert.equal(titleItem.options.underline, false);

  const photoItem = slide.items[1];
  assert.equal(photoItem.type, 'image');
  assert.equal(photoItem.data, 'data:image/jpeg;base64,mockdata');
  assert.ok(Math.abs(photoItem.w - mmToInch(80)) < 0.0001);
  assert.ok(Math.abs(photoItem.h - mmToInch(60)) < 0.0001);
});
