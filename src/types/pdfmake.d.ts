declare module 'pdfmake/build/pdfmake' {
  interface PdfMakeInstance {
    createPdf(docDefinition: DocumentDefinition): PdfMakeInstance;
    download(filename: string): void;
    open(): void;
    print(): void;
    getBase64(callback: (base64: string) => void): void;
    getBlob(callback: (blob: Blob) => void): void;
    getBuffer(callback: (buffer: Uint8Array) => void): void;
  }

  interface DocumentDefinition {
    pageSize?: string;
    pageMargins?: number | number[];
    defaultStyle?: Style;
    content: Content[];
    styles?: Record<string, Style>;
  }

  interface Style {
    font?: string;
    fontSize?: number;
    bold?: boolean;
    italics?: boolean;
    color?: string;
    margin?: number | number[];
    lineHeight?: number;
    heading?: boolean;
  }

  type Content = 
    | string
    | { text: string; style?: string }
    | { ul: Array<{ text: string }> }
    | { ol: Array<{ text: string }> }
    | { columns: Content[] }
    | { table: { widths: (string | number)[]; body: Content[][] } }
    | { image: string; width?: number; height?: number };

  const pdfMake: {
    createPdf(docDefinition: DocumentDefinition): PdfMakeInstance;
    addFontContainer(fontContainer: FontContainer): void;
  };

  interface FontContainer {
    standardFonts: unknown[];
    fonts: Record<string, FontDefinition>;
  }

  interface FontDefinition {
    normal: string;
    bold: string;
    italics: string;
    bolditalics: string;
  }

  export default pdfMake;
}

declare module 'pdfmake/standard-fonts/Helvetica' {
  export const standardFonts: unknown[];
}