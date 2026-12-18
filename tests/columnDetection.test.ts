import { describe, it, expect } from 'vitest';
import { detectColumns, PageDataForDetection } from '../src/lib/algorithms/columnDetection';

describe('columnDetection', () => {
  const createPageData = (xCoords: number[]): PageDataForDetection[] => [
    {
      pageNumber: 1,
      text: 'test',
      items: xCoords.map((x) => ({
        str: 'text',
        transform: [1, 0, 0, 1, x, 100],
        width: 50,
        height: 12,
        fontName: 'Arial',
      })),
    },
  ];

  it('detects single column (1-col PDF)', () => {
    // Single cluster around x=100
    const pageData = createPageData([100, 110, 120, 105, 115, 95]);
    const result = detectColumns(pageData);

    expect(result.isMultiColumn).toBe(false);
    expect(result.columnCount).toBe(1);
    expect(result.warningMessage).toBe('');
  });

  it('detects two columns (2-col PDF with >30% gap)', () => {
    // Two clusters: left at ~100, right at ~400 (gap ~300pt > 183.6pt threshold)
    const pageData = createPageData([100, 110, 120, 400, 410, 420]);
    const result = detectColumns(pageData);

    expect(result.isMultiColumn).toBe(true);
    expect(result.columnCount).toBe(2);
    expect(result.warningMessage).toContain('2-column PDF detected');
  });

  it('detects three columns (3-col PDF)', () => {
    // Three clusters: ~100, ~300, ~500 (gaps ~200pt each > 183.6pt)
    const pageData = createPageData([100, 110, 300, 310, 500, 510]);
    const result = detectColumns(pageData);

    expect(result.isMultiColumn).toBe(true);
    expect(result.columnCount).toBe(3);
    expect(result.warningMessage).toContain('2-column PDF detected');
  });

  it('handles empty page data', () => {
    const result = detectColumns([]);
    expect(result.isMultiColumn).toBe(false);
    expect(result.columnCount).toBe(1);
  });

  it('handles page data with no items', () => {
    const pageData: PageDataForDetection[] = [
      { pageNumber: 1, text: '', items: [] },
    ];
    const result = detectColumns(pageData);
    expect(result.isMultiColumn).toBe(false);
    expect(result.columnCount).toBe(1);
  });

  it('handles single glyph', () => {
    const pageData = createPageData([100]);
    const result = detectColumns(pageData);
    expect(result.isMultiColumn).toBe(false);
    expect(result.columnCount).toBe(1);
  });

  it('handles glyphs exactly at threshold boundary', () => {
    // Gap exactly at 183.6pt (30% of 612) - use integer to avoid floating point issues
    const pageData = createPageData([100, 283]); // gap = 183 < 183.6
    const result = detectColumns(pageData);
    // Gap is below threshold, should not count as significant
    expect(result.isMultiColumn).toBe(false);
    expect(result.columnCount).toBe(1);
  });

  it('handles glyphs just above threshold', () => {
    // Gap slightly above 183.6pt
    const pageData = createPageData([100, 285]); // gap = 185 > 183.6
    const result = detectColumns(pageData);
    expect(result.isMultiColumn).toBe(true);
    expect(result.columnCount).toBe(2);
  });
});