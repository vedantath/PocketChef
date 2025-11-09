import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import type { AppStackParamList } from '../navigation/AppStack';

type Props = NativeStackScreenProps<AppStackParamList, 'RecipeDetail'>;

export const RecipeDetailScreen: React.FC<Props> = ({ route }) => {
  const { recipe } = route.params;

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>{recipe.title}</Text>
      <Text style={styles.meta}>
        {recipe.meal_type || 'Meal'} • {recipe.est_time_minutes ?? '?'} min •{' '}
        {recipe.servings ?? '?'} servings
      </Text>

      {recipe.calories && (
        <Text style={styles.meta}>{recipe.calories} kcal</Text>
      )}

      <View style={{ height: 16 }} />

      <Text style={styles.sectionTitle}>Ingredients</Text>
      {recipe.ingredients.map((ing, idx) => (
        <Text key={idx}>• {ing}</Text>
      ))}

      <Text style={styles.sectionTitle}>Instructions</Text>
      {recipe.instructions.map((step, idx) => (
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
});
