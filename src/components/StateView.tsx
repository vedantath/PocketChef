import React from 'react';
import { StyleSheet, View } from 'react-native';
import { ActivityIndicator, Button, Text, useTheme } from 'react-native-paper';

type Props = {
  loading?: boolean;
  message?: string;
  actionLabel?: string;
  onAction?: () => void;
};

/** Loading, empty and error states. */
export function StateView({ loading, message, actionLabel, onAction }: Props) {
  const { colors } = useTheme();

  return (
    <View style={styles.container}>
      {loading && <ActivityIndicator accessibilityLabel="Loading" />}
      {!!message && (
        <Text variant="bodyLarge" style={[styles.message, { color: colors.onSurfaceVariant }]}>
          {message}
        </Text>
      )}
      {!!actionLabel && (
        <Button mode="contained-tonal" onPress={onAction}>
          {actionLabel}
        </Button>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 16 },
  message: { textAlign: 'center' },
});
