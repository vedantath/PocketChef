import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { ActivityIndicator, Snackbar, Switch } from 'react-native-paper';
import NutritionCard from '../components/NutritionCard';
import { supabase } from '../lib/supabase';
import type { Recipe } from '../types/recipe';

type Props = {
  route: { params: { recipe: Recipe } };
};

export const RecipeDetailScreen: React.FC<Props> = ({ route }) => {
  // Keep a local, updatable copy so UI reflects changes after we PATCH the row
  const [recipe, setRecipe] = useState<Recipe>(route.params.recipe);
  const [loading, setLoading] = useState(false);
  const [snack, setSnack] = useState<{ visible: boolean; msg: string }>({
    visible: false,
    msg: '',
  });
  const [updatingShare, setUpdatingShare] = useState(false);

  const showSnack = (msg: string) => setSnack({ visible: true, msg });

  const ingredients = useMemo(
    () => (Array.isArray(recipe.ingredients) ? recipe.ingredients : []),
    [recipe.ingredients]
  );
  const instructions = useMemo(
    () => (Array.isArray(recipe.instructions) ? recipe.instructions : []),
    [recipe.instructions]
  );

  const handleRegenerateNutrition = async () => {
    if (!recipe?.id) {
      showSnack('Missing recipe id.');
      return;
    }
    if (!ingredients.length) {
      showSnack('No ingredients to analyze.');
      return;
    }
    try {
      setLoading(true);

      // Build inputs for your function using the saved recipe
      const ingredientsString = ingredients.join(', ');
      const { data, error } = await supabase.functions.invoke('generate-recipe', {
        body: {
          ingredients: ingredientsString,
          mealType: recipe.meal_type ?? 'dinner',
          complexity: recipe.complexity ?? 'easy',
          servings: recipe.servings ?? 2,
        },
      });

      if (error) {
        showSnack(`Generation failed: ${error.message}`);
        return;
      }

      // We only care about calories/macros (and optionally est_time_minutes)
      const patch = {
        calories: typeof data?.calories === 'number' ? data.calories : null,
        macros: data?.macros ?? null,
        est_time_minutes:
          typeof data?.est_time_minutes === 'number'
            ? data.est_time_minutes
            : recipe.est_time_minutes ?? null,
      };

      const { error: upErr } = await supabase
        .from('recipes')
        .update(patch)
        .eq('id', recipe.id);

      if (upErr) {
        showSnack(`Update failed: ${upErr.message}`);
        return;
      }

      // Update local UI
      setRecipe((prev) => ({ ...prev, ...patch }));
      showSnack('Nutrition updated');

    } catch (e: any) {
      showSnack(e?.message ?? 'Unknown error');
    } finally {
      setLoading(false);
    }
  };

  const togglePublic = async (value: boolean) => {
    if (!recipe?.id) return;
    try {
      setUpdatingShare(true);
      const { error } = await supabase
        .from('recipes')
        .update({ is_public: value })
        .eq('id', recipe.id);

      if (error) {
        showSnack(`Share update failed: ${error.message}`);
        return;
      }

      setRecipe((prev) => ({ ...prev, is_public: value }));
      showSnack(value ? 'Recipe is now public' : 'Recipe set to private');
    } catch (e: any) {
      showSnack(e?.message ?? 'Unknown error');
    } finally {
      setUpdatingShare(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>{recipe.title}</Text>
      <Text style={styles.meta}>
        {recipe.meal_type || 'Meal'} • {recipe.est_time_minutes ?? '?'} min •{' '}
        {recipe.servings ?? '?'} servings
      </Text>
      {typeof recipe.calories === 'number' && (
        <Text style={styles.meta}>{recipe.calories} cal</Text>
      )}

      {/* Share Toggle */}
      <View style={styles.shareRow}>
        <Text>Public</Text>
        <Switch
          value={!!recipe.is_public}
          onValueChange={togglePublic}
          disabled={updatingShare}
        />
      </View>

      {/* Nutrition */}
      <NutritionCard calories={recipe.calories} macros={(recipe as any).macros} />

      {/* DEBUGGING: Regenerate button */}
      {/* <View style={{ marginTop: 12 }}>
        <Button
          mode="contained"
          onPress={handleRegenerateNutrition}
          disabled={loading}
        >
          {loading ? 'Regenerating…' : 'Regenerate nutrition'}
        </Button>
      </View> */}

      {/* Ingredients */}
      <Text style={styles.sectionTitle}>Ingredients</Text>
      {ingredients.length === 0 && (
        <Text style={styles.emptyText}>No ingredients found.</Text>
      )}
      {ingredients.map((ing, idx) => (
        <Text key={idx}>• {ing}</Text>
      ))}

      {/* Instructions */}
      <Text style={styles.sectionTitle}>Instructions</Text>
      {instructions.length === 0 && (
        <Text style={styles.emptyText}>No instructions found.</Text>
      )}
      {instructions.map((step, idx) => (
        <Text key={idx} style={{ marginBottom: 4 }}>
          {idx + 1}. {step}
        </Text>
      ))}

      <View style={{ height: 16 }} />

      <Snackbar
        visible={snack.visible}
        onDismiss={() => setSnack({ visible: false, msg: '' })}
        duration={2000}
      >
        {snack.msg}
      </Snackbar>

      {loading && (
        <View style={styles.overlay}>
          <ActivityIndicator />
        </View>
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { padding: 24, paddingBottom: 40, backgroundColor: '#F2F2F2' },
  title: { fontSize: 24, fontWeight: 'bold', marginBottom: 4 },
  meta: { color: '#666' },
  shareRow: {
    marginTop: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionTitle: { marginTop: 16, marginBottom: 8, fontSize: 18, fontWeight: 'bold' },
  emptyText: { color: '#888', fontStyle: 'italic' },
  overlay: {
    position: 'absolute',
    left: 0, right: 0, bottom: 0, alignItems: 'center', padding: 8,
  },
});
