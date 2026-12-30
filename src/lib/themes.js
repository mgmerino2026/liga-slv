export const THEME_STORAGE_KEY = 'liga_slv_theme';

export const APP_THEMES = [
  {
    id: 'dark',
    labelEn: 'Dark',
    labelEs: 'Oscuro',
    subtitleEn: 'FC 27 Pitch Carbon',
    subtitleEs: 'Carbono FC 27',
    isLight: false,
    canvasClass: 'fc-pitch-canvas text-slate-100',
    surfaceClass:
      'bg-slate-900 border-slate-800 text-slate-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.03)]',
    sidebarClass: 'bg-slate-950 border-slate-800',
    mutedClass: 'text-slate-400',
    swatchBg: 'bg-[#0B0D11]',
    swatchAccent: 'bg-[#39F278]',
  },
  {
    id: 'selecta',
    labelEn: 'Selecta',
    labelEs: 'Selecta',
    subtitleEn: 'Graphite, White & Azul',
    subtitleEs: 'Grafito, Blanco y Azul',
    isLight: false,
    canvasClass: 'bg-[#0a0c10] text-slate-100',
    surfaceClass: 'bg-slate-900 border-slate-800 text-slate-100',
    sidebarClass: 'bg-slate-950 border-slate-800',
    mutedClass: 'text-slate-400',
    swatchBg: 'bg-[#111318]',
    swatchAccent: 'bg-[#38bdf8]',
  },
  {
    id: 'studio',
    labelEn: 'Studio',
    labelEs: 'Estudio',
    subtitleEn: 'Alabaster & Pitch Emerald',
    subtitleEs: 'Alabastro y Verde Cancha',
    isLight: true,
    canvasClass: 'bg-[#f4f4ef] text-slate-900',
    surfaceClass: 'bg-white border-slate-200 text-slate-900 shadow-xs',
    sidebarClass: 'bg-[#fafaf7] border-slate-200',
    mutedClass: 'text-slate-500',
    swatchBg: 'bg-[#f4f4ef]',
    swatchAccent: 'bg-[#0f7655]',
  },
];

export const VALID_THEME_IDS = new Set(APP_THEMES.map((t) => t.id));

export function normalizeThemeId(raw) {
  const val = String(raw || '').trim().toLowerCase();
  if (VALID_THEME_IDS.has(val)) return val;
  if (val === 'light') return 'studio';
  if (val === 'obsidian' || val === 'stadium') return 'dark';
  return 'dark';
}

export function getThemeConfig(themeId) {
  const normalized = normalizeThemeId(themeId);
  return APP_THEMES.find((t) => t.id === normalized) || APP_THEMES[0];
}

export function readSavedTheme() {
  if (typeof window === 'undefined') return 'dark';
  try {
    return normalizeThemeId(window.localStorage.getItem(THEME_STORAGE_KEY));
  } catch {
    return 'dark';
  }
}

export function persistTheme(themeId) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, normalizeThemeId(themeId));
  } catch {
    // Ignore storage quota / private mode failures
  }
}
