import { DarkTheme, DefaultTheme } from 'expo-router';
import { MD3DarkTheme, MD3LightTheme, type MD3Theme } from 'react-native-paper';

const light: MD3Theme = {
  ...MD3LightTheme,
  colors: {
    ...MD3LightTheme.colors,
    primary: '#2E6B3F',
    onPrimary: '#FFFFFF',
    primaryContainer: '#B4F1BD',
    onPrimaryContainer: '#00210B',
    secondaryContainer: '#FFDCC2',
    onSecondaryContainer: '#2E1500',
    background: '#FAFAF7',
    surface: '#FFFFFF',
    surfaceVariant: '#EEF1EA',
    onSurfaceVariant: '#424940',
    outline: '#72796F',
    outlineVariant: '#D5DAD0',
    // Raised surfaces (dialogs, search bar) default to a purple tint.
    elevation: {
      level0: 'transparent',
      level1: '#F4F6F0',
      level2: '#EFF2EB',
      level3: '#EAEEE5',
      level4: '#E8ECE3',
      level5: '#E4E9DF',
    },
  },
};

const dark: MD3Theme = {
  ...MD3DarkTheme,
  colors: {
    ...MD3DarkTheme.colors,
    primary: '#98D4A2',
    onPrimary: '#003919',
    primaryContainer: '#145229',
    onPrimaryContainer: '#B4F1BD',
    secondaryContainer: '#6A3B12',
    onSecondaryContainer: '#FFDCC2',
    background: '#111411',
    surface: '#191D19',
    surfaceVariant: '#262B25',
    onSurfaceVariant: '#C2C9BD',
    outline: '#8C9388',
    outlineVariant: '#3A4038',
    elevation: {
      level0: 'transparent',
      level1: '#1D221D',
      level2: '#212721',
      level3: '#262C25',
      level4: '#282E27',
      level5: '#2B322A',
    },
  },
};

/** Matching themes for React Native Paper and the navigation chrome. */
export function getThemes(isDark: boolean) {
  const paper = isDark ? dark : light;
  const base = isDark ? DarkTheme : DefaultTheme;
  return {
    paper,
    navigation: {
      ...base,
      colors: {
        ...base.colors,
        primary: paper.colors.primary,
        background: paper.colors.background,
        card: paper.colors.surface,
        text: paper.colors.onSurface,
        border: paper.colors.outlineVariant,
      },
    },
  };
}
