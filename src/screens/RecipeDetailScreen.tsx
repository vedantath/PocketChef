import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import type { Recipe } from '../types/recipe';

type Props = {
  route: { params: { recipe: Recipe } };
};

export const RecipeDetailScreen: React.FC<Props> = ({ route }) => {
  const { recipe } = route.params;

  // Make sure we have arrays so .map doesn't blow up
  const ingredients = Array.isArray(recipe.ingredients)
    ? recipe.ingredients
    : [];
  const instructions = Array.isArray(recipe.instructions)
    ? recipe.instructions
    : [];

  return (
    <ScrollView contentContainerStyle={styles.container}>
      {/* Title & meta */}
      <Text style={styles.title}>{recipe.title}</Text>

      <Text style={styles.meta}>
        {recipe.meal_type || 'Meal'} • {recipe.est_time_minutes ?? '?'} min •{' '}
        {recipe.servings ?? '?'} servings
      </Text>

      {typeof recipe.calories === 'number' && (
        <Text style={styles.meta}>{recipe.calories} kcal{'\n'}
        {recipe.macros?.protein}g protein • {recipe.macros?.carbs}g carbs • {recipe.macros?.fat}g fat
        </Text>
      )}

      <View style={{ height: 16 }} />

      {/* INGREDIENTS */}
      <Text style={styles.sectionTitle}>Ingredients</Text>
      {ingredients.length === 0 && (
        <Text style={styles.emptyText}>No ingredients found.</Text>
      )}
      {ingredients.map((ing, idx) => (
        <Text key={idx}>• {ing}</Text>
      ))}

      {/* INSTRUCTIONS */}
      <Text style={styles.sectionTitle}>Instructions</Text>
      {instructions.length === 0 && (
        <Text style={styles.emptyText}>No instructions found.</Text>
      )}
      {instructions.map((step, idx) => (
        <Text key={idx} style={{ marginBottom: 4 }}>
          {idx + 1}. {step}
        </Text>
      ))}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    padding: 24,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  meta: {
    color: '#666',
  },
  sectionTitle: {
    marginTop: 16,
    marginBottom: 8,
    fontSize: 18,
    fontWeight: 'bold',
  },
  emptyText: {
    color: '#888',
    fontStyle: 'italic',
    marginBottom: 4,
  },
});
