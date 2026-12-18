/// <reference types="pdfmake/build/pdfmake" />

declare module 'pdfmake/build/vfs_fonts' {
  const pdfMake: {
    vfs: Record<string, string>;
  };
  export default pdfMake;
}

interface PdfMakeStatic {
  vfs: Record<string, string>;
  createPdf(docDefinition: unknown): unknown;
  addFontContainer(fontContainer: unknown): void;
}

declare const pdfMake: PdfMakeStatic;
export = pdfMake;