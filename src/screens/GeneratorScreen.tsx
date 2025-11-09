import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import {
    Alert,
    Button,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    View,
} from 'react-native';
import { supabase } from '../lib/supabase';
import type { AppStackParamList } from '../navigation/AppStack';
import type { Recipe } from '../types/recipe';

type Props = NativeStackScreenProps<AppStackParamList, 'Generator'>;

export const GeneratorScreen: React.FC<Props> = ({ navigation }) => {
  const [ingredientsText, setIngredientsText] = useState('');
  const [mealType, setMealType] = useState('dinner');
  const [complexity, setComplexity] = useState('easy');
  const [servings, setServings] = useState('2');
  const [generatedRecipe, setGeneratedRecipe] = useState<Recipe | null>(null);
  const [saving, setSaving] = useState(false);

  const handleGenerate = () => {
    if (!ingredientsText.trim()) {
      Alert.alert('Missing info', 'Please enter at least one ingredient.');
      return;
    }

    const ingredients = ingredientsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const recipe: Recipe = {
      title: `Mock ${mealType} with ${ingredients[0] || 'ingredients'}`,
      meal_type: mealType,
      complexity,
      servings: Number(servings) || 2,
      est_time_minutes: 25,
      calories: 600,
      macros: { protein: 30, carbs: 60, fat: 20 },
      ingredients,
      instructions: [
        'Prepare all ingredients (wash, chop, measure).',
        'Heat a pan over medium heat.',
        'Cook ingredients until done, stirring occasionally.',
        'Season to taste and serve warm.',
      ],
    };

    setGeneratedRecipe(recipe);
  };

  const handleSave = async () => {
    if (!generatedRecipe) return;

    try {
      setSaving(true);

      const { data: userData, error: userError } = await supabase.auth.getUser();
      if (userError || !userData.user) {
        Alert.alert('Error', 'Could not get current user.');
        return;
      }

      const { user } = userData;

      const { data, error } = await supabase
        .from('recipes')
        .insert({
          user_id: user.id,
          title: generatedRecipe.title,
          ingredients: generatedRecipe.ingredients,
          instructions: generatedRecipe.instructions,
          meal_type: generatedRecipe.meal_type,
          complexity: generatedRecipe.complexity,
          servings: generatedRecipe.servings,
          est_time_minutes: generatedRecipe.est_time_minutes,
          calories: generatedRecipe.calories,
          macros: generatedRecipe.macros,
        })
        .select()
        .single();

      if (error) {
        console.error(error);
        Alert.alert('Error saving recipe', error.message);
        return;
      }

      // update local recipe with DB id, etc.
      setGeneratedRecipe(data as Recipe);

      Alert.alert('Saved', 'Recipe saved to your account.', [
        {
          text: 'View saved recipes',
          onPress: () => navigation.navigate('SavedRecipes'),
        },
        { text: 'OK' },
      ]);
    } catch (err: any) {
      console.error(err);
      Alert.alert('Error', err.message || 'Unknown error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>Smart Recipe Generator</Text>

      <TextInput
        style={styles.input}
        placeholder="Ingredients (comma separated: chicken, rice, broccoli)"
        value={ingredientsText}
        onChangeText={setIngredientsText}
        multiline
      />

      <TextInput
        style={styles.input}
        placeholder="Meal type (breakfast, lunch, dinner, snack)"
        value={mealType}
        onChangeText={setMealType}
      />

      <TextInput
        style={styles.input}
        placeholder="Complexity (easy, medium, hard)"
        value={complexity}
        onChangeText={setComplexity}
      />

      <TextInput
        style={styles.input}
        placeholder="Servings"
        keyboardType="numeric"
        value={servings}
        onChangeText={setServings}
      />

      <Button title="Generate Recipe (mock)" onPress={handleGenerate} />

      <View style={{ height: 16 }} />

      <Button
        title="View Saved Recipes"
        onPress={() => navigation.navigate('SavedRecipes')}
      />

      {generatedRecipe && (
        <View style={styles.recipeCard}>
          <Text style={styles.recipeTitle}>{generatedRecipe.title}</Text>
          <Text style={styles.meta}>
            {generatedRecipe.servings} servings •{' '}
            {generatedRecipe.est_time_minutes} min •{' '}
            {generatedRecipe.calories} kcal
          </Text>

          <Text style={styles.sectionTitle}>Ingredients</Text>
          {generatedRecipe.ingredients.map((ing, idx) => (
            <Text key={idx}>• {ing}</Text>
          ))}

          <Text style={styles.sectionTitle}>Instructions</Text>
          {generatedRecipe.instructions.map((step, idx) => (
            <Text key={idx}>
              {idx + 1}. {step}
            </Text>
          ))}

          <View style={{ marginTop: 12 }}>
            <Button
              title={saving ? 'Saving...' : 'Save Recipe'}
              onPress={handleSave}
              disabled={saving}
            />
          </View>
        </View>
      )}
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
    marginBottom: 16,
  },
  input: {
    borderWidth: 1,
    borderColor: '#ccc',
    padding: 12,
    borderRadius: 8,
    marginBottom: 12,
  },
  recipeCard: {
    marginTop: 24,
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#ddd',
    backgroundColor: '#fff',
  },
  recipeTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  meta: {
    marginBottom: 12,
    color: '#666',
  },
  sectionTitle: {
    marginTop: 12,
    fontWeight: 'bold',
  },
});
