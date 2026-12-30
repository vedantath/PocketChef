import { router, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { Button, Checkbox, Chip, HelperText, Text, TextInput, useTheme } from 'react-native-paper';

import {
  diffRecipe,
  type Nutrition,
  parseNutrition,
  parseText,
  type RecipeText,
  toLines,
} from '../../supabase/functions/edit-recipe/input';
import { DIETARY_TAGS } from '../../supabase/functions/generate-recipe/recipe';
import { findAllTagConflicts, findNewAllergens } from '../../supabase/functions/_shared/safety';
import { capitalize } from '../components/recipeSummary';
import { Screen } from '../components/Screen';
import { StateView } from '../components/StateView';
import { useUserId } from '../lib/auth';
import { errorMessage } from '../lib/errors';
import { pickPhoto } from '../lib/photo';
import { estimateNutrition, getRecipe, photoUrl, setRecipePhoto, updateRecipe } from '../lib/recipes';
import { useToast } from '../lib/toast';
import type { Recipe } from '../types/recipe';

const FIELDS = [
  { key: 'calories', label: 'Calories' },
  { key: 'protein', label: 'Protein (g)' },
  { key: 'carbs', label: 'Carbs (g)' },
  { key: 'fat', label: 'Fat (g)' },
] as const;

type Numbers = Record<(typeof FIELDS)[number]['key'], string>;

const numbers = (n: Nutrition | null): Numbers => ({
  calories: String(n?.calories ?? ''),
  protein: String(n?.macros?.protein ?? ''),
  carbs: String(n?.macros?.carbs ?? ''),
  fat: String(n?.macros?.fat ?? ''),
});

const textList = (value: unknown) =>
  Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];

/** What the owner is asked to check before an edit that touches ingredients or tags is saved. */
type Review = {
  text: RecipeText;
  ingredientsChanged: boolean;
  estimateError: string;
};

