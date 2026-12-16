import { PIXEL_FONT_5X7, escXml, seededRand, shortHash } from './theme.mjs';
import { embeddedFontCss } from './fonts.mjs';
import { renderIcon } from './icons.mjs';

const CYCLE = '12s';

function wrapSvg({ width, height, title, css, body, fontText }) {
  const fontCss = fontText;
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escXml(title)}">
  <title>${escXml(title)}</title>
  <style>
    ${fontCss}
    svg { font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace; }
    .mono { font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace; }
    ${css}
    @media (prefers-reduced-motion: reduce) {
      *, *::before, *::after {
        animation: none !important;
        transition: none !important;
        opacity: 1 !important;
        transform: none !important;
      }
      .sweep { opacity: 0 !important; }
    }
  </style>
  ${body}
</svg>
`;
}

function cardFrame(width, height, theme) {
  return `<rect x="0.5" y="0.5" width="${width - 1}" height="${height - 1}" rx="14" fill="${theme.bg}" stroke="${theme.border}" stroke-width="1"/>`;
}

function sampleBadge(x, y, theme, isSample) {
  if (!isSample) return '';
  return `<g transform="translate(${x}, ${y})">
    <rect x="0" y="0" width="94" height="22" rx="4" fill="${theme.surfaceAlt}" stroke="${theme.border}"/>
    <text x="47" y="14.5" text-anchor="middle" font-size="10" font-weight="700" fill="${theme.muted}">SAMPLE DATA</text>
  </g>`;
}

function wrapLines(text, maxChars, maxLines = 2) {
  const words = String(text || '').split(/\s+/).filter(Boolean);
  const lines = [];
  let cur = '';
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (next.length <= maxChars) {
      cur = next;
    } else {
      if (cur) lines.push(cur);
      cur = w;
      if (lines.length === maxLines) break;
    }
  }
  if (cur && lines.length < maxLines) lines.push(cur);
  if (lines.length === maxLines && words.join(' ').length > lines.join(' ').length) {
    lines[maxLines - 1] = `${lines[maxLines - 1].slice(0, Math.max(0, maxChars - 3))}...`;
  }
  return lines;
}

export async function buildHeaderCard(config, theme, avatarGrid, isSample) {
  const W = 1280;
  const H = 420;
  const nameUpper = (config.headerName || 'DEV').toUpperCase().slice(0, 8);
  const subtitle = `${config.role}  |  ${config.location}`;
  const tagLine = `@${config.username}`;
  const textPool = `${tagLine} ${nameUpper} ${subtitle} CREWAI CONTRIBUTOR OPEN SOURCE ${isSample ? 'SAMPLE DATA' : ''}`;
  const fontCss = await embeddedFontCss(textPool);

  // Left 40x40 avatar mosaic grouped into 20 diagonal wave bands.
  const avCell = 7.2;
  const avGap = 1.5;
  const avStep = avCell + avGap;
  const avX0 = 36;
  const avY0 = 36;
  const waveBuckets = Array.from({ length: 20 }, () => []);

  for (let r = 0; r < 40; r += 1) {
    for (let c = 0; c < 40; c += 1) {
      const level = avatarGrid[r * 40 + c];
      const shadeIdx = theme.name === 'light' ? (level === 0 ? 0 : 6 - Math.min(5, level - 1)) : level;
      const fill = theme.avatarRamp[shadeIdx];
      const x = (avX0 + c * avStep).toFixed(1);
      const y = (avY0 + r * avStep).toFixed(1);
      const bucket = Math.min(19, Math.floor((r + c) / 4));
      waveBuckets[bucket].push(`<rect x="${x}" y="${y}" width="${avCell}" height="${avCell}" rx="1.8" fill="${fill}"/>`);
    }
  }

  const avatarGroups = waveBuckets
    .map((rects, idx) => `<g class="av w${idx}">${rects.join('')}</g>`)
    .join('');

  // Right: 5x7 pixel font embedded in a contribution square matrix.
  const colsPerChar = 5;
  const charGap = 1;
  const wordCols = nameUpper.length * colsPerChar + Math.max(0, nameUpper.length - 1) * charGap;
  const gridCols = Math.max(wordCols + 4, 34);
  const gridRows = 9;
  const padLeft = Math.floor((gridCols - wordCols) / 2);
  const padTop = 1;
  const gX0 = 424;
  const gY0 = 96;
  const gWidth = 812;
  const gStep = Math.floor(gWidth / gridCols);
  const gCell = Math.max(10, gStep - 4);
  const rng = seededRand(20261216);

  const letterSet = new Set();
  for (let i = 0; i < nameUpper.length; i += 1) {
    const glyph = PIXEL_FONT_5X7[nameUpper[i]] || PIXEL_FONT_5X7[' '];
    const cOff = padLeft + i * (colsPerChar + charGap);
    for (let r = 0; r < 7; r += 1) {
      for (let c = 0; c < 5; c += 1) {
        if (glyph[r][c] === '1') {
          letterSet.add(`${padTop + r},${cOff + c}`);
        }
      }
    }
  }

  const bgGroups = [[], [], []];
  const fgCols = Array.from({ length: gridCols }, () => []);
  for (let r = 0; r < gridRows; r += 1) {
    for (let c = 0; c < gridCols; c += 1) {
      const x = gX0 + c * gStep;
      const y = gY0 + r * gStep;
      const key = `${r},${c}`;
      if (letterSet.has(key)) {
        fgCols[c].push(
          `<rect x="${x}" y="${y}" width="${gCell}" height="${gCell}" rx="3" fill="${theme.squares[3]}"/>`
        );
      } else {
        const randLv = rng() > 0.65 ? (rng() > 0.45 ? 2 : 1) : 0;
        bgGroups[(r + c) % 3].push(
          `<rect x="${x}" y="${y}" width="${gCell}" height="${gCell}" rx="3" fill="${theme.squares[randLv]}"/>`
        );
      }
    }
  }

  const bgMarkup = bgGroups
    .map((rects, idx) => `<g class="bgGrid bg${idx}">${rects.join('')}</g>`)
    .join('');

  const fgGroups = fgCols
    .map((rects, col) =>
      rects.length ? `<g class="nm c${col}">${rects.join('')}</g>` : ''
    )
    .join('');

  const waveCss = waveBuckets
    .map((_, i) => `.w${i} { animation-delay: ${(i * 0.06).toFixed(2)}s; }`)
    .join('\n');
  const nameCss = fgCols
    .map((rects, c) =>
      rects.length ? `.c${c} { animation-delay: ${(0.35 + c * 0.075).toFixed(3)}s; }` : ''
    )
    .join('\n');

  const css = `
    @keyframes sqPop {
      0% { opacity: 0.08; }
      8% { opacity: 1; }
      82% { opacity: 1; }
      91% { opacity: 0.08; }
      100% { opacity: 0.08; }
    }
    @keyframes bgSettle {
      0% { opacity: 0.92; }
      12% { opacity: 0.42; }
      82% { opacity: 0.42; }
      92% { opacity: 0.92; }
      100% { opacity: 0.92; }
    }
    @keyframes nameLight {
      0% { opacity: 0.10; transform: scale(0.65); }
      7% { opacity: 1; transform: scale(1.08); }
      13% { opacity: 1; transform: scale(1); }
      82% { opacity: 1; transform: scale(1); }
      91% { opacity: 0.10; transform: scale(0.65); }
      100% { opacity: 0.10; transform: scale(0.65); }
    }
    @keyframes sweepGlow {
      0%, 26% { opacity: 0; transform: translateX(-180px); }
      38% { opacity: 0.55; }
      54% { opacity: 0; transform: translateX(840px); }
      100% { opacity: 0; transform: translateX(840px); }
    }
    .av { animation: sqPop ${CYCLE} ease-in-out infinite both; }
    .bgGrid { animation: bgSettle ${CYCLE} ease-in-out infinite both; }
    .bg0 { animation-delay: 0s; }
    .bg1 { animation-delay: 0.2s; }
    .bg2 { animation-delay: 0.4s; }
    .nm {
      transform-box: fill-box;
      transform-origin: center;
      animation: nameLight ${CYCLE} ease-out infinite both;
    }
    .sweep { animation: sweepGlow ${CYCLE} ease-in-out infinite both; }
    ${waveCss}
    ${nameCss}
  `;

  const sweepClipY = gY0 - 4;
  const sweepClipH = gridRows * gStep + 8;

  const body = `
    ${cardFrame(W, H, theme)}
    <rect x="28" y="28" width="364" height="364" rx="10" fill="${theme.surface}" stroke="${theme.border}"/>
    ${avatarGroups}
    <text x="424" y="64" font-size="14" font-weight="700" fill="${theme.accentStrong}" letter-spacing="1">${escXml(tagLine)}</text>
    ${sampleBadge(1150, 44, theme, isSample)}
    ${bgMarkup}
    <g>${fgGroups}</g>
    <defs>
      <clipPath id="nameArea">
        <rect x="${gX0}" y="${sweepClipY}" width="${gWidth}" height="${sweepClipH}" rx="4"/>
      </clipPath>
      <linearGradient id="sweepGrad" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stop-color="${theme.squares[4]}" stop-opacity="0"/>
        <stop offset="50%" stop-color="#FFFFFF" stop-opacity="0.85"/>
        <stop offset="100%" stop-color="${theme.squares[4]}" stop-opacity="0"/>
      </linearGradient>
    </defs>
    <g clip-path="url(#nameArea)">
      <rect class="sweep" x="${gX0}" y="${sweepClipY}" width="160" height="${sweepClipH}" fill="url(#sweepGrad)"/>
    </g>
    <text x="424" y="330" font-size="20" font-weight="700" fill="${theme.text}">${escXml(config.role)}</text>
    <rect x="424" y="352" width="12" height="12" rx="2.5" fill="${theme.squares[3]}"/>
    <text x="444" y="363" font-size="14" fill="${theme.muted}">${escXml(config.location)}</text>
    <rect x="424" y="382" width="816" height="2" fill="${theme.border}"/>
  `;

  return wrapSvg({
    width: W,
    height: H,
    title: `${config.username} animated contribution-square header`,
    css,
    body,
    fontText: fontCss,
  });
}

export async function buildAboutCard(config, theme) {
  const W = 1280;
  const rows = config.about.slice(0, 4);
  const H = 96 + rows.length * 46;
  const textPool = `ABOUT git log --graph --oneline (HEAD -> main) ${rows.map((r) => `${shortHash(r.message)} ${r.message} ${r.date}`).join(' ')}`;
  const fontCss = await embeddedFontCss(textPool);

  const lineStartY = 86;
  const lineEndY = lineStartY + (rows.length - 1) * 46;
  const railLen = Math.max(40, lineEndY - lineStartY);

  const rowMarkup = rows
    .map((row, idx) => {
      const y = lineStartY + idx * 46;
      const hash = shortHash(`${row.message}-${row.date}`);
      const isHead = idx === 0;
      const hashX = 82;
      const msgX = isHead ? 286 : 168;
      const headBadge = isHead
        ? `<rect x="164" y="${y - 14}" width="110" height="22" rx="4" fill="${theme.squares[1]}" stroke="${theme.squares[3]}"/>
           <text x="219" y="${y + 1}" text-anchor="middle" font-size="11" font-weight="700" fill="${theme.accentStrong}">HEAD -&gt; main</text>`
        : '';
      const dotFill = isHead ? theme.squares[4] : theme.squares[3 - Math.min(2, idx - 1)];

      return `<g class="commit r${idx}">
        <rect x="47" y="${y - 7}" width="14" height="14" rx="3" fill="${dotFill}" stroke="${theme.bg}" stroke-width="2"/>
        <text x="${hashX}" y="${y + 4}" font-size="13" font-weight="700" fill="${theme.accentStrong}">${hash}</text>
        ${headBadge}
        <text x="${msgX}" y="${y + 4}" font-size="14" fill="${theme.text}">${escXml(row.message)}</text>
        <text x="1244" y="${y + 4}" text-anchor="end" font-size="13" fill="${theme.muted}">${escXml(row.date)}</text>
      </g>`;
    })
    .join('');

  const rowCss = rows
    .map((_, idx) => `.r${idx} { animation-delay: ${(idx * 0.28).toFixed(2)}s; }`)
    .join('\n');

  const css = `
    @keyframes railDraw {
      0% { stroke-dashoffset: ${railLen}; }
      14% { stroke-dashoffset: 0; }
      88% { stroke-dashoffset: 0; }
      95% { stroke-dashoffset: ${railLen}; }
      100% { stroke-dashoffset: ${railLen}; }
    }
    @keyframes rowIn {
      0% { opacity: 0; transform: translateX(-10px); }
      7% { opacity: 1; transform: translateX(0); }
      88% { opacity: 1; transform: translateX(0); }
      95% { opacity: 0; transform: translateX(-6px); }
      100% { opacity: 0; }
    }
    .rail {
      stroke-dasharray: ${railLen};
      animation: railDraw ${CYCLE} ease-in-out infinite both;
    }
    .commit { animation: rowIn ${CYCLE} ease-in-out infinite both; }
    ${rowCss}
  `;

  const body = `
    ${cardFrame(W, H, theme)}
    <text x="36" y="42" font-size="12" font-weight="700" fill="${theme.muted}" letter-spacing="1.2">ABOUT  //  git log --graph --oneline</text>
    <line class="rail" x1="54" y1="${lineStartY}" x2="54" y2="${lineEndY}" stroke="${theme.squares[3]}" stroke-width="3" stroke-linecap="round"/>
    ${rowMarkup}
  `;

  return wrapSvg({
    width: W,
    height: H,
    title: 'About git log timeline',
    css,
    body,
    fontText: fontCss,
  });
}

export async function buildStackCard(config, theme) {
  const W = 1280;
  const items = config.stack.slice(0, 16);
  const cols = 8;
  const rows = Math.ceil(items.length / cols);
  const tileW = 138;
  const tileH = 92;
  const gap = 14;
  const x0 = 39;
  const y0 = 66;
  const H = y0 + rows * tileH + (rows - 1) * gap + 32;

  const textPool = `STACK TOOLS ${items.map((i) => i.name).join(' ')}`;
  const fontCss = await embeddedFontCss(textPool);

  const tiles = items
    .map((item, idx) => {
      const r = Math.floor(idx / cols);
      const c = idx % cols;
      const x = x0 + c * (tileW + gap);
      const y = y0 + r * (tileH + gap);
      const iconSvg = renderIcon(item.icon, x + tileW / 2 - 15, y + 16, 30, theme.text);
      return `<g class="tile t${idx}">
        <rect x="${x}" y="${y}" width="${tileW}" height="${tileH}" rx="10" fill="${theme.surface}" stroke="${theme.border}"/>
        <rect x="${x + tileW - 16}" y="${y + 8}" width="8" height="8" rx="2" fill="${theme.squares[2 + (idx % 3)]}"/>
        ${iconSvg}
        <text x="${x + tileW / 2}" y="${y + 72}" text-anchor="middle" font-size="12" font-weight="700" fill="${theme.text}">${escXml(item.name)}</text>
      </g>`;
    })
    .join('');

  const tileCss = items
    .map((_, idx) => `.t${idx} { animation-delay: ${(idx * 0.09).toFixed(2)}s; }`)
    .join('\n');

  const css = `
    @keyframes tileFlip {
      0% { opacity: 0; transform: scaleY(0.15); }
      7% { opacity: 1; transform: scaleY(1); }
      88% { opacity: 1; transform: scaleY(1); }
      95% { opacity: 0; transform: scaleY(0.15); }
      100% { opacity: 0; transform: scaleY(0.15); }
    }
    .tile {
      transform-box: fill-box;
      transform-origin: center;
      animation: tileFlip ${CYCLE} ease-out infinite both;
    }
    ${tileCss}
  `;

  const body = `
    ${cardFrame(W, H, theme)}
    <text x="36" y="42" font-size="12" font-weight="700" fill="${theme.muted}" letter-spacing="1.2">STACK  //  ${items.length} TOOLS</text>
    ${tiles}
  `;

  return wrapSvg({
    width: W,
    height: H,
    title: 'Tech stack grid',
    css,
    body,
    fontText: fontCss,
  });
}

export async function buildStatsCard(data, theme, isSample) {
  const W = 630;
  const H = 330;
  const stats = data.stats;
  const metrics = [
    { label: 'COMMITS', value: stats.commits },
    { label: 'PRS', value: stats.prs },
    { label: 'ISSUES', value: stats.issues },
    { label: 'STARS', value: stats.stars },
    { label: 'REPOS', value: stats.repos },
  ];

  const textPool = `STATS SAMPLE DATA LOG SCALE ${metrics.map((m) => `${m.label} ${m.value}`).join(' ')}`;
  const fontCss = await embeddedFontCss(textPool);

  const maxVal = Math.max(100, ...metrics.map((m) => m.value));
  const maxBlocks = 10;
  const blockW = 46;
  const blockH = 14;
  const blockGap = 4;
  const baseY = 270;
  const colStep = 108;
  const x0 = 76;

  let blockRules = '';
  const towers = metrics
    .map((m, colIdx) => {
      const cx = x0 + colIdx * colStep;
      const count =
        m.value <= 0
          ? 1
          : Math.min(maxBlocks, Math.max(1, Math.round((Math.log10(m.value + 1) / Math.log10(maxVal + 1)) * maxBlocks)));
      const blocks = [];
      for (let b = 0; b < count; b += 1) {
        const y = baseY - (b + 1) * (blockH + blockGap);
        const shade = theme.squares[Math.min(4, 1 + Math.floor((b / maxBlocks) * 4))];
        const delay = (colIdx * 0.16 + b * 0.06).toFixed(2);
        const cls = `sb_${colIdx}_${b}`;
        blockRules += `.${cls} { animation-delay: ${delay}s; }\n`;
        blocks.push(
          `<rect class="blk ${cls}" x="${cx}" y="${y}" width="${blockW}" height="${blockH}" rx="3" fill="${shade}"/>`
        );
      }
      const topY = baseY - count * (blockH + blockGap) - 10;
      const numDelay = (colIdx * 0.16 + count * 0.06 + 0.08).toFixed(2);
      blockRules += `.sn_${colIdx} { animation-delay: ${numDelay}s; }\n`;
      return `
        ${blocks.join('')}
        <text class="num sn_${colIdx}" x="${cx + blockW / 2}" y="${topY}" text-anchor="middle" font-size="14" font-weight="700" fill="${theme.text}">${m.value}</text>
        <text x="${cx + blockW / 2}" y="298" text-anchor="middle" font-size="11" font-weight="700" fill="${theme.muted}">${m.label}</text>
      `;
    })
    .join('');

  const css = `
    @keyframes dropBlock {
      0% { opacity: 0; transform: translateY(-22px); }
      6% { opacity: 1; transform: translateY(0); }
      88% { opacity: 1; transform: translateY(0); }
      95% { opacity: 0; transform: translateY(-10px); }
      100% { opacity: 0; }
    }
    @keyframes numPop {
      0% { opacity: 0; }
      6% { opacity: 1; }
      88% { opacity: 1; }
      95% { opacity: 0; }
      100% { opacity: 0; }
    }
    .blk { animation: dropBlock ${CYCLE} cubic-bezier(0.22, 1, 0.36, 1) infinite both; }
    .num { animation: numPop ${CYCLE} ease-in-out infinite both; }
    ${blockRules}
  `;

  const body = `
    ${cardFrame(W, H, theme)}
    <text x="30" y="40" font-size="12" font-weight="700" fill="${theme.muted}" letter-spacing="1.2">STATS  //  LOG SCALE</text>
    ${sampleBadge(508, 22, theme, isSample)}
    <line x1="36" y1="${baseY}" x2="${W - 36}" y2="${baseY}" stroke="${theme.border}" stroke-width="1"/>
    ${towers}
  `;

  return wrapSvg({
    width: W,
    height: H,
    title: 'GitHub stats towers',
    css,
    body,
    fontText: fontCss,
  });
}

export async function buildLanguagesCard(data, theme, isSample) {
  const W = 630;
  const H = 330;

  const rawLangs = (data.languages || []).slice(0, 5);
  const topSum = rawLangs.reduce((acc, l) => acc + l.percent, 0);
  const langPalette = [
    theme.squares[4],
    theme.squares[3],
    theme.squares[2],
    theme.squares[1],
    theme.avatarRamp[1],
  ];
  const items = rawLangs.map((l, idx) => ({
    name: l.name,
    percent: l.percent,
    blocks: 0,
    color: langPalette[idx] || theme.squares[1],
  }));
  if (100 - topSum >= 0.5 && items.length > 0) {
    items.push({ name: 'Other', percent: Math.max(0, 100 - topSum), blocks: 0, color: theme.squares[0] });
  }

  // Allocate exact 100 squares via largest remainder method.
  let used = 0;
  const remainders = items.map((item, idx) => {
    const exact = item.percent;
    const base = Math.floor(exact);
    used += base;
    item.blocks = base;
    return { idx, rem: exact - base };
  });
  remainders.sort((a, b) => b.rem - a.rem);
  for (let i = 0; i < 100 - used && i < remainders.length; i += 1) {
    items[remainders[i].idx].blocks += 1;
  }

  const squareColors = [];
  for (const item of items) {
    for (let i = 0; i < item.blocks; i += 1) {
      squareColors.push(item.color);
    }
  }
  while (squareColors.length < 100) squareColors.push(theme.squares[0]);

  const textPool = `LANGUAGES 1% PER SQUARE SAMPLE DATA ${items.map((i) => `${i.name} ${i.percent.toFixed(1)}%`).join(' ')}`;
  const fontCss = await embeddedFontCss(textPool);

  const cell = 19;
  const gap = 4;
  const step = cell + gap;
  const gx0 = 34;
  const gy0 = 70;
  const waveGroups = Array.from({ length: 20 }, () => []);

  for (let idx = 0; idx < 100; idx += 1) {
    const r = Math.floor(idx / 10);
    const c = idx % 10;
    const x = gx0 + c * step;
    const y = gy0 + r * step;
    const wave = Math.floor(idx / 5);
    waveGroups[wave].push(
      `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="3.5" fill="${squareColors[idx]}" stroke="${theme.bg}" stroke-width="0.5"/>`
    );
  }

  const gridSvg = waveGroups
    .map((rects, w) => `<g class="lg w${w}">${rects.join('')}</g>`)
    .join('');

  const legendX = 296;
  const legendSvg = items
    .map((item, idx) => {
      const y = 84 + idx * 36;
      return `<g>
        <rect x="${legendX}" y="${y - 11}" width="14" height="14" rx="3" fill="${item.color}" stroke="${theme.border}"/>
        <text x="${legendX + 24}" y="${y}" font-size="13" font-weight="700" fill="${theme.text}">${escXml(item.name)}</text>
        <text x="${W - 34}" y="${y}" text-anchor="end" font-size="13" fill="${theme.muted}">${item.percent.toFixed(1)}%</text>
      </g>`;
    })
    .join('');

  const waveCss = waveGroups
    .map((_, w) => `.w${w} { animation-delay: ${(w * 0.08).toFixed(2)}s; }`)
    .join('\n');

  const css = `
    @keyframes sqFill {
      0% { opacity: 0.1; transform: scale(0.75); }
      6% { opacity: 1; transform: scale(1); }
      88% { opacity: 1; transform: scale(1); }
      95% { opacity: 0.1; transform: scale(0.75); }
      100% { opacity: 0.1; }
    }
    .lg {
      transform-box: fill-box;
      transform-origin: center;
      animation: sqFill ${CYCLE} ease-out infinite both;
    }
    ${waveCss}
  `;

  const body = `
    ${cardFrame(W, H, theme)}
    <text x="30" y="40" font-size="12" font-weight="700" fill="${theme.muted}" letter-spacing="1.2">LANGUAGES  //  1 SQUARE = 1%</text>
    ${sampleBadge(508, 22, theme, isSample)}
    ${gridSvg}
    ${legendSvg}
  `;

  return wrapSvg({
    width: W,
    height: H,
    title: 'Languages breakdown 10x10 grid',
    css,
    body,
    fontText: fontCss,
  });
}

function levelIndex(level) {
  switch (level) {
    case 'FIRST_QUARTILE':
      return 1;
    case 'SECOND_QUARTILE':
      return 2;
    case 'THIRD_QUARTILE':
      return 3;
    case 'FOURTH_QUARTILE':
      return 4;
    default:
      return 0;
  }
}

export async function buildStreakCard(data, theme, isSample) {
  const W = 1280;
  const H = 300;
  const weeks = (data.calendar?.weeks || []).slice(-53);
  const longestDates = data.streaks?.longest?.dates || [];
  const longestSet = new Set(longestDates);

  const curRange =
    data.streaks?.current?.start && data.streaks?.current?.end
      ? `${data.streaks.current.start} to ${data.streaks.current.end}`
      : 'No active streak';
  const longRange =
    data.streaks?.longest?.start && data.streaks?.longest?.end
      ? `${data.streaks.longest.start} to ${data.streaks.longest.end}`
      : 'No streak recorded';

  const totalStr = String(data.calendar?.totalContributions ?? 0);
  const curStr = `${data.streaks?.current?.count ?? 0} days`;
  const longStr = `${data.streaks?.longest?.count ?? 0} days`;
  const textPool = `STREAK YEAR CONTRIBUTIONS LONGEST CURRENT SAMPLE DATA Less More ${totalStr} ${curStr} ${longStr} ${curRange} ${longRange}`;
  const fontCss = await embeddedFontCss(textPool);

  const gx0 = 36;
  const gy0 = 76;
  const cell = 12;
  const gap = 3;
  const step = cell + gap;

  const weekWaves = Array.from({ length: 18 }, () => []);
  const streakRects = [];
  const longestOrder = new Map(longestDates.map((d, i) => [d, i]));

  weeks.forEach((week, wIdx) => {
    const wave = Math.min(17, Math.floor(wIdx / 3));
    (week.contributionDays || []).forEach((day, dIdx) => {
      const x = gx0 + wIdx * step;
      const y = gy0 + dIdx * step;
      const lv = levelIndex(day.contributionLevel);
      if (longestSet.has(day.date)) {
        const order = longestOrder.get(day.date) ?? 0;
        streakRects.push({
          order,
          svg: `<rect class="st s${order}" x="${x}" y="${y}" width="${cell}" height="${cell}" rx="2.5" fill="${theme.squares[4]}" stroke="${theme.text}" stroke-width="0.6"/>`,
        });
      } else {
        weekWaves[wave].push(
          `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="2.5" fill="${theme.squares[lv]}"/>`
        );
      }
    });
  });

  streakRects.sort((a, b) => a.order - b.order);
  const baseWeeksSvg = weekWaves
    .map((rects, w) => `<g class="cal cw${w}">${rects.join('')}</g>`)
    .join('');

  const waveCss = weekWaves
    .map((_, w) => `.cw${w} { animation-delay: ${(w * 0.05).toFixed(2)}s; }`)
    .join('\n');

  const maxStreakStep = Math.min(0.08, 1.4 / Math.max(1, streakRects.length));
  const streakCss = streakRects
    .map((r) => `.s${r.order} { animation-delay: ${(1.0 + r.order * maxStreakStep).toFixed(2)}s; }`)
    .join('\n');

  const css = `
    @keyframes calIn {
      0% { opacity: 0.1; }
      7% { opacity: 1; }
      88% { opacity: 1; }
      95% { opacity: 0.1; }
      100% { opacity: 0.1; }
    }
    @keyframes streakLit {
      0%, 6% { opacity: 0.15; transform: scale(0.75); }
      12% { opacity: 1; transform: scale(1.18); }
      20% { opacity: 1; transform: scale(1); }
      88% { opacity: 1; transform: scale(1); }
      95% { opacity: 0.15; transform: scale(0.75); }
      100% { opacity: 0.15; transform: scale(0.75); }
    }
    .cal { animation: calIn ${CYCLE} ease-in-out infinite both; }
    .st {
      transform-box: fill-box;
      transform-origin: center;
      animation: streakLit ${CYCLE} ease-in-out infinite both;
    }
    ${waveCss}
    ${streakCss}
  `;

  const sx = 866;
  const statPanel = `
    <g transform="translate(${sx}, 68)">
      <rect x="0" y="0" width="378" height="58" rx="8" fill="${theme.surface}" stroke="${theme.border}"/>
      <text x="16" y="24" font-size="11" font-weight="700" fill="${theme.muted}">TOTAL CONTRIBUTIONS</text>
      <text x="16" y="45" font-size="11" fill="${theme.muted}">Past 12 months</text>
      <text x="362" y="38" text-anchor="end" font-size="22" font-weight="700" fill="${theme.text}">${escXml(totalStr)}</text>
    </g>
    <g transform="translate(${sx}, 138)">
      <rect x="0" y="0" width="378" height="58" rx="8" fill="${theme.surface}" stroke="${theme.border}"/>
      <text x="16" y="24" font-size="11" font-weight="700" fill="${theme.muted}">CURRENT STREAK</text>
      <text x="16" y="45" font-size="11" fill="${theme.muted}">${escXml(curRange)}</text>
      <text x="362" y="38" text-anchor="end" font-size="20" font-weight="700" fill="${theme.accentStrong}">${escXml(curStr)}</text>
    </g>
    <g transform="translate(${sx}, 208)">
      <rect x="0" y="0" width="378" height="58" rx="8" fill="${theme.surface}" stroke="${theme.squares[3]}"/>
      <text x="16" y="24" font-size="11" font-weight="700" fill="${theme.accentStrong}">LONGEST STREAK</text>
      <text x="16" y="45" font-size="11" fill="${theme.muted}">${escXml(longRange)}</text>
      <text x="362" y="38" text-anchor="end" font-size="20" font-weight="700" fill="${theme.text}">${escXml(longStr)}</text>
    </g>
  `;

  const body = `
    ${cardFrame(W, H, theme)}
    <text x="36" y="42" font-size="12" font-weight="700" fill="${theme.muted}" letter-spacing="1.2">STREAK  //  CONTRIBUTION CALENDAR</text>
    ${sampleBadge(738, 24, theme, isSample)}
    ${baseWeeksSvg}
    ${streakRects.map((r) => r.svg).join('')}
    <text x="36" y="216" font-size="11" fill="${theme.muted}">Highlighted squares trace the longest active streak day by day.</text>
    <g transform="translate(682, 204)">
      <text x="0" y="10" font-size="10" fill="${theme.muted}">Less</text>
      ${theme.squares.map((c, i) => `<rect x="${30 + i * 16}" y="0" width="12" height="12" rx="2.5" fill="${c}"/>`).join('')}
      <text x="116" y="10" font-size="10" fill="${theme.muted}">More</text>
    </g>
    ${statPanel}
  `;

  return wrapSvg({
    width: W,
    height: H,
    title: 'Annual contribution calendar and streak',
    css,
    body,
    fontText: fontCss,
  });
}

export async function buildProjectsHeadingCard(config, theme) {
  const W = 1280;
  const H = 68;
  const title = 'PROJECTS  //  SELECTED BUILDS';
  const fontCss = await embeddedFontCss(`${title} ${config.projects.length} REPOS`);

  const squares = [0, 1, 2, 3]
    .map(
      (i) =>
        `<rect class="ph p${i}" x="${1140 + i * 24}" y="26" width="16" height="16" rx="3" fill="${theme.squares[i + 1]}"/>`
    )
    .join('');

  const css = `
    @keyframes phPop {
      0% { opacity: 0.15; }
      8% { opacity: 1; }
      88% { opacity: 1; }
      95% { opacity: 0.15; }
      100% { opacity: 0.15; }
    }
    .ph { animation: phPop ${CYCLE} ease-in-out infinite both; }
    .p0 { animation-delay: 0s; }
    .p1 { animation-delay: 0.12s; }
    .p2 { animation-delay: 0.24s; }
    .p3 { animation-delay: 0.36s; }
  `;

  const body = `
    ${cardFrame(W, H, theme)}
    <text x="36" y="40" font-size="13" font-weight="700" fill="${theme.text}" letter-spacing="1.2">${title}</text>
    ${squares}
  `;

  return wrapSvg({
    width: W,
    height: H,
    title: 'Projects section heading',
    css,
    body,
    fontText: fontCss,
  });
}

export async function buildProjectCard(project, index, theme) {
  const W = 630;
  const H = 196;
  const descLines = wrapLines(project.description, 52, 2);
  const tags = (project.tags || []).slice(0, 3);
  const textPool = `${project.name} ${descLines.join(' ')} ${project.language} ${tags.join(' ')} ->`;
  const fontCss = await embeddedFontCss(textPool);

  let tagX = 165;
  const tagMarkup = tags
    .map((t) => {
      const tw = t.length * 8 + 18;
      const svg = `<g>
        <rect x="${tagX}" y="140" width="${tw}" height="24" rx="4" fill="${theme.surface}" stroke="${theme.border}"/>
        <text x="${tagX + tw / 2}" y="156" text-anchor="middle" font-size="11" fill="${theme.muted}">${escXml(t)}</text>
      </g>`;
      tagX += tw + 8;
      return svg;
    })
    .join('');

  const descMarkup = descLines
    .map(
      (line, i) =>
        `<text x="30" y="${84 + i * 22}" font-size="13" fill="${theme.muted}">${escXml(line)}</text>`
    )
    .join('');

  const css = `
    @keyframes projPop {
      0% { opacity: 0.2; transform: translateY(6px); }
      8% { opacity: 1; transform: translateY(0); }
      88% { opacity: 1; transform: translateY(0); }
      95% { opacity: 0.2; }
      100% { opacity: 0.2; }
    }
    .cardIn { animation: projPop ${CYCLE} ease-out infinite both; animation-delay: ${(index * 0.18).toFixed(2)}s; }
  `;

  const body = `
    ${cardFrame(W, H, theme)}
    <g class="cardIn">
      <rect x="30" y="28" width="12" height="12" rx="3" fill="${theme.squares[4]}"/>
      <text x="52" y="39" font-size="18" font-weight="700" fill="${theme.text}">${escXml(project.name)}</text>
      <text x="${W - 30}" y="39" text-anchor="end" font-size="16" font-weight="700" fill="${theme.accentStrong}">-&gt;</text>
      ${descMarkup}
      <circle cx="36" cy="152" r="5" fill="${project.languageColor || theme.squares[3]}"/>
      <text x="48" y="156" font-size="12" font-weight="700" fill="${theme.text}">${escXml(project.language)}</text>
      ${tagMarkup}
    </g>
  `;

  return wrapSvg({
    width: W,
    height: H,
    title: `${project.name} repository card`,
    css,
    body,
    fontText: fontCss,
  });
}

export async function buildLinkCard(link, index, theme) {
  const W = 300;
  const H = 86;
  const textPool = `${link.label} ${link.handle}`;
  const fontCss = await embeddedFontCss(textPool);
  const iconSvg = renderIcon(link.icon, 24, 27, 30, theme.accentStrong);

  const css = `
    @keyframes btnPulse {
      0% { opacity: 0.2; }
      8% { opacity: 1; }
      88% { opacity: 1; }
      95% { opacity: 0.2; }
      100% { opacity: 0.2; }
    }
    .lk { animation: btnPulse ${CYCLE} ease-out infinite both; animation-delay: ${(index * 0.14).toFixed(2)}s; }
  `;

  const body = `
    ${cardFrame(W, H, theme)}
    <g class="lk">
      <rect x="16" y="19" width="46" height="46" rx="9" fill="${theme.surface}" stroke="${theme.border}"/>
      ${iconSvg}
      <text x="76" y="37" font-size="14" font-weight="700" fill="${theme.text}">${escXml(link.label)}</text>
      <text x="76" y="57" font-size="11" fill="${theme.muted}">${escXml(link.handle)}</text>
      <rect x="272" y="37" width="10" height="10" rx="2" fill="${theme.squares[3]}"/>
    </g>
  `;

  return wrapSvg({
    width: W,
    height: H,
    title: `${link.label} link button`,
    css,
    body,
    fontText: fontCss,
  });
}

export async function buildFooterCard(theme) {
  const W = 1280;
  const H = 96;
  const leftText = '$ git push origin main';
  const rightText = 'Everything up-to-date';
  const fontCss = await embeddedFontCss(`${leftText} ${rightText}`);

  const totalSquares = 24;
  const x0 = 400;
  const sqSize = 14;
  const gap = 6;
  let rules = '';
  const bars = Array.from({ length: totalSquares }, (_, i) => {
    const x = x0 + i * (sqSize + gap);
    const delay = (i * 0.08).toFixed(2);
    const shade = theme.squares[1 + Math.min(3, Math.floor((i / totalSquares) * 4))];
    rules += `.fb${i} { animation-delay: ${delay}s; }\n`;
    return `<rect class="fb fb${i}" x="${x}" y="41" width="${sqSize}" height="${sqSize}" rx="3" fill="${shade}"/>`;
  }).join('');

  const css = `
    @keyframes barFill {
      0% { opacity: 0.12; }
      6% { opacity: 1; }
      88% { opacity: 1; }
      95% { opacity: 0.12; }
      100% { opacity: 0.12; }
    }
    @keyframes doneFade {
      0%, 15% { opacity: 0; }
      22% { opacity: 1; }
      88% { opacity: 1; }
      95% { opacity: 0; }
      100% { opacity: 0; }
    }
    .fb { animation: barFill ${CYCLE} ease-in-out infinite both; }
    .done { animation: doneFade ${CYCLE} ease-in-out infinite both; }
    ${rules}
  `;

  const body = `
    ${cardFrame(W, H, theme)}
    <text x="36" y="53" font-size="14" font-weight="700" fill="${theme.text}">${leftText}</text>
    ${bars}
    <text class="done" x="${W - 36}" y="53" text-anchor="end" font-size="14" font-weight="700" fill="${theme.accentStrong}">${rightText}</text>
  `;

  return wrapSvg({
    width: W,
    height: H,
    title: 'git push origin main footer',
    css,
    body,
    fontText: fontCss,
  });
}
