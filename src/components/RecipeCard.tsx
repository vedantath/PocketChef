import React from 'react';
import { StyleSheet } from 'react-native';
import { Card, Text, useTheme } from 'react-native-paper';
import type { Recipe } from '../types/recipe';
import { recipeSummary } from './recipeSummary';

export function RecipeCard({ recipe, onPress }: { recipe: Recipe; onPress: () => void }) {
  const { colors } = useTheme();

  return (
    <Card mode="outlined" accessibilityRole="button" onPress={onPress} style={[styles.card, { backgroundColor: colors.surface }]}>
      <Card.Content>
        <Text variant="titleMedium">{recipe.title}</Text>
        <Text variant="bodyMedium" style={{ color: colors.onSurfaceVariant }}>
          {recipeSummary(recipe)}
        </Text>
        {recipe.author ? (
          <Text variant="bodySmall" numberOfLines={1} style={{ color: colors.onSurfaceVariant }}>
            Shared by {recipe.author.display_name}
          </Text>
        ) : null}
      </Card.Content>
    </Card>
  );
}

const styles = StyleSheet.create({ card: { borderRadius: 12 } });
