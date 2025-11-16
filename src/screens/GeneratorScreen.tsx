import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import {
  Button,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { ActivityIndicator, Chip, Snackbar } from 'react-native-paper';
import NutritionCard from '../components/NutritionCard';
import { supabase } from '../lib/supabase';
import type { AppStackParamList } from '../navigation/AppStack';
import type { Recipe } from '../types/recipe';

type Props = NativeStackScreenProps<AppStackParamList, 'Generator'>;

const MEAL_TYPES = ['breakfast', 'lunch', 'dinner', 'snack'] as const;
const COMPLEXITIES = ['easy', 'medium', 'hard'] as const;

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export const GeneratorScreen: React.FC<Props> = ({ navigation }) => {
  const [ingredientsText, setIngredientsText] = useState('');
  const [mealType, setMealType] = useState<(typeof MEAL_TYPES)[number]>('dinner');
  const [complexity, setComplexity] = useState<(typeof COMPLEXITIES)[number]>('easy');
  const [servings, setServings] = useState('2');

  const [generatedRecipe, setGeneratedRecipe] = useState<Recipe | null>(null);
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);

  const [snackMsg, setSnackMsg] = useState('');
  const [snackVisible, setSnackVisible] = useState(false);

  const showSnack = (msg: string) => {
    setSnackMsg(msg);
    setSnackVisible(true);
  };

  const validateInputs = () => {
    const list = ingredientsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const s = Number(servings);
    if (list.length < 1) return 'Please enter at least one ingredient.';
    if (!Number.isFinite(s) || s < 1 || s > 12) return 'Servings should be a number between 1 and 12.';
    return null;
  };

  const handleGenerate = async () => {
    const err = validateInputs();
    if (err) {
      showSnack(err);
      return;
    }
    try {
      setGeneratedRecipe(null);
      setGenerating(true);

      // call your Edge Function (AI) – replace with your mock if desired
      const ingredientsString = ingredientsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .join(', ');

      const { data, error } = await supabase.functions.invoke('generate-recipe', {
        body: {
          ingredients: ingredientsString,
          mealType,
          complexity,
          servings: Number(servings) || 2,
        },
      });

      if (error) {
        showSnack(`Failed to generate: ${error.message}`);
        return;
      }

      const recipe = {
        ...data,
        ingredients: Array.isArray(data?.ingredients) ? data.ingredients : [],
        instructions: Array.isArray(data?.instructions) ? data.instructions : [],
      } as Recipe;

      setGeneratedRecipe(recipe);
      showSnack('Recipe ready!');

    } catch (e: any) {
      showSnack(e?.message ?? 'Unknown error generating');
    } finally {
      setGenerating(false);
    }
  };

  const handleSave = async () => {
    if (!generatedRecipe) 
      return;
    
    // Check if recipe is already saved
    if (generatedRecipe.id) {
      showSnack('Recipe is already saved!');
      return;
    }
    
    try {
      setSaving(true);

      const { data: userData, error: userErr } = await supabase.auth.getUser();
      if (userErr || !userData.user) {
        showSnack('Not logged in.');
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
          calories: (generatedRecipe as any).calories ?? null,
          macros: (generatedRecipe as any).macros ?? null,
        })
        .select()
        .single();

      if (error) {
        showSnack(`Save failed: ${error.message}`);
        return;
      }

      setGeneratedRecipe(data as Recipe);
      showSnack('Saved to My Recipes');
      // Optionally jump to saved list:
      // navigation.navigate('SavedRecipes');

    } 
    catch (e: any) {
      showSnack(e?.message ?? 'Unknown error saving');
    } 
    finally {
      setSaving(false);
    }
  };

  const canGenerate = !generating && !saving;
  const canSave = !!generatedRecipe && !generatedRecipe.id && !saving && !generating;

  const chipsRow = (options: readonly string[], value: string, onPick: (v: any) => void) => (
    <View style={styles.chipsRow}>
      {options.map((opt) => (
        <Chip
          key={opt}
          selected={value === opt}
          onPress={() => onPick(opt)}
          style={styles.chip}
        >
          {cap(opt)}
        </Chip>
      ))}
    </View>
  );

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

      <Text style={styles.label}>Meal type</Text>
      {chipsRow(MEAL_TYPES as unknown as string[], mealType, setMealType)}

      <Text style={styles.label}>Complexity</Text>
      {chipsRow(COMPLEXITIES as unknown as string[], complexity, setComplexity)}

      <TextInput
        style={styles.input}
        placeholder="Servings (1–12)"
        keyboardType="numeric"
        value={servings}
        onChangeText={setServings}
      />

      <View style={{ marginBottom: 12 }}>
        <Button title={generating ? 'Generating…' : 'Generate Recipe'} onPress={handleGenerate} disabled={!canGenerate} />
      </View>

      {generating && (
        <View style={styles.center}>
          <ActivityIndicator />
          <Text style={{ marginTop: 8, color: '#666' }}>Working on your recipe…</Text>
        </View>
      )}

      <View style={{ marginBottom: 8 }}>
        <Button
          title={saving ? 'Saving…' : 'Save Recipe'}
          onPress={handleSave}
          disabled={!canSave}
        />
      </View>

      {!generatedRecipe && !generating && (
        <Text style={{ color: '#666', marginTop: 8 }}>
          Tip: add a few ingredients, pick meal type & complexity, then tap Generate.
        </Text>
      )}

      {generatedRecipe && (
        <View style={styles.recipeCard}>
          <Text style={styles.recipeTitle}>{generatedRecipe.title}</Text>
          <Text style={styles.meta}>
            {generatedRecipe.servings ?? '?'} servings • {generatedRecipe.est_time_minutes ?? '?'} min
            {(generatedRecipe as any)?.calories ? `\n${(generatedRecipe as any).calories} cal\n` : ''}
            {(generatedRecipe as any)?.macros ? `${(generatedRecipe as any).macros.protein}g protein • ${(generatedRecipe as any).macros.carbs}g carbs • ${(generatedRecipe as any).macros.fat}g fat` : ''}
          </Text>

          <NutritionCard
            calories={(generatedRecipe as any)?.calories}
            macros={(generatedRecipe as any)?.macros}
          />

          <Text style={styles.sectionTitle}>Ingredients</Text>
          {generatedRecipe.ingredients.map((ing, idx) => (
            <Text key={idx}>• {ing}</Text>
          ))}

          <Text style={styles.sectionTitle}>Instructions</Text>
          {generatedRecipe.instructions.map((step, idx) => (
            <Text key={idx} style={{ marginBottom: 4 }}>
              {idx + 1}. {step}
            </Text>
          ))}
        </View>
      )}

      <Snackbar
        visible={snackVisible}
        onDismiss={() => setSnackVisible(false)}
        duration={2000}
      >
        {snackMsg}
      </Snackbar>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { padding: 24 },
  title: { fontSize: 24, fontWeight: 'bold', marginBottom: 16 },
  label: { marginBottom: 6, fontWeight: 'bold' },
  input: {
    borderWidth: 1, borderColor: '#ccc', padding: 12, borderRadius: 8, marginBottom: 12,
  },
  chipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  chip: { marginRight: 8, marginBottom: 8 },
  center: { alignItems: 'center', justifyContent: 'center', paddingVertical: 12 },
  recipeCard: {
    marginTop: 16, padding: 16, borderRadius: 12, borderWidth: 1, borderColor: '#ddd', backgroundColor: '#fff',
  },
  recipeTitle: { fontSize: 20, fontWeight: 'bold', marginBottom: 4 },
  meta: { marginBottom: 12, color: '#666' },
  sectionTitle: { marginTop: 12, fontWeight: 'bold' },
});
