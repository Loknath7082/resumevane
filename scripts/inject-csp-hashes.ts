#!/usr/bin/env tsx
/**
 * Post-build script to inject CSP hashes for inline scripts.
 * Scans all HTML files in dist/, computes SHA-256 hashes of inline scripts,
 * and updates dist/_headers with the hashes in script-src directive.
 */

import { readFileSync, writeFileSync, readdirSync, statSync } from 'fs';
import { join, extname } from 'path';
import { createHash } from 'crypto';

const DIST_DIR = join(process.cwd(), 'dist');
const HEADERS_FILE = join(DIST_DIR, '_headers');

function getHtmlFiles(dir: string): string[] {
  const files: string[] = [];
  const entries = readdirSync(dir, { withFileTypes: true });

  for (const entry of entries) {
    const fullPath = join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...getHtmlFiles(fullPath));
    } else if (extname(entry.name) === '.html') {
      files.push(fullPath);
    }
  }
  return files;
}

function extractInlineScripts(html: string): string[] {
  const scripts: string[] = [];
  // Match <script> tags without src attribute
  // This regex finds <script>...</script> and captures the content
  const scriptRegex = /<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi;
  let match;

  while ((match = scriptRegex.exec(html)) !== null) {
    const content = (match[1] ?? '').trim();
    // Skip JSON-LD scripts (type="application/ld+json") as they're not executable
    const scriptTag = match[0];
    if (!scriptTag.includes('application/ld+json') && content.length > 0) {
      scripts.push(content);
    }
  }
  return scripts;
}

function computeHash(content: string): string {
  const hash = createHash('sha256').update(content, 'utf8').digest('base64');
  return `'sha256-${hash}'`;
}

function updateHeaders(headersContent: string, hashes: string[]): string {
  // Find the CSP line and update script-src
  const lines = headersContent.split('\n');
  const cspLineIndex = lines.findIndex(line => line.trim().startsWith('Content-Security-Policy:'));

  if (cspLineIndex === -1) {
    throw new Error('Content-Security-Policy not found in _headers');
  }

  let cspLine = lines[cspLineIndex];
  if (!cspLine) {
    throw new Error('Content-Security-Policy line is empty');
  }

  // Extract the current script-src directive
  const scriptSrcMatch = cspLine.match(/script-src\s+([^;]+)/);
  if (!scriptSrcMatch) {
    throw new Error('script-src directive not found in CSP');
  }

  const currentScriptSrc = (scriptSrcMatch[1] ?? '').trim();
  // Remove any existing sha256- hashes to avoid duplicates
  const cleanedScriptSrc = currentScriptSrc
    .split(' ')
    .filter(part => !part.startsWith("'sha256-"))
    .join(' ');

  // Add new hashes
  const newScriptSrc = `${cleanedScriptSrc} ${hashes.join(' ')}`.trim();

  // Replace the script-src in the CSP line
  lines[cspLineIndex] = cspLine.replace(/script-src\s+[^;]+/, `script-src ${newScriptSrc}`);

  return lines.join('\n');
}

async function main() {
  console.log('🔍 Scanning for inline scripts in dist/**/*.html...');

  const htmlFiles = getHtmlFiles(DIST_DIR);
  console.log(`📄 Found ${htmlFiles.length} HTML file(s)`);

  const allHashes = new Set<string>();

  for (const file of htmlFiles) {
    const html = readFileSync(file, 'utf8');
    const scripts = extractInlineScripts(html);

    if (scripts.length > 0) {
      console.log(`\n  ${file.replace(DIST_DIR + '/', '')}: ${scripts.length} inline script(s)`);
      for (const script of scripts) {
        const hash = computeHash(script);
        allHashes.add(hash);
        // Show first 80 chars of script for debugging
        const preview = script.slice(0, 80).replace(/\n/g, ' ') + (script.length > 80 ? '...' : '');
        console.log(`    + ${hash}  // ${preview}`);
      }
    }
  }

  if (allHashes.size === 0) {
    console.log('\n✅ No inline scripts found. CSP unchanged.');
    return;
  }

  console.log(`\n🔐 Total unique hashes: ${allHashes.size}`);

  // Read and update _headers
  const headersContent = readFileSync(HEADERS_FILE, 'utf8');
  const updatedHeaders = updateHeaders(headersContent, Array.from(allHashes));
  writeFileSync(HEADERS_FILE, updatedHeaders);

  console.log(`\n✅ Updated ${HEADERS_FILE} with CSP hashes`);
  console.log('\n📋 Updated CSP script-src:');
  const updatedLine = updatedHeaders.split('\n').find(l => l.trim().startsWith('Content-Security-Policy:'));
  console.log(`   ${updatedLine?.trim()}`);
}

main().catch(err => {
  console.error('❌ Error:', err.message);
  process.exit(1);
});