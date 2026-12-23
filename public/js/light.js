// What time it is in the tank. Everyone sees the same light, because it follows the
// reef's own clock (Eastern, like the daily reset), not each phone's.
export const LIGHT = {
  day: { top: '#c9cc68', bands: ['#a7ba5c', '#7ba65e', '#52936a', '#377d6f', '#2a656b'], shape: '#265c64', deep: '#3f3a5e', pipe: '#27575b', pipeDark: '#1f474d', sand: ['#6d4a70', '#8b5d7e', '#4a2d57'], rock: '#54365f', rockLit: '#7d5484', beam: '255,240,160', beamA: 0.17, pane: '#e9d98c', glow: 0 },
  dawn: { top: '#f6cd9d', bands: ['#e8ae8d', '#c89590', '#938d99', '#5f8295', '#3c6c83'], shape: '#35617a', deep: '#443c64', pipe: '#345c72', pipeDark: '#28495d', sand: ['#84567a', '#a56f84', '#56355f'], rock: '#5c3b66', rockLit: '#96627f', beam: '255,232,190', beamA: 0.2, pane: '#ffe3b0', glow: 0.25 },
  dusk: { top: '#f2a05e', bands: ['#df7558', '#b9566b', '#89497b', '#5c4584', '#3d427b'], shape: '#363b6e', deep: '#33285a', pipe: '#41427d', pipeDark: '#2d2f60', sand: ['#603d6e', '#7d517f', '#3d2553'], rock: '#472c5c', rockLit: '#74497c', beam: '255,212,140', beamA: 0.16, pane: '#ffd27a', glow: 0.6 },
  night: { top: '#418a8f', bands: ['#327583', '#2a6178', '#264e6d', '#223e62', '#1e3156'], shape: '#1a294b', deep: '#1c1d42', pipe: '#1c2d4f', pipeDark: '#14213d', sand: ['#43325f', '#584274', '#2a1d44'], rock: '#352552', rockLit: '#513b76', beam: '190,240,225', beamA: 0.1, pane: '#f2c14e', glow: 1 },
  storm: { top: '#9aa0a8', bands: ['#7d879a', '#64708c', '#4f5b7c', '#3f486d', '#32385d'], shape: '#2b3052', deep: '#2a2447', pipe: '#333c60', pipeDark: '#252b49', sand: ['#54435f', '#6c5674', '#33244a'], rock: '#3f2f55', rockLit: '#5f4a76', beam: '235,240,255', beamA: 0.07, pane: '#d9d4a0', glow: 0.7 },
};
const eastern = new Intl.DateTimeFormat('en-US', { hour: 'numeric', hourCycle: 'h23', timeZone: 'America/New_York' });
export const hourAt = (t) => Number(eastern.format(t)) % 24;
export const lightAt = (h) => (h >= 6 && h < 8 ? 'dawn' : h >= 8 && h < 17 ? 'day' : h >= 17 && h < 20 ? 'dusk' : 'night');

/** Whoever is on the other side of the porthole. Drawn in a circle of radius 100 around 0,0. */
export function passerby(x, light) {
  const head = (a, b, r) => { x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); };
  const body = (d) => x.fill(new Path2D(d));
  x.lineCap = 'round';
  if (light === 'night') { // the janitor, who has seen it all
    head(-14, -30, 19); body('M-36,-34C-34,-56 6,-56 10,-36L24,-33L23,-28L-36,-30Z'); body('M-44,110C-48,20 -40,-6 -14,-8C12,-6 22,20 18,110Z');
    x.lineWidth = 6; x.beginPath(); x.moveTo(52, -44); x.lineTo(34, 110); x.moveTo(6, 14); x.lineTo(46, 26); x.stroke();
  } else if (light === 'day') { // a school trip, noses on the glass
    head(-52, 14, 18); body('M-84,110C-84,50 -72,34 -52,34C-32,34 -22,50 -22,110Z'); head(2, -6, 20); body('M-34,110C-34,34 -22,16 2,16C26,16 36,34 36,110Z'); head(54, 22, 17); body('M24,110C24,56 36,42 54,42C72,42 84,56 84,110Z'); body('M38,12L54,-18L70,12Z');
  } else if (light === 'dusk') { // a first date, going badly
    head(-42, -10, 19); body('M-76,110C-76,30 -64,12 -42,12C-20,12 -10,30 -10,110Z'); head(52, -4, 18); body('M22,110C22,34 32,18 52,18C74,18 84,34 84,110Z'); body('M33,-8C30,-36 74,-36 72,-6L78,22L66,20L64,-6Z');
  } else if (light === 'storm') { // indoors, with an umbrella
    head(0, 6, 18); body('M-32,110C-32,44 -22,28 0,28C22,28 32,44 32,110Z'); body('M-72,-26C-60,-76 60,-76 72,-26C56,-38 40,-38 28,-26C14,-38 -14,-38 -28,-26C-40,-38 -56,-38 -72,-26Z'); x.lineWidth = 5; x.beginPath(); x.moveTo(0, -60); x.lineTo(26, 60); x.stroke();
  } else { // nobody, just their coffee
    body('M-24,110L-24,62L24,62L24,110Z'); x.lineWidth = 6; x.beginPath(); x.arc(28, 82, 11, -1.4, 1.4); x.stroke(); x.lineWidth = 4; x.beginPath(); x.moveTo(-8, 50); x.bezierCurveTo(-18, 36, 2, 28, -8, 12); x.moveTo(10, 50); x.bezierCurveTo(0, 36, 20, 28, 10, 12); x.stroke();
  }
}
