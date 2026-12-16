import * as si from 'simple-icons';

// Simple line/geometric fallback paths (viewBox 0 0 24 24) when simple-icons omits a brand.
const CUSTOM_ICONS = {
  llamaindex: {
    type: 'stroke',
    paths: [
      'M7 20v-8l2-5 1.5 2.5 2.5-.5L14.5 6 16 11v9',
      'M9 13h5',
      'M10.5 11v.5M13.5 11v.5',
    ],
  },
  linkedin: {
    type: 'fill',
    path: 'M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zm-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93zM6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37z',
  },
};

export function renderIcon(slug, x, y, size, color) {
  const key = `si${slug[0].toUpperCase()}${slug.slice(1)}`;
  const icon = si[key];
  const scale = size / 24;

  if (icon?.path) {
    return `<g transform="translate(${x}, ${y}) scale(${scale.toFixed(4)})"><path d="${icon.path}" fill="${color}"/></g>`;
  }

  const custom = CUSTOM_ICONS[slug];
  if (custom?.type === 'fill') {
    return `<g transform="translate(${x}, ${y}) scale(${scale.toFixed(4)})"><path d="${custom.path}" fill="${color}"/></g>`;
  }
  if (custom?.type === 'stroke') {
    const strokes = custom.paths
      .map(
        (d) =>
          `<path d="${d}" fill="none" stroke="${color}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>`
      )
      .join('');
    return `<g transform="translate(${x}, ${y}) scale(${scale.toFixed(4)})">${strokes}</g>`;
  }

  return `<g transform="translate(${x}, ${y}) scale(${scale.toFixed(4)})"><rect x="4" y="4" width="16" height="16" rx="3" fill="none" stroke="${color}" stroke-width="2"/></g>`;
}
