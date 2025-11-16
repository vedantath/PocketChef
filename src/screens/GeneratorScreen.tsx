import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import {
  ActivityIndicator,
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
  const [generating, setGenerating] = useState(false);

  const handleGenerate = async () => {
    if (!ingredientsText.trim()) {
      Alert.alert('Missing info', 'Please enter at least one ingredient.');
      return;
    }

    try {
      setGenerating(true);
      setGeneratedRecipe(null); // reset

      // Build clean string for the server (comma separated)
      const ingredientsString = ingredientsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .join(', ');

      const { data, error } = await supabase.functions.invoke('generate-recipe', {
        body : {
          ingredients: ingredientsString,
          mealType,
          complexity,
          servings: Number(servings) || 2,
        }, 
      });

      if (error) {
        console.error(error);
        Alert.alert('Generate failed', error.message);
        return;
      }

      // Defensive: coerce arrays
      const recipe = {
        ...data,
        ingredients: Array.isArray(data?.ingredients) ? data.ingredients : [],
        instructions: Array.isArray(data?.instructions) ? data.instructions : [],
      };

      setGeneratedRecipe(recipe);
    }
    catch (err: any) {
      console.error(err);
      Alert.alert('Error', err.message || 'Unknown error');
    } finally {
      setGenerating(false);
    }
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

      <Button title="Generate Recipe" onPress={handleGenerate} disabled={generating} />

      {generating && (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#007AFF" />
          <Text style={styles.loadingText}>Generating your recipe...</Text>
        </View>
      )}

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
            {generatedRecipe.est_time_minutes} min {'\n'}
            {generatedRecipe.calories} kcal {'\n'}
            {generatedRecipe.macros?.protein}g protein • {generatedRecipe.macros?.carbs}g carbs • {generatedRecipe.macros?.fat}g fat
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
  loadingContainer: {
    marginTop: 24,
    alignItems: 'center',
    padding: 20,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
    color: '#666',
  },
});
