/**
 * PDF.js Loader Utility for Browser-Side PDF Verification
 * 
 * Loads pdfjs-dist on demand for verifying exported PDFs.
 * Uses the worker bundled by the copy-pdf-worker script.
 */

let pdfjsPromise: Promise<any> | null = null;
let pdfjsError: string | null = null;

export async function loadPdfjs() {
  if (pdfjsError) throw new Error(pdfjsError);
  if (pdfjsPromise) return pdfjsPromise;

  pdfjsPromise = (async () => {
    try {
      const pdfjs = await import('pdfjs-dist');
      
      // Worker is copied to public/ by copy-pdf-worker script
      // In dev, it's served from /pdf.worker.min.mjs
      // In production, it's at the same origin
      pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';
      
      return pdfjs;
    } catch (err) {
      pdfjsError = 'Failed to load PDF parser for verification.';
      throw new Error(pdfjsError);
    }
  })();

  return pdfjsPromise;
}