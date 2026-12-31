'use client';

import { useState, useRef, useCallback, useEffect } from 'react';
import type { ChangeEvent, FormEvent } from 'react';

import { splitColumns, type PageData } from '@/lib/algorithms/columnDetection';
import { joinsContactFragments } from '@/lib/analysis/resumeParser';
import { normalizeResumeText, computeGarbageGlyphRatio } from '@/lib/analysis/atsScore';
import JSZip from 'jszip';

interface PDFExtractorProps {
  onTextExtracted: (
    text: string,
    pageData: PageData[],
    fileName?: string,
    pdfItems?: PdfTextItem[],
    pdfLinkUrls?: string[],
  ) => void;
  onReset?: () => void;
  initialText?: string;
  initialFileName?: string | null;
  isValidResume?: boolean;
}

interface TextItem {
  column?: number;
  str: string;
  transform: number[];
  width: number;
  height: number;
  fontName: string;
  dir: string;
  hasEOL: boolean;
}

/**
 * A single text item extracted from a PDF with positional and font metadata.
 *
 * - `x`, `y`, `width`, `height` come from pdfjs-dist's transform matrix
 *   (transform[4] = x, transform[5] = y; origin is bottom-left).
 * - `fontName` is the *resolved* original font name (via page.commonObjs),
 *   not the internal loaded name (e.g. "Arial-BoldMT" not "g_d8_f1").
 * - `isBold` is derived from the resolved font name.
 * - `page` is the 1-based page number the item came from.
 */
export interface PdfTextItem {
  column?: number;
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
  fontName: string;
  isBold: boolean;
  hasEOL: boolean;
  page: number;
}

/**
 * Tolerance (in points) for treating two text items as belonging to the same
 * visual line. pdfjs-dist transform[5] is the item's y-coordinate.
 */
const PDF_LINE_Y_TOLERANCE = 3;

/**
 * Vertical gap (in points) between two lines that counts as a paragraph break,
 * rendered as a blank line (\n\n) in extracted text.
 */
const PDF_PARAGRAPH_GAP_PT = 10;

export interface PdfLine {
  y: number;
  text: string;
  /** Vertical gap to the previous line in points (0 for the first line). */
  gapToPrev: number;
}

/**
 * Groups pdfjs-dist text items into visual lines.
 *
 * - Items are clustered by rounded Y (transform[5]) within PDF_LINE_Y_TOLERANCE.
 * - Lines are ordered top-to-bottom (descending Y).
 * - Items within a line are ordered left-to-right (ascending X, transform[4]),
 *   after any multi-column reordering applied by reorderTextItemsByColumn.
 * - gapToPrev is the vertical gap to the previous line; callers use it to insert
 *   paragraph breaks (\n\n) on larger gaps.
 */
export function groupPdfItemsIntoLines(items: TextItem[]): PdfLine[] {
  const columns = new Map<number, TextItem[]>();
  for (const item of items) {
    const index = item.column ?? 0;
    if (!columns.has(index)) columns.set(index, []);
    columns.get(index)!.push(item);
  }
  return [...columns.values()].flatMap(groupColumnLines);
}

function groupColumnLines(items: TextItem[]): PdfLine[] {
  if (items.length === 0) return [];

  // Cluster by Y, ties by X (ascending) so each cluster is deterministic.
  const sorted = [...items].sort((a, b) => {
    const ya = Math.round(a.transform[5] ?? 0);
    const yb = Math.round(b.transform[5] ?? 0);
    if (ya !== yb) return ya - yb;
    return (a.transform[4] ?? 0) - (b.transform[4] ?? 0);
  });

  const rawLines: Array<{ y: number; text: string }> = [];
  let current: TextItem[] = [];
  let currentY: number | null = null;

  const flush = () => {
    if (current.length === 0) return;
    current.sort((a, b) => (a.transform[4] ?? 0) - (b.transform[4] ?? 0));
    let text = '';
    let prev: TextItem | undefined;
    for (const item of current) {
      if (!item.str) continue;
      if (prev && prev.str === item.str && prev.transform[4] === item.transform[4]
          && prev.transform[5] === item.transform[5]) continue;
      const gap = prev ? item.transform[4]! - prev.transform[4]! - prev.width : 0;
      if (prev && !joinsContactFragments(text, item.str, gap)) text += ' ';
      text += item.str;
      prev = item;
    }
    rawLines.push({ y: currentY!, text });
    current = [];
    currentY = null;
  };

  for (const item of sorted) {
    const y = Math.round(item.transform[5] ?? 0);
    if (currentY === null || Math.abs(y - currentY) <= PDF_LINE_Y_TOLERANCE) {
      current.push(item);
      if (currentY === null) currentY = y;
    } else {
      flush();
      current = [item];
      currentY = y;
    }
  }
  flush();

  // Top-to-bottom = descending Y (pdfjs y grows upward from the page bottom).
  rawLines.reverse();

  return rawLines.map((line, i) => ({
    ...line,
    gapToPrev: i === 0 ? 0 : rawLines[i - 1]!.y - line.y,
  }));
}

