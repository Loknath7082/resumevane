import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const css = readFileSync('src/styles/global.css', 'utf8');
function luminance(hex: string) {
  return hex.match(/[\da-f]{2}/gi)!.reduce((sum, pair, i) => {
    const n = parseInt(pair, 16) / 255;
    return sum + [0.2126, 0.7152, 0.0722][i]! * (n <= .04045 ? n / 12.92 : ((n + .055) / 1.055) ** 2.4);
  }, 0);
}

it.each([':root', 'html.dark'])('keeps normal text above WCAG AA in %s', selector => {
  const block = css.split(`${selector} {`)[1]!.split('}')[0]!;
  const value = (token: string) => luminance(block.match(new RegExp(`--rv-${token}: (#[\\da-f]+)`, 'i'))![1]!);
  for (const bg of ['bg', 'card', 'subtle', 'brand-tint']) {
    for (const fg of ['ink', 'ink-secondary', 'ink-muted', 'brand', 'brand-solid', 'danger', 'success', 'warning']) {
      const a = value(bg), b = value(fg);
      expect((Math.max(a,b) + .05) / (Math.min(a,b) + .05), `${fg} on ${bg}`).toBeGreaterThanOrEqual(4.5);
    }
  }
});
