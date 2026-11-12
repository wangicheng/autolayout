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

  assert.equal(slide.items.length, 3);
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

  const pageNumItem = slide.items[2];
  assert.equal(pageNumItem.type, 'text');
  assert.equal(pageNumItem.text, '1 / 1');
  assert.ok(Math.abs(pageNumItem.x - mmToInch(10)) < 0.0001);
  assert.ok(Math.abs(pageNumItem.y - mmToInch(289)) < 0.0001);
  assert.ok(Math.abs(pageNumItem.w - mmToInch(190)) < 0.0001);
  assert.ok(Math.abs(pageNumItem.h - mmToInch(5)) < 0.0001);
  assert.equal(pageNumItem.options.align, 'center');
});

test('buildPresentationData renders correct page number footer on each slide for multi-page documents', () => {
  const layoutPages = [
    { pageIndex: 0, items: [] },
    { pageIndex: 1, items: [] },
    { pageIndex: 2, items: [] }
  ];

  const presentationData = buildPresentationData(layoutPages, {});
  assert.equal(presentationData.slides.length, 3);

  for (let i = 0; i < 3; i++) {
    const slide = presentationData.slides[i];
    const footerItem = slide.items.find(it => it.type === 'text' && it.text === `${i + 1} / 3`);
    assert.ok(footerItem, `Slide ${i + 1} must have page number footer`);
    assert.equal(footerItem.options.align, 'center');
    assert.equal(footerItem.options.fontFace, 'PMingLiU');
  }
});

test('buildPresentationData renders document title on slide 0 with center alignment and bold', () => {
  const layoutPages = [
    {
      pageIndex: 0,
      widthMm: 210,
      heightMm: 297,
      items: [
        {
          type: 'title',
          isDocumentTitle: true,
          text: '11510維修照片',
          x: 10,
          y: 10,
          width: 190,
          height: 7.5,
          fontSize: 16,
          bold: true,
          align: 'center',
          wrap: false
        },
        {
          type: 'title',
          text: 'Repair Event A',
          x: 10,
          y: 21,
          width: 190,
          height: 7.5,
          isContinuation: false
        }
      ]
    },
    {
      pageIndex: 1,
      widthMm: 210,
      heightMm: 297,
      items: [
        {
          type: 'title',
          text: 'Repair Event B',
          x: 10,
          y: 10,
          width: 190,
          height: 7.5,
          isContinuation: false
        }
      ]
    }
  ];

  const presentationData = buildPresentationData(layoutPages, {});
  assert.equal(presentationData.slides.length, 2);

  const slide0 = presentationData.slides[0];
  const docTitleSlideItem = slide0.items.find(it => it.text === '11510維修照片');
  assert.ok(docTitleSlideItem, 'Slide 0 must contain document title');
  assert.equal(docTitleSlideItem.options.align, 'center');
  assert.equal(docTitleSlideItem.options.bold, true);
  assert.equal(docTitleSlideItem.options.wrap, false);
  assert.equal(docTitleSlideItem.options.fontSize, 16);
  assert.equal(docTitleSlideItem.options.fontFace, 'PMingLiU');

  const slide1 = presentationData.slides[1];
  const docTitleSlide1 = slide1.items.find(it => it.text === '11510維修照片');
  assert.equal(docTitleSlide1, undefined, 'Slide 1 must NOT contain document title');
});
