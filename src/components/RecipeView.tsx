import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import type { Recipe } from '../types/recipe';
import NutritionCard from './NutritionCard';
import { recipeSummary } from './recipeSummary';

// Public rows are written by other people, so do not trust their shape.
const textList = (value: unknown) =>
  Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];

/** The full recipe. `actions` sit under the title. */
export function RecipeView({ recipe, actions }: { recipe: Recipe; actions?: React.ReactNode }) {
  const tags = textList(recipe.dietary_tags);

  return (
    <View style={styles.container}>
      <View>
        <Text variant="headlineSmall" accessibilityRole="header">
          {recipe.title}
        </Text>
        <Text variant="bodyMedium">{recipeSummary(recipe)}</Text>
      </View>
      {actions}
      <Text variant="bodySmall">
        AI-generated. Nutrition is estimated. Check ingredients for allergens and cook food to a safe temperature.
      </Text>
      {tags.length ? (
        <Text variant="bodyMedium">Made for: {tags.join(', ')}. Not an allergy-safe guarantee.</Text>
      ) : null}
      <NutritionCard calories={recipe.calories} macros={recipe.macros} />

      <Text variant="titleMedium" accessibilityRole="header">
        Ingredients
      </Text>
      <View style={styles.list}>
        {textList(recipe.ingredients).map((item, index) => (
          <Text key={index} variant="bodyLarge">
            • {item}
          </Text>
        ))}
      </View>

      <Text variant="titleMedium" accessibilityRole="header">
        Instructions
      </Text>
      <View style={styles.list}>
        {textList(recipe.instructions).map((step, index) => (
          <Text key={index} variant="bodyLarge">
            {index + 1}. {step}
          </Text>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 16 },
  list: { gap: 8 },
});
