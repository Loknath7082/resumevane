export interface ColumnDetectionResult {
  isMultiColumn: boolean;
  columnCount: number;
  warningMessage: string;
}

interface TextItemWithTransform {
  str: string;
  transform: number[];
  width: number;
  height: number;
  fontName: string;
}

export interface PageData {
  pageNumber: number;
  pageWidth?: number;
  text: string;
  items: TextItemWithTransform[];
}

// Legacy callers without viewport metadata use the Letter threshold.
export function splitColumns<T extends TextItemWithTransform>(items: T[], pageWidth?: number): T[][] {
  const sorted = items.filter(i => Number.isFinite(i.transform?.[4]) && i.str.trim())
    .sort((a, b) => a.transform[4]! - b.transform[4]!);
  const boundaries: number[] = [];
  for (let i = 1; i < sorted.length; i++) {
    const x = sorted[i]!.transform[4]!;
    const previous = sorted[i - 1]!;
    const gap = x - previous.transform[4]!;
    // Require support on both sides for narrower gutters (avoid isolated dates).
    const repeated = i >= 2 && sorted.length - i >= 2;
    const threshold = pageWidth ? pageWidth * (repeated ? 0.2 : 0.3) : 612 * 0.3;
    if (gap > threshold && (!pageWidth || gap - previous.width > pageWidth * 0.01)) {
      boundaries.push(x);
    }
  }
  if (!boundaries.length) return [items];
  const columns = Array.from({ length: boundaries.length + 1 }, (): T[] => []);
  for (const item of items) {
    const index = boundaries.findIndex(x => item.transform[4]! < x);
    columns[index < 0 ? boundaries.length : index]!.push(item);
  }
  return columns;
}

export function detectColumns(pageData: PageData[]): ColumnDetectionResult {
  let columnCount = 1;
  for (const page of pageData ?? []) {
    columnCount = Math.max(columnCount, splitColumns(page.items ?? [], page.pageWidth).length);
  }
  const isMultiColumn = columnCount > 1;

  return {
    isMultiColumn,
    columnCount,
    warningMessage: isMultiColumn
      ? '2-column PDF detected. Text order may be incorrect. Use a 1-column PDF or paste text.'
      : '',
  };
}
