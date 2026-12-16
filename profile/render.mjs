import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { THEMES } from './lib/theme.mjs';
import {
  buildAboutCard,
  buildFooterCard,
  buildHeaderCard,
  buildLanguagesCard,
  buildLinkCard,
  buildProjectCard,
  buildProjectsHeadingCard,
  buildStackCard,
  buildStatsCard,
  buildStreakCard,
} from './lib/cards.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

function buildSampleData(username) {
  const weeks = [];
  const baseDate = new Date('2025-12-21T00:00:00Z');
  const longestDates = [];
  for (let w = 0; w < 53; w += 1) {
    const contributionDays = [];
    for (let d = 0; d < 7; d += 1) {
      const dt = new Date(baseDate.getTime() + (w * 7 + d) * 86400000);
      const iso = dt.toISOString().slice(0, 10);
      const v = (w * 7 + d) % 5;
      const levels = ['NONE', 'FIRST_QUARTILE', 'SECOND_QUARTILE', 'THIRD_QUARTILE', 'FOURTH_QUARTILE'];
      if (w >= 28 && w <= 30) {
        longestDates.push(iso);
      }
      contributionDays.push({
        date: iso,
        contributionCount: v === 0 ? 0 : v * 2,
        contributionLevel: levels[v],
      });
    }
    weeks.push({ contributionDays });
  }
  return {
    username,
    stats: { commits: 128, prs: 14, issues: 9, stars: 8, repos: 12, followers: 10 },
    calendar: { totalContributions: 240, weeks },
    streaks: {
      current: { count: 4, start: '2026-12-13', end: '2026-12-16' },
      longest: { count: longestDates.length, start: longestDates[0], end: longestDates.at(-1), dates: longestDates },
    },
    languages: [
      { name: 'Python', percent: 52.0 },
      { name: 'TypeScript', percent: 26.0 },
      { name: 'JavaScript', percent: 12.0 },
      { name: 'HTML', percent: 6.0 },
      { name: 'CSS', percent: 4.0 },
    ],
  };
}

async function avatarTo40x40Grid(config) {
  const imgPath = path.join(ROOT, config.avatar.file);
  const meta = await sharp(imgPath).metadata();
  const crop = config.avatar.crop || { left: 0.15, top: 0.0, width: 0.7, height: 0.7 };
  const extractBox = {
    left: Math.max(0, Math.round((meta.width || 400) * crop.left)),
    top: Math.max(0, Math.round((meta.height || 400) * crop.top)),
    width: Math.max(40, Math.round((meta.width || 400) * crop.width)),
    height: Math.max(40, Math.round((meta.height || 400) * crop.height)),
  };

  const raw = await sharp(imgPath)
    .extract(extractBox)
    .resize(40, 40, { fit: 'cover' })
    .greyscale()
    .raw()
    .toBuffer();

  // Sample outer corners to estimate background band, keeping face/hair contrast crisp.
  const borderVals = [];
  for (let r = 0; r < 40; r += 1) {
    for (let c = 0; c < 40; c += 1) {
      if (r < 2 || c < 2 || c > 37) borderVals.push(raw[r * 40 + c]);
    }
  }
  borderVals.sort((a, b) => a - b);
  const bgMedian = borderVals[Math.floor(borderVals.length / 2)] || 45;

  const grid = new Array(1600);
  for (let i = 0; i < 1600; i += 1) {
    const lum = raw[i];
    const r = Math.floor(i / 40);
    const c = i % 40;
    const isOuter = r < 4 || c < 3 || c > 36;
    if (isOuter && Math.abs(lum - bgMedian) < 20) {
      grid[i] = 0;
      continue;
    }
    // Map dark hair slightly above background (level 1-2) and bright skin/headphones up to 6.
    if (lum < 28) {
      grid[i] = 1;
    } else if (Math.abs(lum - bgMedian) < 16 && lum < 72) {
      grid[i] = 0;
    } else {
      const norm = Math.max(0, Math.min(1, (lum - 40) / 205));
      grid[i] = Math.min(6, Math.max(2, Math.round(2 + norm * 4)));
    }
  }
  return grid;
}