/**
 * Reorders text items column-by-column for multi-column PDF layouts.
 * Clusters items by x-coordinate into columns, sorts each column top-to-bottom
 * by y-coordinate (transform[5]), then concatenates columns left-to-right.
 * Single-column layouts are returned unchanged.
 */
export function reorderTextItemsByColumn(items: TextItem[], pageWidth?: number): TextItem[] {
  const columns = splitColumns(items, pageWidth);
  if (columns.length === 1) return items;
  return columns.flatMap((group, column) => group
    .sort((a, b) => a.transform[5]! - b.transform[5]!)
    .map(item => ({ ...item, column })));
}

interface PdfjsModule {
  getDocument: (options: { data: ArrayBuffer; disableJavaScript?: boolean }) => {
    promise: Promise<{
      numPages: number;
      getPage: (pageNum: number) => Promise<{
        getTextContent: () => Promise<{ items: unknown[] }>;
        getOperatorList: () => Promise<unknown>;
        commonObjs: { get: (name: string) => unknown };
      }>
    }>
    destroy: () => void;
  };
  GlobalWorkerOptions: { workerSrc: string; isEvalSupported?: boolean };
}

interface PdfPage {
  getTextContent: () => Promise<{ items: unknown[] }>;
  getOperatorList: () => Promise<unknown>;
  commonObjs: { get: (name: string) => unknown };
  getAnnotations?: () => Promise<unknown[]>;
  getViewport?: (opts: { scale: number }) => { width: number };
}

interface PdfDocument {
  numPages: number;
  getPage: (pageNum: number) => Promise<PdfPage>;
  destroy: () => void;
}

type PdfLinkAnnotation = { subtype?: string; url?: string };

interface MammothModule {
  extractRawText: (input: { arrayBuffer: ArrayBuffer }) => Promise<{
    value: string;
    messages: unknown[];
  }>;
  convertToHtml: (input: { arrayBuffer: ArrayBuffer }) => Promise<{
    value: string;
    messages: unknown[];
  }>;
};

/**
 * Convert mammoth-produced DOCX HTML to plain text without executing any
 * HTML/scripts. List bullets (<li>) become `• `, block breaks (</p>,
 * </h1-6>, </tr>, <br>) become newlines. Non-empty table cells use ` | `
 * only for short single-line rows; layout-table cells stay on separate lines.
 */
