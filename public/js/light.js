// What time it is in the tank. Everyone sees the same light, because it follows the
// reef's own clock (Eastern, like the daily reset), not each phone's. Colours are in places.js.
const eastern = new Intl.DateTimeFormat('en-US', { hour: 'numeric', hourCycle: 'h23', timeZone: 'America/New_York' });
export const hourAt = (t) => Number(eastern.format(t)) % 24;
export const lightAt = (h) => (h >= 6 && h < 8 ? 'dawn' : h >= 8 && h < 17 ? 'day' : h >= 17 && h < 20 ? 'dusk' : 'night');