function validateSvg(name, content) {
  if (!content.startsWith('<?xml') || !content.includes('<svg') || !content.includes('</svg>')) {
    throw new Error(`Invalid SVG structure in ${name}`);
  }
  if (/<script\b/i.test(content)) {
    throw new Error(`Forbidden <script> tag in ${name}`);
  }
  if (/:hover\b/i.test(content)) {
    throw new Error(`Forbidden :hover selector in ${name}`);
  }
  const openCount = (content.match(/<svg\b/g) || []).length;
  const closeCount = (content.match(/<\/svg>/g) || []).length;
  if (openCount !== 1 || closeCount !== 1) {
    throw new Error(`Unbalanced <svg> tags in ${name}`);
  }
}

function pictureTag(baseName, alt, widthAttr = 'width="100%"') {
  return `<picture>
  <source media="(prefers-color-scheme: dark)" srcset="profile/cards/${baseName}-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="profile/cards/${baseName}-light.svg">
  <img ${widthAttr} src="profile/cards/${baseName}-dark.svg" alt="${alt}">
</picture>`;
}

function buildReadme(config) {
  const projectPairs = [];
  for (let i = 0; i < config.projects.length; i += 2) {
    const left = config.projects[i];
    const right = config.projects[i + 1];
    const leftHtml = `<a href="${left.url}">${pictureTag(`project-${i}`, `${left.name} repository card`, 'width="49%"')}</a>`;
    const rightHtml = right
      ? `<a href="${right.url}">${pictureTag(`project-${i + 1}`, `${right.name} repository card`, 'width="49%"')}</a>`
      : '';
    projectPairs.push(`<p align="center">\n  ${leftHtml}\n  ${rightHtml}\n</p>`);
  }

  const linkRow = config.links
    .map(
      (link, idx) =>
        `<a href="${link.url}">${pictureTag(`link-${idx}`, `${link.label}: ${link.handle}`, 'width="23%"')}</a>`
    )
    .join('\n  ');

  return `<p align="center">
  ${pictureTag('header', `${config.username} animated contribution-square header`)}
</p>

<p align="center">
  ${pictureTag('about', 'About timeline formatted as git log')}
</p>

<p align="center">
  ${pictureTag('stack', 'Technology stack tiles')}
</p>

<p align="center">
  ${pictureTag('stats', 'GitHub stats stacked blocks', 'width="49%"')}
  ${pictureTag('languages', 'Language distribution 10x10 grid', 'width="49%"')}
</p>

<p align="center">
  ${pictureTag('streak', 'Contribution calendar and longest streak')}
</p>

<p align="center">
  ${pictureTag('projects-heading', 'Projects section heading')}
</p>

${projectPairs.join('\n\n')}

<p align="center">
  ${linkRow}
</p>

<p align="center">
  ${pictureTag('footer', 'git push origin main footer')}
</p>
`;
}

