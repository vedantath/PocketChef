import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Chip, Text, TextInput } from 'react-native-paper';

import {
  COMPLEXITIES,
  DIETARY_TAGS,
  MAX_INGREDIENTS_LENGTH,
  MEAL_TYPES,
  parseInput,
} from '../../supabase/functions/generate-recipe/recipe';
import { RecipeView } from '../components/RecipeView';
import { capitalize } from '../components/recipeSummary';
import { Screen } from '../components/Screen';
import { StateView } from '../components/StateView';
import { useUserId } from '../lib/auth';
import { errorMessage } from '../lib/errors';
import { generateRecipe, saveRecipe } from '../lib/recipes';
import { useToast } from '../lib/toast';
import type { Recipe } from '../types/recipe';

export default function GeneratorScreen() {
  const userId = useUserId();
  const toast = useToast();
  const [ingredients, setIngredients] = useState('');
  const [mealType, setMealType] = useState<string>('dinner');
  const [complexity, setComplexity] = useState<string>('easy');
  const [servings, setServings] = useState('2');
  const [dietaryTags, setDietaryTags] = useState<string[]>([]);
  const [recipe, setRecipe] = useState<Recipe | null>(null);
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const generate = async () => {
    const input = parseInput({ ingredients, mealType, complexity, servings: Number(servings), dietaryTags });
    if (!input.ok) return toast(input.error);

    setGenerating(true);
    try {
      setRecipe(await generateRecipe(input.value));
      setSaved(false);
    } catch (error) {
      toast(errorMessage(error));
    } finally {
      setGenerating(false);
    }
  };

  const save = async () => {
    if (!recipe || !userId) return;
    setSaving(true);
    try {
      await saveRecipe(userId, recipe);
      setSaved(true);
      toast('Saved to your recipes');
    } catch (error) {
      toast(errorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  const chips = (options: readonly string[], value: string, onPick: (next: string) => void) => (
    <View style={styles.chips}>
      {options.map((option) => (
        <Chip key={option} mode="outlined" selected={value === option} showSelectedCheck onPress={() => onPick(option)}>
          {capitalize(option)}
        </Chip>
      ))}
    </View>
  );

  const toggleTag = (tag: string) =>
    setDietaryTags((current) => (current.includes(tag) ? current.filter((t) => t !== tag) : [...current, tag]));

  return (
    <Screen>
      <View style={styles.form}>
        <TextInput
          mode="outlined"
          label="Ingredients you have"
          placeholder="chicken, rice, broccoli"
          multiline
          maxLength={MAX_INGREDIENTS_LENGTH}
          value={ingredients}
          onChangeText={setIngredients}
        />
        <Text variant="titleSmall">Meal type</Text>
        {chips(MEAL_TYPES, mealType, setMealType)}
        <Text variant="titleSmall">Complexity</Text>
        {chips(COMPLEXITIES, complexity, setComplexity)}
        <Text variant="titleSmall">Dietary needs</Text>
        <View style={styles.chips}>
          {DIETARY_TAGS.map((tag) => (
            <Chip
              key={tag}
              mode="outlined"
              selected={dietaryTags.includes(tag)}
              showSelectedCheck
              onPress={() => toggleTag(tag)}>
              {capitalize(tag)}
            </Chip>
          ))}
        </View>
        <TextInput
          mode="outlined"
          label="Servings (1–12)"
          keyboardType="number-pad"
          maxLength={2}
          value={servings}
          onChangeText={setServings}
        />
        <Button mode="contained" icon="chef-hat" onPress={generate} loading={generating} disabled={generating || saving}>
          {generating ? 'Cooking up your recipe…' : recipe ? 'Regenerate' : 'Generate recipe'}
        </Button>
      </View>

      {recipe && !generating ? (
        <RecipeView
          recipe={recipe}
          actions={
            <Button
              mode="contained-tonal"
              icon={saved ? 'check' : 'bookmark-outline'}
              onPress={save}
              loading={saving}
              disabled={saving || saved}>
              {saved ? 'Saved' : 'Save recipe'}
            </Button>
          }
        />
      ) : (
        !generating && <StateView message="Add a few ingredients and we'll suggest something tasty." />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  form: { gap: 12, marginBottom: 24 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
