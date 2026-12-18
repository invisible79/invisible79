// GraphicsSettings + control/audio settings, saved per device.
const KEY = 'ironatlas3d-settings';

export const PRESETS = {
  low: { label: 'Low', pixel: 0.75, shadows: false, shadowSize: 512, trees: 45, rocks: 15, rain: false, fogFar: 230, particles: 0.5 },
  medium: { label: 'Medium', pixel: 1, shadows: true, shadowSize: 1024, trees: 90, rocks: 25, rain: true, fogFar: 320, particles: 1 },
  ultra: { label: 'Ultra', pixel: 2, shadows: true, shadowSize: 2048, trees: 160, rocks: 40, rain: true, fogFar: 420, particles: 1 },
};

const coarse = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;
const defaults = {
  quality: coarse ? 'medium' : 'ultra',
  resScale: 1,          // multiplies the preset pixel ratio
  fps: 60,              // 30 or 60
  sens: 1,              // look sensitivity on foot
  vehSens: 1,           // look sensitivity in vehicles
  volume: 0.7,
  invertFlight: false,  // stick up = nose down (flight-sim style)
};

export const settings = { ...defaults };
try { Object.assign(settings, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { /* storage blocked */ }
if (!PRESETS[settings.quality]) settings.quality = defaults.quality;

export function saveSettings() { try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch (e) {} }
export const preset = () => PRESETS[settings.quality];

// Renderer-side settings (called on start and whenever they change)
export function applyRenderer(renderer) {
  const p = preset();
  const ratio = Math.min(devicePixelRatio || 1, p.pixel) * settings.resScale;
  renderer.setPixelRatio(Math.max(0.5, ratio));
  renderer.shadowMap.enabled = p.shadows;
  renderer.setSize(innerWidth, innerHeight, false);
}
