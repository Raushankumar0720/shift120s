// src/theme/ThemeContext.tsx
// Calm, low-urgency 2-theme system:
// Default Light: Warm Sand + Muted Sage Green
// Optional Dark: Soft Slate + Dusty Lavender

import React, { createContext, useContext, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

const THEME_STORAGE_KEY = '@shift_theme_mode_v1';

export interface ShiftTheme {
  mode: 'light' | 'dark';
  statusBar: 'dark' | 'light';
  bg: string;
  surface: string;
  surfaceSoft: string;
  border: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  accent: string;
  accentSoft: string;
  accentBorder: string;
  accentText: string; // text on accent button
  secondaryAccent: string;
  secondarySoft: string;
  secondaryBorder: string;
  overlay: string;
}

export const LIGHT_THEME: ShiftTheme = {
  mode: 'light',
  statusBar: 'dark',
  bg: '#F6F4EF',           // Warm Sand / Oatmeal
  surface: '#FFFFFF',      // Clean soft card
  surfaceSoft: '#EDEAE2',  // Muted Warm Beige
  border: '#DFDBD2',
  textPrimary: '#232B27',  // Soft Charcoal
  textSecondary: '#5A6660',
  textMuted: '#78847E',
  accent: '#6B8F7B',       // Muted Sage Green
  accentSoft: 'rgba(107, 143, 123, 0.12)',
  accentBorder: 'rgba(107, 143, 123, 0.38)',
  accentText: '#FFFFFF',
  secondaryAccent: '#7C7496',
  secondarySoft: 'rgba(124, 116, 150, 0.10)',
  secondaryBorder: 'rgba(124, 116, 150, 0.28)',
  overlay: 'rgba(35, 43, 39, 0.45)',
};

export const DARK_THEME: ShiftTheme = {
  mode: 'dark',
  statusBar: 'light',
  bg: '#121417',           // Soft Midnight Slate
  surface: '#1A1D22',      // Calm Elevated Slate
  surfaceSoft: '#22262D',
  border: '#2D323B',
  textPrimary: '#ECEAE6',  // Warm Off-White
  textSecondary: '#A8A6B3',
  textMuted: '#858391',
  accent: '#9B8FB8',       // Dusty Lavender
  accentSoft: 'rgba(155, 143, 184, 0.14)',
  accentBorder: 'rgba(155, 143, 184, 0.38)',
  accentText: '#121417',
  secondaryAccent: '#7E9E8C',
  secondarySoft: 'rgba(126, 158, 140, 0.12)',
  secondaryBorder: 'rgba(126, 158, 140, 0.30)',
  overlay: 'rgba(10, 12, 16, 0.72)',
};

interface ThemeContextValue {
  theme: ShiftTheme;
  isDark: boolean;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: LIGHT_THEME,
  isDark: false,
  toggleTheme: () => {},
});

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(THEME_STORAGE_KEY)
      .then((val) => {
        if (val === 'dark') setIsDark(true);
      })
      .catch(() => {});
  }, []);

  const toggleTheme = () => {
    setIsDark((prev) => {
      const next = !prev;
      AsyncStorage.setItem(THEME_STORAGE_KEY, next ? 'dark' : 'light').catch(() => {});
      return next;
    });
  };

  const theme = isDark ? DARK_THEME : LIGHT_THEME;

  return (
    <ThemeContext.Provider value={{ theme, isDark, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
};

export function useTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}
