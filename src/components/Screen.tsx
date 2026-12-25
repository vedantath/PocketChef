import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useTheme } from 'react-native-paper';

export const MAX_WIDTH = 720;

/** Page background with a centred, readable column on wide screens. */
export function Screen({ children, scroll = true }: { children: React.ReactNode; scroll?: boolean }) {
  const { colors } = useTheme();
  const background = { backgroundColor: colors.background };

  if (!scroll) {
    return (
      <View style={[styles.fill, background]}>
        <View style={[styles.fill, styles.column]}>{children}</View>
      </View>
    );
  }

  return (
    <ScrollView
      style={background}
      contentContainerStyle={styles.scroll}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets>
      <View style={[styles.column, styles.padded]}>{children}</View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  scroll: { flexGrow: 1 },
  column: { width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center' },
  padded: { flexGrow: 1, padding: 20, paddingBottom: 40 },
});
