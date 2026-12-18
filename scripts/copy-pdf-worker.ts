import { copyFileSync, existsSync } from 'fs';
import { join } from 'path';

const source = join(process.cwd(), 'node_modules', 'pdfjs-dist', 'build', 'pdf.worker.min.mjs');
const dest = join(process.cwd(), 'public', 'pdf.worker.min.mjs');

if (!existsSync(source)) {
  console.error(`Source worker not found at: ${source}`);
  process.exit(1);
}

copyFileSync(source, dest);
console.log(`Copied pdf.worker.min.mjs to public/ (${(existsSync(dest) ? 'success' : 'failed')})`);