function buildPreviewHtml(config) {
  const fullCards = ['header', 'about', 'stack', 'streak', 'projects-heading', 'footer'];
  const renderBlock = (mode) => `
    <section class="col ${mode}">
      <h2>${mode.toUpperCase()} MODE</h2>
      <img class="full" src="cards/header-${mode}.svg" alt="header">
      <img class="full" src="cards/about-${mode}.svg" alt="about">
      <img class="full" src="cards/stack-${mode}.svg" alt="stack">
      <div class="pair">
        <img src="cards/stats-${mode}.svg" alt="stats">
        <img src="cards/languages-${mode}.svg" alt="languages">
      </div>
      <img class="full" src="cards/streak-${mode}.svg" alt="streak">
      <img class="full" src="cards/projects-heading-${mode}.svg" alt="projects heading">
      <div class="pair">
        <img src="cards/project-0-${mode}.svg" alt="p0">
        <img src="cards/project-1-${mode}.svg" alt="p1">
      </div>
      <div class="pair">
        <img src="cards/project-2-${mode}.svg" alt="p2">
        <img src="cards/project-3-${mode}.svg" alt="p3">
      </div>
      <div class="links">
        ${config.links.map((_, i) => `<img src="cards/link-${i}-${mode}.svg" alt="l${i}">`).join('')}
      </div>
      <img class="full" src="cards/footer-${mode}.svg" alt="footer">
    </section>
  `;
  return `<!doctype html>
<html>
<head>
<meta charset="utf-8">
<title>Profile Cards Preview (${fullCards.length} sections)</title>
<style>
  body { margin: 0; font-family: monospace; background: #0d1117; color: #e6edf3; }
  .wrap { display: flex; flex-direction: column; gap: 36px; padding: 24px; align-items: center; }
  .col { width: 896px; padding: 24px; border-radius: 12px; display: flex; flex-direction: column; gap: 12px; }
  .col.dark { background: #0d1117; color: #f0f6fc; border: 1px solid #30363d; }
  .col.light { background: #ffffff; color: #1f2328; border: 1px solid #d0d7de; }
  .full { width: 100%; display: block; }
  .pair { display: flex; justify-content: space-between; gap: 2%; }
  .pair img { width: 49%; }
  .links { display: flex; justify-content: space-between; gap: 2%; }
  .links img { width: 23%; }
</style>
</head>
<body><div class="wrap">${renderBlock('dark')}${renderBlock('light')}</div></body>
</html>`;
}

async function main() {
  const config = JSON.parse(await fs.readFile(path.join(__dirname, 'config.json'), 'utf8'));

  let data = null;
  let isSample = false;
  try {
    data = JSON.parse(await fs.readFile(path.join(__dirname, 'data/github.json'), 'utf8'));
  } catch {
    data = buildSampleData(config.username);
    isSample = true;
  }

  const avatarGrid = await avatarTo40x40Grid(config);
  const cardsDir = path.join(__dirname, 'cards');
  await fs.mkdir(cardsDir, { recursive: true });

  const written = [];
  for (const theme of [THEMES.light, THEMES.dark]) {
    const entries = [
      ['header', await buildHeaderCard(config, theme, avatarGrid, isSample)],
      ['about', await buildAboutCard(config, theme)],
      ['stack', await buildStackCard(config, theme)],
      ['stats', await buildStatsCard(data, theme, isSample)],
      ['languages', await buildLanguagesCard(data, theme, isSample)],
      ['streak', await buildStreakCard(data, theme, isSample)],
      ['projects-heading', await buildProjectsHeadingCard(config, theme)],
      ['footer', await buildFooterCard(theme)],
      ...await Promise.all(
        config.projects.map(async (p, idx) => [
          `project-${idx}`,
          await buildProjectCard(p, idx, theme),
        ])
      ),
      ...await Promise.all(
        config.links.map(async (l, idx) => [
          `link-${idx}`,
          await buildLinkCard(l, idx, theme),
        ])
      ),
    ];

    for (const [base, svg] of entries) {
      const fileName = `${base}-${theme.name}.svg`;
      validateSvg(fileName, svg);
      await fs.writeFile(path.join(cardsDir, fileName), svg, 'utf8');
      written.push(fileName);
    }
  }

  await fs.writeFile(path.join(ROOT, 'README.md'), buildReadme(config), 'utf8');
  if (process.argv.includes('--preview')) {
    await fs.writeFile(path.join(__dirname, 'preview.html'), buildPreviewHtml(config), 'utf8');
  }
  console.log(`Rendered ${written.length} SVG cards (${isSample ? 'sample data' : 'live GitHub data'}) and updated README.md.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
