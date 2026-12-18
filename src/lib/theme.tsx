import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { useColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

export type ThemeMode = 'system' | 'dark' | 'light';

const ORANGE = '#FF6A13';

const dark = {
  dark: true,
  bg: '#0E0E10',
  surface: '#1A1A1D',
  surfaceAlt: '#242428',
  border: '#33333A',
  text: '#FFFFFF',
  textDim: '#A1A1AA',
  accent: ORANGE,
  accentPressed: '#E25A08',
  onAccent: '#111111',
  success: '#34C759',
  warning: '#FFB020',
  danger: '#FF453A',
  info: '#5AC8FA',
};

const light: typeof dark = {
  dark: false,
  bg: '#F2F2F4',
  surface: '#FFFFFF',
  surfaceAlt: '#E9E9EC',
  border: '#D4D4D8',
  text: '#111113',
  textDim: '#5B5B63',
  accent: '#F25C05',
  accentPressed: '#D14F04',
  onAccent: '#FFFFFF',
  success: '#1E9E45',
  warning: '#B97500',
  danger: '#D92D20',
  info: '#0A84FF',
};

export type Theme = typeof dark & { space: (n: number) => number; radius: number; touch: number };

const Ctx = createContext<{ theme: Theme; mode: ThemeMode; setMode: (m: ThemeMode) => void } | null>(null);
const KEY = 'theme-mode';

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const system = useColorScheme();
  const [mode, setModeState] = useState<ThemeMode>('system');

  useEffect(() => {
    AsyncStorage.getItem(KEY).then((v) => {
      if (v === 'dark' || v === 'light' || v === 'system') setModeState(v);
    }).catch(() => {});
  }, []);

  const setMode = (m: ThemeMode) => {
    setModeState(m);
    AsyncStorage.setItem(KEY, m).catch(() => {});
  };

  const theme = useMemo<Theme>(() => {
    const isDark = mode === 'system' ? system !== 'light' : mode === 'dark';
    return { ...(isDark ? dark : light), space: (n: number) => n * 4, radius: 14, touch: 60 };
  }, [mode, system]);

  return <Ctx.Provider value={{ theme, mode, setMode }}>{children}</Ctx.Provider>;
}

export function useTheme() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useTheme outside ThemeProvider');
  return v;
}
