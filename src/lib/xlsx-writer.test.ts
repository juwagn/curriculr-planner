import { describe, expect, it } from 'vitest';
import { strFromU8, unzipSync } from 'fflate';
import { writeXlsx } from './xlsx-writer';

const open = (buf: ArrayBuffer) => {
  const files = unzipSync(new Uint8Array(buf));
  const xml = (path: string) => {
    const doc = new DOMParser().parseFromString(strFromU8(files[path]!), 'application/xml');
    expect(doc.querySelector('parsererror')).toBeNull();
    return doc;
  };
  return { paths: Object.keys(files), xml };
};
const cells = (doc: Document) => [...doc.querySelectorAll('c')].map((c) => [c.getAttribute('r'), c.getAttribute('t'), c.textContent]);

describe('writeXlsx', () => {
  it('writes every part a workbook needs, in sheet order', () => {
    const { paths, xml } = open(writeXlsx([{ name: 'Ferien', rows: [['a']] }, { name: 'A & "B"', rows: [] }]));
    expect(paths).toEqual([
      '[Content_Types].xml', '_rels/.rels', 'xl/workbook.xml', 'xl/_rels/workbook.xml.rels',
      'xl/worksheets/sheet1.xml', 'xl/worksheets/sheet2.xml',
    ]);
    expect([...xml('xl/workbook.xml').querySelectorAll('sheet')].map((s) => s.getAttribute('name'))).toEqual(['Ferien', 'A & "B"']);
    for (const path of paths) xml(path);
  });

  it('keeps text and numbers apart and never writes a formula', () => {
    const doc = open(writeXlsx([{ name: 'S', rows: [['=1+1', 7], ['', '007']] }])).xml('xl/worksheets/sheet1.xml');
    expect(cells(doc)).toEqual([['A1', 'str', '=1+1'], ['B1', null, '7'], ['A2', 'str', ''], ['B2', 'str', '007']]);
    expect(doc.querySelector('f')).toBeNull();
  });

  it('keeps special characters and drops characters XML forbids', () => {
    const text = ' <Fest> & "Feier" äöüß €\n😀 ';
    const doc = open(writeXlsx([{ name: 'S', rows: [[text, 'a\u0000b\u000Bc']] }])).xml('xl/worksheets/sheet1.xml');
    expect(cells(doc).map(([, , value]) => value)).toEqual([text, 'abc']);
  });

  it('names columns beyond Z and limits cell text to what Excel accepts', () => {
    const doc = open(writeXlsx([{ name: 'S', rows: [[...Array<string>(27).fill('x'), 'y'.repeat(40_000)]] }])).xml('xl/worksheets/sheet1.xml');
    const all = cells(doc);
    expect(all.slice(25).map(([ref]) => ref)).toEqual(['Z1', 'AA1', 'AB1']);
    expect(all[27]![2]).toHaveLength(32_767);
  });
});
