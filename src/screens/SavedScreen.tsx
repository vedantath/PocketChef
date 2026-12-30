import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useRef, useState } from 'react';
import { FlatList, Platform, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import Swipeable from 'react-native-gesture-handler/ReanimatedSwipeable';
import { Text, useTheme } from 'react-native-paper';

import { RecipeCard } from '../components/RecipeCard';
import { Screen } from '../components/Screen';
import { StateView } from '../components/StateView';
import { useUserId } from '../lib/auth';
import { errorMessage } from '../lib/errors';
import { deleteRecipe, listMyRecipes } from '../lib/recipes';
import { useToast } from '../lib/toast';
import type { Recipe } from '../types/recipe';

export default function SavedScreen() {
  const userId = useUserId();
  const toast = useToast();
  const { colors } = useTheme();
  const [recipes, setRecipes] = useState<Recipe[] | null>(null);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  // A reload that started before a newer one, or before a delete, is ignored.
  const latest = useRef(0);
  const hasRows = useRef(false);

  const load = useCallback(async () => {
    if (!userId) return;
    const request = ++latest.current;
    try {
      const rows = await listMyRecipes(userId);
      if (request !== latest.current) return;
      hasRows.current = rows.length > 0;
      setRecipes(rows);
      setError('');
    } catch (e) {
      if (request !== latest.current) return;
      setError(errorMessage(e));
      if (hasRows.current) toast(errorMessage(e));
    }
  }, [userId, toast]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const refresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const remove = async (recipe: Recipe) => {
    try {
      await deleteRecipe(recipe);
      latest.current++;
      setRecipes((current) => current?.filter((r) => r.id !== recipe.id) ?? null);
      toast('Recipe deleted');
    } catch (e) {
      toast(errorMessage(e));
    }
  };

  if (!recipes) {
    return (
      <Screen scroll={false}>
        {error ? <StateView message={error} actionLabel="Try again" onAction={load} /> : <StateView loading />}
      </Screen>
    );
  }

  return (
    <Screen scroll={false}>
      <FlatList
        data={recipes}
        keyExtractor={(item) => item.id!}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        ListEmptyComponent={
          error ? (
            <StateView message={error} actionLabel="Try again" onAction={load} />
          ) : (
            <StateView
              message="No saved recipes yet."
              actionLabel="Generate one"
              onAction={() => router.navigate('/')}
            />
          )
        }
        renderItem={({ item }) => {
          const card = (
            <RecipeCard
              recipe={item}
              onPress={() => router.push({ pathname: '/recipe/[id]', params: { id: item.id! } })}
            />
          );
          // On web the hidden swipe button stays keyboard-focusable; delete from the recipe page instead.
          if (Platform.OS === 'web') return card;
          return (
            <Swipeable
              renderRightActions={() => (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => remove(item)}
                  style={[styles.delete, { backgroundColor: colors.error }]}>
                  <Text variant="labelLarge" style={{ color: colors.onError }}>Delete</Text>
                </Pressable>
              )}>
              {card}
            </Swipeable>
          );
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { flexGrow: 1, padding: 16 },
  separator: { height: 8 },
  delete: { width: 88, marginLeft: 8, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
});