export default function EditRecipeScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const userId = useUserId();
  const toast = useToast();
  const { colors } = useTheme();
  // undefined: loading. null: not found or not this user's.
  const [recipe, setRecipe] = useState<Recipe | null>();
  const [error, setError] = useState('');
  const [title, setTitle] = useState('');
  const [ingredients, setIngredients] = useState('');
  const [instructions, setInstructions] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [review, setReview] = useState<Review | null>(null);
  const [nutrition, setNutrition] = useState<Numbers>(numbers(null));
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState<'save' | 'photo' | null>(null);

  const load = useCallback(
    () =>
      getRecipe(id)
        .then((found) => {
          const own = found?.user_id === userId ? found : null;
          setRecipe(own);
          setError('');
          if (!own) return;
          setTitle(own.title);
          setIngredients(textList(own.ingredients).join('\n'));
          setInstructions(textList(own.instructions).join('\n'));
          setTags(textList(own.dietary_tags));
        })
        .catch((e) => setError(errorMessage(e))),
    [id, userId]
  );

  useEffect(() => {
    load();
  }, [load]);

  const leave = () =>
    router.canGoBack() ? router.back() : router.replace({ pathname: '/recipe/[id]', params: { id } });

  if (error) return <StateView message={error} actionLabel="Try again" onAction={load} />;
  if (recipe === undefined) return <StateView loading />;
  if (recipe === null) {
    return <StateView message="This recipe isn't available." actionLabel="Go back" onAction={leave} />;
  }

  const run = async (kind: 'save' | 'photo', action: () => Promise<void>) => {
    setBusy(kind);
    try {
      await action();
    } catch (e) {
      toast(errorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  const changePhoto = (remove: boolean) =>
    run('photo', async () => {
      const image = remove ? null : await pickPhoto();
      if (!remove && !image) return;
      const { image_url, revision } = await setRecipePhoto(id, image);
      // Adopt the new revision only if nothing else changed meanwhile, so a save cannot
      // overwrite an edit made on another device.
      setRecipe((current) =>
        current && {
          ...current,
          image_url,
          revision: revision === current.revision! + 1 ? revision : current.revision,
        }
      );
      toast(remove ? 'Photo removed' : 'Photo saved');
    });

  const save = async (text: RecipeText, values: Nutrition, tagsConfirmed: boolean) => {
    await updateRecipe(id, { ...text, ...values, revision: recipe.revision!, tagsConfirmed });
    toast('Changes saved');
    leave();
  };

  const submit = () => {
    const parsed = parseText({
      title,
      ingredients: toLines(ingredients),
      instructions: toLines(instructions),
      dietary_tags: tags,
    });
    if (!parsed.ok) return toast(parsed.error);
    const text = parsed.value;
    const diff = diffRecipe(recipe, text);
    if (!diff.any) return leave();

    run('save', async () => {
      if (!diff.ingredients && !diff.tags) return save(text, parseNutrition(recipe), false);

      let estimate: Nutrition | null = null;
      let estimateError = '';
      if (diff.ingredients) {
        try {
          estimate = await estimateNutrition(id, text.ingredients);
        } catch (e) {
          estimateError = errorMessage(e);
        }
      }
      setNutrition(numbers(estimate));
      setConfirmed(false);
      setReview({ text, ingredientsChanged: diff.ingredients, estimateError });
    });
  };

  const confirmSave = ({ text, ingredientsChanged }: Review) => {
    const values = Object.values(nutrition).map((v) => v.trim());
    if (ingredientsChanged && values.some((v) => v && !/^\d{1,5}$/.test(v))) {
      return toast('Nutrition must be whole numbers, or left blank.');
    }
    const [calories, protein, carbs, fat] = values.map((v) => (v ? Number(v) : null));
    const edited = { calories, macros: { protein, carbs, fat } };
    run('save', () =>
      save(text, parseNutrition(ingredientsChanged ? edited : recipe), true)
    );
  };

  if (review) {
    const conflicts = findAllTagConflicts(review.text.ingredients, review.text.dietary_tags);
    const added = review.ingredientsChanged
      ? findNewAllergens(textList(recipe.ingredients), review.text.ingredients)
      : [];
    const before = numbers(parseNutrition(recipe));

    return (
      <Screen>
        <View style={styles.form}>
          <Text variant="titleLarge" accessibilityRole="header">
            Review changes
          </Text>

          {conflicts.length ? (
            <Text variant="bodyLarge" style={{ color: colors.error }}>
              Check your tags: the ingredients look like they go against {conflicts.join(', ')}.
              {recipe.is_public ? ' A shared recipe can’t be saved like this.' : ''}
            </Text>
          ) : null}
          {added.length ? (
            <Text variant="bodyLarge" style={{ color: colors.error }}>
              Newly added allergens: {added.join(', ')}.
            </Text>
          ) : null}
          <Text variant="bodySmall">
            These checks match keywords only and can miss allergens. Read the ingredients yourself.
          </Text>

          {review.ingredientsChanged ? (
            <>
              <Text variant="titleMedium" accessibilityRole="header">
                Nutrition per serving
              </Text>
              <Text variant="bodyMedium">
                {review.estimateError
                  ? `${review.estimateError} Enter the figures yourself or leave them blank.`
                  : 'New AI estimate. Check the figures and correct them if needed.'}
              </Text>
              {FIELDS.map(({ key, label }) => (
                <View key={key}>
                  <TextInput
                    mode="outlined"
                    label={label}
                    accessibilityLabel={label}
                    keyboardType="number-pad"
                    maxLength={5}
                    value={nutrition[key]}
                    onChangeText={(value) => setNutrition((current) => ({ ...current, [key]: value }))}
                  />
                  <HelperText type="info">Was {before[key] || 'blank'}</HelperText>
                </View>
              ))}
            </>
          ) : null}

          <Text variant="bodyMedium">
            {review.text.dietary_tags.length
              ? `Dietary tags: ${review.text.dietary_tags.join(', ')}`
              : 'Dietary tags: none'}
          </Text>
          <Checkbox.Item
            mode="android"
            position="leading"
            labelStyle={styles.checkLabel}
            label={
              review.text.dietary_tags.length
                ? "I've checked the ingredients and these tags are correct"
                : "I've checked the ingredients. This recipe makes no dietary claims"
            }
            status={confirmed ? 'checked' : 'unchecked'}
            onPress={() => setConfirmed((value) => !value)}
          />
          <Button
            mode="contained"
            onPress={() => confirmSave(review)}
            loading={busy === 'save'}
            disabled={!confirmed || !!busy}>
            Save changes
          </Button>
          <Button onPress={() => setReview(null)} disabled={!!busy}>
            Back to editing
          </Button>
        </View>
      </Screen>
    );
  }

  const photo = photoUrl(recipe);

  return (
    <Screen>
      <View style={styles.form}>
        {recipe.is_public ? (
          <Text variant="bodyMedium">This recipe is public. Changes are checked before they&apos;re saved.</Text>
        ) : null}
        {photo ? <Image source={{ uri: photo }} style={styles.photo} accessibilityLabel="Recipe photo" /> : null}
        <View style={styles.row}>
          <Button
            mode="contained-tonal"
            icon="image-outline"
            onPress={() => changePhoto(false)}
            loading={busy === 'photo'}
            disabled={!!busy}>
            {photo ? 'Replace photo' : 'Add photo'}
          </Button>
          {photo ? (
            <Button onPress={() => changePhoto(true)} disabled={!!busy}>
              Remove photo
            </Button>
          ) : null}
        </View>
        <Text variant="bodySmall">
          Photos save straight away. Anyone with a photo&apos;s link can open it, even for a private recipe.
        </Text>

        <TextInput mode="outlined" label="Title" accessibilityLabel="Title" value={title} onChangeText={setTitle} />
        <TextInput
          mode="outlined"
          label="Ingredients, one per line"
          accessibilityLabel="Ingredients"
          multiline
          value={ingredients}
          onChangeText={setIngredients}
        />
        <TextInput
          mode="outlined"
          label="Steps, one per line"
          accessibilityLabel="Steps"
          multiline
          value={instructions}
          onChangeText={setInstructions}
        />
        <Text variant="titleSmall">Dietary tags</Text>
        <View style={styles.row}>
          {DIETARY_TAGS.map((tag) => (
            <Chip
              key={tag}
              mode="outlined"
              selected={tags.includes(tag)}
              showSelectedCheck
              onPress={() =>
                setTags((current) =>
                  current.includes(tag) ? current.filter((t) => t !== tag) : [...current, tag]
                )
              }>
              {capitalize(tag)}
            </Chip>
          ))}
        </View>
        <Button mode="contained" onPress={submit} loading={busy === 'save'} disabled={!!busy}>
          Save changes
        </Button>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  form: { gap: 12 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  photo: { width: '100%', aspectRatio: 4 / 3, borderRadius: 12 },
  checkLabel: { textAlign: 'left' },
});
