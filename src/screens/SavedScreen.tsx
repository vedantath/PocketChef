import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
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

  const load = useCallback(async () => {
    if (!userId) return;
    try {
      setRecipes(await listMyRecipes(userId));
      setError('');
    } catch (e) {
      setError(errorMessage(e));
    }
  }, [userId]);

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

  const remove = async (id: string) => {
    try {
      await deleteRecipe(id);
      setRecipes((current) => current?.filter((r) => r.id !== id) ?? null);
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
          <StateView
            message="No saved recipes yet."
            actionLabel="Generate one"
            onAction={() => router.navigate('/')}
          />
        }
        renderItem={({ item }) => (
          <Swipeable
            renderRightActions={() => (
              <Pressable
                accessibilityRole="button"
                onPress={() => remove(item.id!)}
                style={[styles.delete, { backgroundColor: colors.error }]}>
                <Text variant="labelLarge" style={{ color: colors.onError }}>Delete</Text>
              </Pressable>
            )}>
            <RecipeCard
              recipe={item}
              onPress={() => router.push({ pathname: '/recipe/[id]', params: { id: item.id! } })}
            />
          </Swipeable>
        )}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { flexGrow: 1, padding: 16 },
  separator: { height: 8 },
  delete: { width: 88, marginLeft: 8, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
});
