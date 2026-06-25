/**
 * EVEN design tokens — single source of truth for colors.
 * Plain CommonJS so tailwind.config.js can require() it; app code imports it
 * through the colors.d.ts typings.
 *
 * Convention: LEFT side is ALWAYS blue, RIGHT side is ALWAYS lime, everywhere.
 */
const colors = {
  bg: '#0a0c10',
  panel: '#12161d',
  panel2: '#171c25',
  line: '#222936',
  text: '#e8edf4',
  muted: '#8b97a8',
  accent: '#c6ff3a', // EMG-signal lime; primary CTA, R side, "good"
  accent2: '#36e0d0', // cyan; symmetry, secondary
  left: '#36a2ff', // L side = blue
  right: '#c6ff3a', // R side = lime
  warn: '#ff8a5c',
};

module.exports = { colors };