export function htmlToPlainText(html: string): string {
  let doc: Document;
  try {
    doc = new DOMParser().parseFromString(html, 'text/html');
  } catch {
    // Fallback: strip tags crudely if DOMParser is unavailable.
    return html.replace(/<[^>]+>/g, ' ');
  }
  // Neutralize scripts/styles so nothing is executed.
  doc.querySelectorAll('script, style').forEach((node) => node.remove());

  const out: string[] = [];
  const walk = (node: Node, out: string[]): void => {
    if (node.nodeType === Node.TEXT_NODE) {
      out.push(node.textContent ?? '');
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    const el = node as Element;
    const tag = el.tagName.toLowerCase();
    if (tag === 'script' || tag === 'style') return;

    if (tag === 'tr') {
      const cells = Array.from(el.children)
        .filter(child => /^(td|th)$/i.test(child.tagName))
        .map(cell => {
          const parts: string[] = [];
          walk(cell, parts);
          return parts.join('').trim();
        })
        .filter(Boolean);
      const separator = cells.every(cell => !/[\r\n]/.test(cell) && cell.length <= 80)
        ? ' | ' : '\n';
      if (cells.length) out.push('\n', cells.join(separator), '\n');
      return;
    }

    const isBlock = /^(p|h[1-6]|div|table|li|br|td|th|section|article)$/.test(tag);

    if (tag === 'br') {
      out.push('\n');
      return;
    }
    if (tag === 'li') {
      out.push('\n• ');
    }
    for (const child of Array.from(el.childNodes)) {
      walk(child, out);
    }
    if (isBlock) {
      out.push('\n');
    }
  };
  walk(doc.body, out);
  return out.join('');
}

/**
 * Namespace URI for WordprocessingML (the XML vocabulary used in .docx parts
 * such as document.xml, header*..xml and footer*.xml).
 */
const WORDPROCESSING_ML_NS = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';

/**
 * Extract the visible paragraph text from a Word header/footer XML part.
 * Each <w:p> paragraph's <w:t> runs are concatenated; paragraphs are joined
 * with newlines. Returns '' when nothing parseable is found.
 */
function docxPartParagraphText(xml: string): string {
  let doc: Document;
  try {
    doc = new DOMParser().parseFromString(xml, 'application/xml');
  } catch {
    return '';
  }
  if (doc.querySelector('parsererror')) return '';
  const root = doc.documentElement;
  if (!root) return '';

  const collectFrom = (node: Element): string[] => {
    const parts: string[] = [];
    const paragraphs = node.getElementsByTagNameNS(WORDPROCESSING_ML_NS, 'p');
    for (let i = 0; i < paragraphs.length; i++) {
      const p = paragraphs[i];
      if (!p) continue;
      const ts = p.getElementsByTagNameNS(WORDPROCESSING_ML_NS, 't');
      let part = '';
      for (let j = 0; j < ts.length; j++) {
        const t = ts.item(j);
        if (!t) continue;
        part += t.textContent ?? '';
      }
      if (part.trim()) parts.push(part.trim());
    }
    return parts;
  };

  let parts = collectFrom(root);
  if (parts.length === 0) {
    // Fallback: concatenate every <w:t> anywhere in the part.
    const allT = root.getElementsByTagNameNS(WORDPROCESSING_ML_NS, 't');
    let part = '';
    for (let j = 0; j < allT.length; j++) {
      const t = allT.item(j);
      if (!t) continue;
      part += t.textContent ?? '';
    }
    if (part.trim()) parts = [part.trim()];
  }
  return parts.join('\n').trim();
}

/**
 * Read every word/header*.xml and word/footer*.xml part from a .docx zip
 * archive and return their extracted paragraph texts.
 *
 * The extraction is wrapped in try/catch so a malformed or non-standard .docx
 * degrades gracefully to empty header/footer lists instead of crashing;
 * callers fall back to mammoth body text when headers/footers are unavailable.
 */
export async function extractDocxHeaderFooterTexts(arrayBuffer: ArrayBuffer): Promise<{
  headers: string[];
  footers: string[];
}> {
  const headers: string[] = [];
  const footers: string[] = [];
  try {
    const zip = await JSZip.loadAsync(arrayBuffer);
    const jobs: Promise<void>[] = [];
    zip.forEach((relativePath, zipEntry) => {
      if (zipEntry.dir) return;
      const lower = relativePath.toLowerCase();
      const isHeader = lower.startsWith('word/header') && lower.endsWith('.xml');
      const isFooter = lower.startsWith('word/footer') && lower.endsWith('.xml');
      if (!isHeader && !isFooter) return;
      const entry = zip.file(relativePath);
      if (!entry) return;
      jobs.push(
        entry.async('text').then((xml) => {
          const text = docxPartParagraphText(xml);
          if (text) {
            if (isHeader) headers.push(text);
            else footers.push(text);
          }
        }),
      );
    });
    await Promise.all(jobs);
  } catch {
    // Malformed / non-standard .docx: keep headers/footers empty.
  }
  headers.sort();
  footers.sort();
  return { headers, footers };
}

/**
 * Combine DOCX body text with header/footer texts. Header text is prepended,
 * footer text is appended, and text identical to something already present in
 * the body is skipped (avoids duplicating contact info that mammoth already
 * extracted from the body).
 */
export function combineDocxSections(bodyText: string, headers: string[], footers: string[]): string {
  const headerText = headers.filter(Boolean).join('\n');
  const footerText = footers.filter(Boolean).join('\n');
  const parts: string[] = [];
  if (headerText && !bodyText.includes(headerText)) parts.push(headerText);
  parts.push(bodyText);
  if (footerText && !bodyText.includes(footerText)) parts.push(footerText);
  return normalizeResumeText(parts.join('\n'));
}

export function PDFExtractor({ onTextExtracted, onReset, initialText, initialFileName, isValidResume = true }: PDFExtractorProps) {
  const [mode, setMode] = useState<'upload' | 'paste'>('upload');
  const [text, setText] = useState(initialText ?? '');
  const [fileName, setFileName] = useState<string | null>(initialFileName ?? null);
  const [pasteText, setPasteText] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fontWarning, setFontWarning] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [pdfjsLoaded, setPdfjsLoaded] = useState(false);
  const [pdfjsError, setPdfjsError] = useState<string | null>(null);
  const pdfjsLoadPromise = useRef<Promise<void> | null>(null);
  const mammothLoadPromise = useRef<Promise<MammothModule> | null>(null);
  useEffect(() => {
    setText(initialText ?? '');
    setFileName(initialFileName ?? null);
  }, [initialText, initialFileName]);

  // Load pdfjs-dist on demand (when user selects/drops a PDF file)
  const ensurePdfjsLoaded = useCallback(async (): Promise<void> => {
    if (pdfjsLoaded) return;
    if (pdfjsError) throw new Error(pdfjsError);

    if (pdfjsLoadPromise.current) {
      return pdfjsLoadPromise.current;
    }

    pdfjsLoadPromise.current = (async () => {
      try {
        const pdfjs = await import('pdfjs-dist');
        // Harden pdfjs-dist before any getDocument() call:
        // - isEvalSupported:false prevents eval()/new Function() in the worker
        pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';
        // isEvalSupported:false prevents eval()/new Function() in the worker.
        // Cast because not every pdfjs-dist typings version declares it.
        (pdfjs.GlobalWorkerOptions as { isEvalSupported?: boolean }).isEvalSupported = false;
        // Store pdfjs globally for use in handleFile
        (window as unknown as { __pdfjs?: unknown }).__pdfjs = pdfjs;
        setPdfjsLoaded(true);
      } catch {
        const errMsg = 'Failed to load PDF parser. Please try again.';
        setPdfjsError(errMsg);
        throw new Error(errMsg);
      }
    })();

    return pdfjsLoadPromise.current;
  }, [pdfjsLoaded, pdfjsError]);

  // Load mammoth browser bundle on demand (when user selects/drops a DOCX file)
  const loadMammoth = useCallback(async (): Promise<MammothModule> => {
    if (mammothLoadPromise.current) {
      return mammothLoadPromise.current;
    }

    mammothLoadPromise.current = (async () => {
      try {
        // Use Mammoth's browser bundle directly. The UMD/CJS export shape differs
        // between Vite dev (pre-bundled) and production builds, so accept both.
        // @ts-expect-error - mammoth.browser.js does not ship TypeScript declarations
        const loaded: unknown = await import('mammoth/mammoth.browser.js');
        const mod = loaded as Partial<MammothModule> & { default?: Partial<MammothModule> };
        const mammoth = typeof mod.extractRawText === 'function' ? mod : mod.default;

        if (
          !mammoth ||
          typeof mammoth.extractRawText !== 'function' ||
          typeof mammoth.convertToHtml !== 'function'
        ) {
          throw new Error('DOCX parser loaded but extractRawText/convertToHtml is unavailable.');
        }

        return {
          extractRawText: mammoth.extractRawText,
          convertToHtml: mammoth.convertToHtml,
        };
      } catch (err) {
        if (import.meta.env.DEV) {
          console.error('[PDFExtractor] Failed to load DOCX parser:', err);
        }
        // Allow the user to retry after a transient loading failure.
        mammothLoadPromise.current = null;
        throw new Error('Failed to load DOCX parser. Please try again.', { cause: err });
      }
    })();

    return mammothLoadPromise.current!;
  }, []);

  const handleFile = useCallback(async (file: File) => {
    if (file.size > 5 * 1024 * 1024) {
      setError('File size exceeds 5MB limit. Please use a smaller file or paste text directly.');
      return;
    }

    // Validate file type
    const validTypes = ['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'];
    if (!validTypes.includes(file.type) && !file.name.toLowerCase().endsWith('.pdf') && !file.name.toLowerCase().endsWith('.docx')) {
      setError('Unsupported file type. Please upload a PDF or DOCX file (max 5MB).');
      return;
    }

    // F-09: Read arrayBuffer and verify actual file magic bytes before parsing
    const arrayBuffer = await file.arrayBuffer();
    const bytes = new Uint8Array(arrayBuffer.slice(0, 8));

    const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    const isDocx = file.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' || file.name.toLowerCase().endsWith('.docx');

    if (isPdf) {
      // PDF magic bytes: %PDF- (0x25 0x50 0x44 0x46 0x2D)
      const pdfMagic = [0x25, 0x50, 0x44, 0x46, 0x2D];
      const isValidPdf = pdfMagic.every((b, i) => bytes[i] === b);
      if (!isValidPdf) {
        setError('Invalid PDF file. The file does not appear to be a valid PDF. Please upload a genuine PDF or DOCX file.');
        return;
      }
    } else if (isDocx) {
      // DOCX magic bytes: PK\x03\x04 (0x50 0x4B 0x03 0x04) — ZIP header
      const docxMagic = [0x50, 0x4B, 0x03, 0x04];
      const isValidDocx = docxMagic.every((b, i) => bytes[i] === b);
      if (!isValidDocx) {
        setError('Invalid DOCX file. The file does not appear to be a valid DOCX. Please upload a genuine PDF or DOCX file.');
        return;
      }
    }

    setLoading(true);
    setError(null);

    // F-07: 25-second guard around PDF.js so malformed PDFs cannot hang the tab.
    const PDF_TIMEOUT_MS = 25_000;
    const withTimeout = (promise: Promise<unknown>, ms: number): Promise<unknown> => {
      let timer: ReturnType<typeof setTimeout> | null = null;
      const timeout = new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error(`PDF extraction timed out after ${ms}ms`)), ms);
      });
      return Promise.race([promise, timeout]).finally(() => {
        if (timer) clearTimeout(timer);
      });
    };

    try {
      if (isPdf) {
        // Handle PDF - load pdfjs on demand
        await ensurePdfjsLoaded();

        const pdfjs = (window as unknown as { __pdfjs?: PdfjsModule }).__pdfjs;
        if (!pdfjs) throw new Error('PDF.js not loaded');

        // F-07: Guard getDocument() with a 25s timeout; destroy the loading
        // task on timeout so malformed PDFs cannot hang the tab.
        // H-2: disableJavaScript:true blocks embedded PDF JavaScript (XSS vector).
        const loadingTask = pdfjs.getDocument({ data: arrayBuffer, disableJavaScript: true });
        let pdf!: PdfDocument;
        try {
          pdf = (await withTimeout(loadingTask.promise, PDF_TIMEOUT_MS)) as PdfDocument;
        } catch (err) {
          try { loadingTask.destroy(); } catch (_e) { void _e; }
          throw err;
        }

        // F-09: Cap PDF page extraction at 20 pages max to prevent client-side DoS
        const maxPages = Math.min(pdf.numPages, 20);
        if (pdf.numPages > 20) {
          console.warn(`[PDFExtractor] PDF has ${pdf.numPages} pages; capping extraction at 20 pages.`);
        }

        let fullText = '';
        let rawText = '';
        const pageData: PageData[] = [];
        const pdfItems: PdfTextItem[] = [];
        // Collect clickable hyperlink annotation URLs (LinkedIn / GitHub / Portfolio / etc.)
        // so contact-essentials scoring can detect them without polluting visible prose or word count.
        const pdfLinkUrls: string[] = [];

        for (let pageNum = 1; pageNum <= maxPages; pageNum++) {
          // F-07: Guard each page extraction with the 25s timeout; destroy pdf
          // on timeout so a slow/malformed page cannot hang the tab.
          let page!: PdfPage;
          try {
            page = (await withTimeout(pdf.getPage(pageNum), PDF_TIMEOUT_MS)) as PdfPage;
          } catch (err) {
            try { pdf.destroy(); } catch (_e) { void _e; }
            throw err;
          }
          let textContent: { items: unknown[] };
          try {
            textContent = (await withTimeout(page.getTextContent(), PDF_TIMEOUT_MS)) as { items: unknown[] };
          } catch (err) {
            try { pdf.destroy(); } catch (_e) { void _e; }
            throw err;
          }

          // Ensure font data is loaded so we can resolve original font names
          // via page.commonObjs.get(fontName) (e.g. "g_d8_f1" -> "Arial-BoldMT").
          try {
            await page.getOperatorList?.();
          } catch {
            // Font data unavailable; fall back to item.fontName below.
          }
          const commonObjs = (page as unknown as {
            commonObjs?: { get: (name: string) => unknown };
          }).commonObjs;

          // Extract clickable Link annotation URLs from this page (pdfjs-dist).
          // Only http(s) URLs are kept; javascript:// and other schemes are ignored.
          try {
            const annotationsPromise = page.getAnnotations?.();
            if (annotationsPromise) {
              const annotations = await withTimeout(annotationsPromise, PDF_TIMEOUT_MS);
              if (Array.isArray(annotations)) {
                for (const annot of annotations) {
                  const pdfLink = annot as PdfLinkAnnotation;
                  if (
                    pdfLink &&
                    typeof pdfLink === 'object' &&
                    pdfLink.subtype === 'Link' &&
                    typeof pdfLink.url === 'string' &&
                    /^https?:\/\//i.test(pdfLink.url)
                  ) {
                    pdfLinkUrls.push(pdfLink.url);
                  }
                }
              }
            }
          } catch {
            // Annotations unsupported on this page; continue without them.
          }

          // Filter for TextItem only (has 'str' property), resolve each item's
          // original font name, compute isBold, and collect positional pdfItems.
          const pageWidth = page.getViewport?.({ scale: 1 })?.width;
          const textItems: TextItem[] = textContent.items
            .filter((item: unknown): item is TextItem =>
              typeof item === 'object' && item !== null && 'str' in item && typeof (item as Record<string, unknown>)['str'] === 'string'
            );
          // Retain raw glyphs for quality checks before cleaning either output path.
          rawText += textItems.map(item => item.str).join('');
          const orderedItems = reorderTextItemsByColumn(
            textItems.map(item => ({ ...item, str: normalizeResumeText(item.str) })),
            pageWidth,
          );
          orderedItems.forEach((item) => {
              const x = item.transform[4] ?? 0;
              const y = item.transform[5] ?? 0;

              // Resolve the item's original font name via page.commonObjs.get(),
              // falling back to item.fontName if resolution fails.
              let resolvedFontName = item.fontName;
              try {
                if (commonObjs && typeof commonObjs.get === 'function') {
                  const fontObj = commonObjs.get(item.fontName);
                  if (
                    fontObj &&
                    typeof fontObj === 'object' &&
                    'name' in fontObj &&
                    fontObj.name
                  ) {
                    resolvedFontName = String(fontObj.name);
                  }
                }
              } catch {
                // Fall back to item.fontName.
              }

              const isBold = /bold|heavy|black|semibold|demi/i.test(
                resolvedFontName,
              );

              pdfItems.push({
                column: item.column,
                text: item.str,
                x,
                y,
                width: item.width,
                height: item.height,
                fontName: resolvedFontName,
                isBold,
                hasEOL: item.hasEOL,
                page: pageNum,
              });

            });

          // Group items into visual lines (top-to-bottom by Y, left-to-right by X
          // within each line) so line breaks and paragraph gaps survive extraction.
          const lines = groupPdfItemsIntoLines(orderedItems);
          const parts: string[] = [];
          lines.forEach((line, i) => {
            // Larger vertical gap => paragraph break: insert a blank line.
            if (i > 0 && line.gapToPrev > PDF_PARAGRAPH_GAP_PT) parts.push('');
            parts.push(line.text);
          });
          // Normalize MS Word (Wingdings/PUA) bullets and collapse
          // excessive intra-line spacing while preserving line breaks.
          const pageText = normalizeResumeText(parts.join('\n'));

          fullText += pageText + '\n';

          pageData.push({
            pageNumber: pageNum,
            pageWidth,
            text: pageText,
            items: orderedItems,
          });
        }

        if (!fullText.trim()) {
          setError('This PDF looks scanned or image-based. Real ATS parsers cannot read text inside images. Export as a standard text PDF or use \'Paste resume text instead\' below.');
          return;
        }

        // Scanned / image-only PDF: valid PDF but almost no extractable text.
        const extractedWordCount = fullText.trim().split(/\s+/).filter(Boolean).length;
        if (extractedWordCount < 15) {
          setError('This PDF looks scanned or image-based. Real ATS parsers cannot read text inside images. Export as a standard text PDF or use \'Paste resume text instead\' below.');
          return;
        }

        // Canva / broken custom font warning (non-blocking): extraction
        // proceeds, but show an amber banner when garbage-glyph ratio >= 10%.
        setFontWarning(computeGarbageGlyphRatio(rawText) >= 0.10);

        setText(fullText);
        setFileName(file.name);
        onTextExtracted(fullText, pageData, file.name, pdfItems, pdfLinkUrls);
      } else if (isDocx) {
        // Handle DOCX using mammoth (browser-only) - load on demand
        const mammoth = await loadMammoth();
        // Convert to HTML so Word list bullets (<li>) and block breaks
        // (</p>, </h1-6>, </tr>, <br>, </td>) survive as structure, then
        // parse to plain text with DOMParser (no script execution) before
        // normalizing. This keeps headings separate from descriptions and
        // bullets as real list items instead of merged lines.
        const htmlResult = await mammoth.convertToHtml({ arrayBuffer });
        let fullText = normalizeResumeText(htmlToPlainText(htmlResult.value));
        const messages = htmlResult.messages; // Any warnings (e.g., unsupported features)

        // Prepend header text and append footer text from the .docx zip parts.
        // mammoth only extracts document.xml body text, so contact info living in
        // word/header*.xml / word/footer*.xml would otherwise be lost.
        try {
          const { headers, footers } = await extractDocxHeaderFooterTexts(arrayBuffer);
          fullText = combineDocxSections(fullText, headers, footers);
        } catch {
          // Keep mammoth body text only on any unexpected failure.
        }

        if (messages.length > 0) {
          console.warn('DOCX extraction warnings:', messages);
        }

        if (!fullText.trim()) {
          setError('No readable text found in this DOCX. Try pasting your resume text instead.');
          return;
        }

        // Create a single page data entry for DOCX
        const pageData: PageData[] = [{
          pageNumber: 1,
          text: fullText,
          items: [],
        }];

        setText(fullText);
        setFileName(file.name);
        onTextExtracted(fullText, pageData, file.name);
      }
    } catch (err) {
      const errorObj = err instanceof Error ? err : new Error(String(err));
      const message = errorObj.message || 'Failed to extract text from file';

      // Password-protected PDF: pdfjs-dist rejects with PasswordException.
      if (errorObj.name === 'PasswordException' || /password/i.test(message)) {
        setError('This PDF is password-protected. Remove the password before uploading. Real ATS systems also reject locked PDFs.');
      } else {
        setError(message);
      }
      setText('');
      setFileName(null);
      setFontWarning(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    } finally {
      setLoading(false);
    }
  }, [ensurePdfjsLoaded, loadMammoth, onTextExtracted]);

  const handleFileSelect = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleFile(file);
  };

  const handlePasteSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!pasteText.trim()) return;
    setError(null);
    setFontWarning(false);
    setText(pasteText);
    setFileName(null);
    onTextExtracted(pasteText, [], undefined, [], []);
  };

  const resetResume = () => {
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    setText('');
    setFileName(null);
    setPasteText('');
    setError(null);
    setFontWarning(false);
    setMode('upload');
    onReset?.();
  };

  const wordCount = text.trim() ? text.trim().split(/\s+/).length : 0;

  if (pdfjsError) {
    return (
      <div className="flex flex-1 flex-col">
        <div className="rounded-lg border border-[var(--rv-danger)] bg-[var(--rv-danger-bg)] p-4 text-[var(--rv-danger)]" role="alert">
          {pdfjsError}
        </div>
      </div>
    );
  }

  // Loaded confirmation state
  if (text) {
    return (
      <div className="flex flex-1 flex-col">
        {fontWarning && (
          <div className="rounded-lg border border-[var(--rv-warning)] bg-[var(--rv-warning-bg)] px-4 py-3 text-[var(--rv-warning)]" role="alert" aria-live="polite">
            <p className="font-medium text-sm">
              Some custom fonts in this PDF didn't extract cleanly. Real ATS parsers may misread parts of your resume. Review the ATS X-Ray View below.
            </p>
          </div>
        )}
        <div
          className="flex flex-1 flex-col items-center justify-center rounded-xl border border-[var(--rv-success)] bg-[var(--rv-success-bg)] px-4 py-6 text-center"
          role="status"
          aria-live="polite"
        >
          <div
            className="flex h-10 w-10 items-center justify-center rounded-full"
            style={{
              backgroundColor: isValidResume ? 'var(--rv-success-bg)' : '#FEF3C7',
              color: isValidResume ? 'var(--rv-success)' : '#D97706',
            }}
            aria-hidden="true"
          >
            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <p className="mt-3 font-medium text-[var(--rv-ink)]">
            {isValidResume ? 'Resume loaded' : 'Document loaded - not a valid resume'}
          </p>
          <p className="mt-1 max-w-full break-words text-sm text-[var(--rv-ink-secondary)]">
            {fileName ? `${fileName} · ` : ''}
            {wordCount} {wordCount === 1 ? 'word' : 'words'}
          </p>
          <button
            type="button"
            onClick={resetResume}
            className="mt-3 text-sm text-[var(--rv-brand)] hover:underline cursor-pointer"
          >
            Change file
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col gap-3">
      {error && (
        <div className="rounded-lg border border-[var(--rv-danger)] bg-[var(--rv-danger-bg)] px-3 py-2 text-sm text-[var(--rv-danger)]" role="alert">
          {error}
        </div>
      )}

      {mode === 'upload' ? (
        <div className="flex flex-1 flex-col">
          <input ref={fileInputRef} id="pdf-upload" type="file" accept=".pdf,.docx"
            onChange={handleFileSelect} hidden disabled={loading} aria-label="Choose a resume file" />
          <div
            className="flex flex-1 cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-[var(--rv-border)] px-6 py-8 text-center transition-colors hover:border-[var(--rv-brand)] hover:bg-[var(--rv-brand-tint)]"
            onDragOver={(e) => {
              e.preventDefault();
              e.currentTarget.classList.add('border-brand', 'bg-brand/5');
            }}
            onDragLeave={(e) => {
              e.preventDefault();
              e.currentTarget.classList.remove('border-brand', 'bg-brand/5');
            }}
            onDrop={(e) => {
              e.preventDefault();
              e.currentTarget.classList.remove('border-brand', 'bg-brand/5');
              if (loading) return;
              const file = e.dataTransfer.files[0];
              if (file) handleFile(file);
            }}
            onClick={() => {
              if (!loading) fileInputRef.current?.click();
            }}
            role="button"
            tabIndex={0}
            aria-disabled={loading}
            onKeyDown={(e) => {
              if ((e.key === 'Enter' || e.key === ' ') && !loading) {
                e.preventDefault();
                fileInputRef.current?.click();
              }
            }}
          >
            {loading ? (
              <>
                <span className="h-6 w-6 animate-spin rounded-full border-2 border-brand border-t-transparent" aria-hidden="true" />
                <p className="mt-2 text-sm text-gray-600">Reading your resume…</p>
              </>
            ) : (
              <>
                <svg className="h-7 w-7 text-[var(--rv-ink-muted)]" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                </svg>
                <p className="mt-2 text-sm text-[var(--rv-ink)]">
                  <span className="font-medium text-[var(--rv-ink)]">Click to upload</span> or drag &amp; drop
                </p>
                <p className="mt-1 text-xs text-[var(--rv-ink-muted)]">PDF or DOCX · Max 5MB</p>
              </>
            )}
          </div>

          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <span className="badge-neutral px-3 py-1.5 text-xs">PDF</span>
            <span className="badge-neutral px-3 py-1.5 text-xs">DOCX</span>
          </div>

          <div className="mt-3 text-center">
            <button
              type="button"
              onClick={() => {
                setError(null);
                setMode('paste');
              }}
              className="text-sm text-[var(--rv-brand)] hover:underline cursor-pointer"
            >
              Paste resume text instead
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-1 flex-col">
          <form onSubmit={handlePasteSubmit} className="flex flex-1 flex-col">
            <label htmlFor="paste-text" className="label">
              Paste resume text
            </label>
            <textarea
              id="paste-text"
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              rows={8}
              className="textarea flex-1"
              placeholder="Paste your resume text here..."
              autoFocus
            />
            <button
              type="submit"
              disabled={!pasteText.trim()}
              className="btn-secondary mt-3 w-full disabled:cursor-not-allowed disabled:opacity-50"
            >
              <span>Use Resume Text</span>
            </button>
          </form>
          <div className="mt-3 text-center">
            <button
              type="button"
              onClick={() => {
                setError(null);
                setMode('upload');
              }}
              className="text-sm text-[var(--rv-brand)] hover:underline cursor-pointer"
            >
              Upload PDF/DOCX instead
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
