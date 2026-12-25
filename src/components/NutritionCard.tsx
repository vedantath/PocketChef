import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Card, Text, useTheme } from 'react-native-paper';
import type { Recipe } from '../types/recipe';

type Props = { calories?: Recipe['calories']; macros?: Recipe['macros'] };

function NutritionCard({ calories, macros }: Props) {
  const { colors } = useTheme();
  const rows = [
    { label: 'Calories', value: calories, unit: 'cal' },
    { label: 'Protein', value: macros?.protein, unit: 'g' },
    { label: 'Carbs', value: macros?.carbs, unit: 'g' },
    { label: 'Fat', value: macros?.fat, unit: 'g' },
  ];
  if (rows.every((row) => typeof row.value !== 'number')) return null;

  return (
    <Card mode="contained" style={styles.card}>
      <Card.Content style={styles.content}>
        <Text variant="titleSmall">Nutrition per serving</Text>
        <View style={styles.row}>
          {rows.map((row) => (
            <View key={row.label} style={styles.cell}>
              <Text variant="titleMedium">
                {typeof row.value === 'number' ? `${row.value} ${row.unit}` : '—'}
              </Text>
              <Text variant="labelMedium" style={{ color: colors.onSurfaceVariant }}>
                {row.label}
              </Text>
            </View>
          ))}
        </View>
      </Card.Content>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 12 },
  content: { gap: 12 },
  row: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { flexGrow: 1, flexBasis: '25%', alignItems: 'center' },
});

export default NutritionCard;
