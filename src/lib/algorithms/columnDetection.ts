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
  text: string;
  items: TextItemWithTransform[];
}

/**
 * Detects multi-column layout by clustering glyph x-coordinates.
 * Uses gap detection: sorts x-coords, finds gaps >30% of page width (assumed 612pt for US Letter).
 * If more than 1 significant gap → multi-column.
 */
export function detectColumns(pageData: PageData[]): ColumnDetectionResult {
  if (!pageData || pageData.length === 0) {
    return {
      isMultiColumn: false,
      columnCount: 1,
      warningMessage: '',
    };
  }

  const PAGE_WIDTH_PT = 612; // US Letter width in points
  const GAP_THRESHOLD_PT = PAGE_WIDTH_PT * 0.3; // 30% = 183.6pt

  // Collect all x-coordinates from all pages
  const allXCoords: number[] = [];

  for (const page of pageData) {
    if (page.items && Array.isArray(page.items)) {
      for (const item of page.items) {
        // transform[4] is the x position in PDF coordinate space
        if (item.transform && typeof item.transform[4] === 'number') {
          allXCoords.push(item.transform[4]);
        }
      }
    }
  }

  if (allXCoords.length < 2) {
    return {
      isMultiColumn: false,
      columnCount: 1,
      warningMessage: '',
    };
  }

  // Sort x-coordinates
  allXCoords.sort((a, b) => a - b);

  // Find gaps > 30% page width
  let significantGaps = 0;
  for (let i = 1; i < allXCoords.length; i++) {
    const current = allXCoords[i];
    const previous = allXCoords[i - 1];
    if (current !== undefined && previous !== undefined) {
      const gap = current - previous;
      if (gap > GAP_THRESHOLD_PT) {
        significantGaps++;
      }
    }
  }

  const columnCount = significantGaps + 1;
  const isMultiColumn = columnCount > 1;

  return {
    isMultiColumn,
    columnCount,
    warningMessage: isMultiColumn
      ? '2-column PDF detected — text order may be incorrect. Use 1-column PDF or paste text.'
      : '',
  };
}