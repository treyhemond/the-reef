// What time it is in the tank. Everyone sees the same light, because it follows the
// reef's own clock (Eastern, like the daily reset), not each phone's. It is always deep
// water: even noon only gets partway down. `glow` is how much the plankton lights up.
export const LIGHT = {
  day: { top: '#15525a', bands: ['#11454e', '#0e3a43', '#0b3039', '#09272f', '#071f27'], shape: '#061a21', deep: '#081a21', sand: ['#33312e', '#3f3b35', '#1f2124'], rock: '#1d2f33', rockLit: '#2c4547', beam: '190,245,225', beamA: 0.12, glow: 0.3 },
  dawn: { top: '#604a50', bands: ['#404552', '#273d4b', '#183440', '#102a35', '#0a212a'], shape: '#0a222c', deep: '#0b2029', sand: ['#433a39', '#524540', '#28272b'], rock: '#24303a', rockLit: '#3b454d', beam: '255,205,165', beamA: 0.15, glow: 0.45 },
  dusk: { top: '#85452f', bands: ['#583744', '#372f43', '#22293d', '#162232', '#0d1a26'], shape: '#0d1a27', deep: '#0c1822', sand: ['#40333a', '#4f3d40', '#251f28'], rock: '#241f30', rockLit: '#40323f', beam: '255,170,110', beamA: 0.16, glow: 0.7 },
  night: { top: '#0f3142', bands: ['#0c2938', '#0a2230', '#081c28', '#071721', '#05121a'], shape: '#040e15', deep: '#050f16', sand: ['#1d2528', '#252e31', '#11171b'], rock: '#0d191f', rockLit: '#182930', beam: '150,210,235', beamA: 0.09, glow: 1 },
  storm: { top: '#3d4a4c', bands: ['#2f3d41', '#253338', '#1d2a30', '#162228', '#101a20'], shape: '#0c151a', deep: '#0b1418', sand: ['#2f3030', '#393937', '#1c1e20'], rock: '#19211f', rockLit: '#2a3432', beam: '215,230,230', beamA: 0.05, glow: 0.8 },
};
const eastern = new Intl.DateTimeFormat('en-US', { hour: 'numeric', hourCycle: 'h23', timeZone: 'America/New_York' });
export const hourAt = (t) => Number(eastern.format(t)) % 24;
export const lightAt = (h) => (h >= 6 && h < 8 ? 'dawn' : h >= 8 && h < 17 ? 'day' : h >= 17 && h < 20 ? 'dusk' : 'night');
