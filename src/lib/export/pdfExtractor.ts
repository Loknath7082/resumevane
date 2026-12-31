/**
 * PDF.js Loader Utility for Browser-Side PDF Verification
 * 
 * Loads pdfjs-dist on demand for verifying exported PDFs.
 * Uses the worker bundled by the copy-pdf-worker script.
 */

// Structural shape of the pdfjs-dist module surface used by this loader.
interface PdfJs {
  getDocument: (options: Record<string, unknown>) => {
    promise: Promise<unknown>;
    destroy: () => void;
  };
  GlobalWorkerOptions: { workerSrc: string };
}

let pdfjsPromise: Promise<PdfJs> | null = null;
let pdfjsError: string | null = null;

export async function loadPdfjs(): Promise<PdfJs> {
  if (pdfjsError) throw new Error(pdfjsError);
  if (pdfjsPromise) return pdfjsPromise;
  pdfjsPromise = (async () => {
    try {
      const pdfjs = (await import('pdfjs-dist')) as unknown as PdfJs;
      pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';
      return pdfjs;
    } catch {
      pdfjsError = 'Failed to load PDF parser for verification.';
      throw new Error(pdfjsError);
    }
  })();
  return pdfjsPromise!;
}