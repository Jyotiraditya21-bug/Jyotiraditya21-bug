import fs from 'node:fs/promises';
import path from 'node:path';
import { createRequire } from 'node:module';
import subsetFont from 'subset-font';

const require = createRequire(import.meta.url);
const fontDir = path.dirname(require.resolve('@fontsource/jetbrains-mono/package.json'));

let regularFontBuf = null;
let boldFontBuf = null;

async function loadFonts() {
  if (!regularFontBuf) {
    regularFontBuf = await fs.readFile(
      path.join(fontDir, 'files/jetbrains-mono-latin-400-normal.woff2')
    );
  }
  if (!boldFontBuf) {
    boldFontBuf = await fs.readFile(
      path.join(fontDir, 'files/jetbrains-mono-latin-700-normal.woff2')
    );
  }
  return { regularFontBuf, boldFontBuf };
}

export async function embeddedFontCss(cardText) {
  const { regularFontBuf: reg, boldFontBuf: bold } = await loadFonts();
  const uniqueChars = [...new Set(`${cardText} 0123456789.-:/%`)].join('');

  const [regSub, boldSub] = await Promise.all([
    subsetFont(reg, uniqueChars, { targetFormat: 'woff2' }),
    subsetFont(bold, uniqueChars, { targetFormat: 'woff2' }),
  ]);

  const regB64 = Buffer.from(regSub).toString('base64');
  const boldB64 = Buffer.from(boldSub).toString('base64');

  return `
    @font-face {
      font-family: 'JetBrains Mono';
      font-style: normal;
      font-weight: 400;
      src: url('data:font/woff2;base64,${regB64}') format('woff2');
    }
    @font-face {
      font-family: 'JetBrains Mono';
      font-style: normal;
      font-weight: 700;
      src: url('data:font/woff2;base64,${boldB64}') format('woff2');
    }
  `;
}
