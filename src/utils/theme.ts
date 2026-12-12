import { Capacitor, SystemBars, SystemBarsStyle } from '@capacitor/core';

export type AppThemePreference =
  | 'system'
  | 'quartz'
  | 'stone'
  | 'deepslate';

export type ResolvedAppTheme =
  | 'quartz'
  | 'stone'
  | 'deepslate';

export interface AppThemeOption {
  id: AppThemePreference;
  name: string;
  subtitle: string;
  toneLabel: string;
  swatches: {
    canvas: string;
    surface: string;
    inset: string;
    accent: string;
  };
}

export const APP_THEME_OPTIONS: AppThemeOption[] = [
  {
    id: 'system',
    name: 'System',
    subtitle: 'Follows device setting (Quartz Light / Deepslate Dark)',
    toneLabel: 'Auto',
    swatches: {
      canvas: '#ebe4dc',
      surface: '#fcf9f5',
      inset: '#1f2126',
      accent: '#10b981',
    },
  },
  {
    id: 'quartz',
    name: 'Quartz',
    subtitle: 'Bright warm alabaster inspired by Block of Quartz',
    toneLabel: 'Light',
    swatches: {
      canvas: '#ede7df',
      surface: '#fcf9f5',
      inset: '#e6dfd5',
      accent: '#047857',
    },
  },
  {
    id: 'stone',
    name: 'Stone',
    subtitle: 'Classic overcast neutral cave-stone grey palette',
    toneLabel: 'Medium Dark',
    swatches: {
      canvas: '#4b4f55',
      surface: '#5b6067',
      inset: '#3d4147',
      accent: '#34d399',
    },
  },
  {
    id: 'deepslate',
    name: 'Deepslate',
    subtitle: 'Deep charcoal basalt tones from subterranean layers',
    toneLabel: 'Dark',
    swatches: {
      canvas: '#141518',
      surface: '#1f2126',
      inset: '#111215',
      accent: '#34d399',
    },
  },
];

const VALID_THEMES = new Set<AppThemePreference>([
  'system',
  'quartz',
  'stone',
  'deepslate',
]);

export function normalizeThemePreference(value: unknown): AppThemePreference {
  if (typeof value === 'string' && VALID_THEMES.has(value as AppThemePreference)) {
    return value as AppThemePreference;
  }
  return 'system';
}

export function getSystemPrefersDark(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return true;
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

export function resolveAppTheme(
  preference: AppThemePreference,
  systemPrefersDark = getSystemPrefersDark()
): ResolvedAppTheme {
  if (preference === 'system') {
    return systemPrefersDark ? 'deepslate' : 'quartz';
  }
  return preference;
}

export function isLightResolvedTheme(resolved: ResolvedAppTheme): boolean {
  return resolved === 'quartz';
}

const THEME_META_COLORS: Record<ResolvedAppTheme, string> = {
  quartz: '#f5f0ea',
  stone: '#4b4f55',
  deepslate: '#141518',
};

export function applyAppTheme(preference: AppThemePreference): ResolvedAppTheme {
  const resolved = resolveAppTheme(preference);
  const isLight = isLightResolvedTheme(resolved);

  if (typeof document !== 'undefined') {
    const root = document.documentElement;
    root.dataset.theme = resolved;
    root.classList.toggle('dark', !isLight);
    root.style.colorScheme = isLight ? 'light' : 'dark';

    const metaThemeColor = document.querySelector('meta[name="theme-color"]');
    if (metaThemeColor) {
      metaThemeColor.setAttribute('content', THEME_META_COLORS[resolved]);
    }
  }

  try {
    if (Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android') {
      void SystemBars.setStyle({
        style: isLight ? SystemBarsStyle.Light : SystemBarsStyle.Dark,
      }).catch(() => {});
    }
  } catch {
    // Ignore when running outside native Android runtime
  }

  return resolved;
}
