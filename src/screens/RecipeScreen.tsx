import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Dialog, Portal, Switch, Text, useTheme } from 'react-native-paper';

import { ModerationActions } from '../components/ModerationActions';
import { RecipeView } from '../components/RecipeView';
import { Screen } from '../components/Screen';
import { StateView } from '../components/StateView';
import { useUserId } from '../lib/auth';
import { errorMessage } from '../lib/errors';
import { deleteRecipe, getRecipe, saveCopy, setRecipePublic } from '../lib/recipes';
import { useToast } from '../lib/toast';
import type { Recipe } from '../types/recipe';

export default function RecipeScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const userId = useUserId();
  const toast = useToast();
  const { colors } = useTheme();
  // undefined: loading. null: not found or not visible to this user.
  const [recipe, setRecipe] = useState<Recipe | null>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const load = useCallback(
    () =>
      getRecipe(id)
        .then((found) => {
          setRecipe(found);
          setError('');
        })
        .catch((e) => setError(errorMessage(e))),
    [id]
  );

  // Reload on return, so an edit shows.
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const leave = () => (router.canGoBack() ? router.back() : router.replace('/saved'));

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    try {
      await action();
    } catch (e) {
      toast(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  // A failed reload keeps what is already on screen.
  if (error && !recipe) return <StateView message={error} actionLabel="Try again" onAction={load} />;
  if (recipe === undefined) return <StateView loading />;
  if (recipe === null) {
    return <StateView message="This recipe isn't available." actionLabel="Go back" onAction={leave} />;
  }

  const isOwner = recipe.user_id === userId;

  const togglePublic = (value: boolean) =>
    run(async () => {
      await setRecipePublic(recipe.id!, value);
      setRecipe({ ...recipe, is_public: value });
      toast(value ? 'Recipe is now public' : 'Recipe is now private');
    });

  const remove = () => {
    setConfirming(false);
    run(async () => {
      await deleteRecipe(recipe);
      toast('Recipe deleted');
      leave();
    });
  };

  const copy = () =>
    run(async () => {
      const result = await saveCopy(userId!, recipe);
      setSaved(true);
      toast(result === 'saved' ? 'Saved to your recipes' : 'Recipe is already saved!');
    });

  const actions = isOwner ? (
    <View style={styles.owner}>
      {recipe.hidden_at ? (
        <Text variant="bodyMedium" style={{ color: colors.error }}>
          Hidden by moderation. Nobody else can see this recipe.
        </Text>
      ) : null}
      <View style={styles.ownerRow}>
        <View style={styles.share}>
          <Switch
            accessibilityLabel="Public"
            value={!!recipe.is_public}
            onValueChange={togglePublic}
            disabled={busy}
          />
          <Text variant="bodyLarge">Public</Text>
        </View>
        <View style={styles.share}>
          <Button
            icon="pencil-outline"
            onPress={() => router.push({ pathname: '/recipe/edit/[id]', params: { id: recipe.id! } })}
            disabled={busy}>
            Edit
          </Button>
          <Button icon="delete-outline" textColor={colors.error} onPress={() => setConfirming(true)} disabled={busy}>
            Delete
          </Button>
        </View>
      </View>
    </View>
  ) : (
    <View style={styles.owner}>
      <Button
        mode="contained-tonal"
        icon={saved ? 'check' : 'bookmark-outline'}
        onPress={copy}
        loading={busy}
        disabled={busy || saved}>
        {saved ? 'Saved' : 'Save to my recipes'}
      </Button>
      <ModerationActions userId={userId!} recipeId={recipe.id!} authorId={recipe.user_id!} onBlocked={leave} />
    </View>
  );

  return (
    <Screen>
      <RecipeView recipe={recipe} actions={actions} />
      <Portal>
        <Dialog visible={confirming} onDismiss={() => setConfirming(false)} style={styles.dialog}>
          <Dialog.Title>Delete this recipe?</Dialog.Title>
          <Dialog.Content>
            <Text variant="bodyMedium">This can&apos;t be undone.</Text>
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setConfirming(false)}>Cancel</Button>
            <Button textColor={colors.error} onPress={remove}>Yes, delete</Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  owner: { gap: 8 },
  ownerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  share: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dialog: { width: '90%', maxWidth: 420, alignSelf: 'center' },
});
