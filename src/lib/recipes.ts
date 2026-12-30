import type { GenerateInput } from '../../supabase/functions/generate-recipe/recipe';
import type { Recipe } from '../types/recipe';
import { functionErrorMessage } from './errors';
import { supabase } from './supabase';

export async function generateRecipe(input: GenerateInput): Promise<Recipe> {
  const { data, error } = await supabase.functions.invoke('generate-recipe', { body: input });
  if (error) throw new Error(await functionErrorMessage(error));
  return data as Recipe;
}

export async function listMyRecipes(userId: string): Promise<Recipe[]> {
  const { data, error } = await supabase
    .from('recipes')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data as Recipe[];
}

export async function listPublicRecipes(search: string, from: number, to: number): Promise<Recipe[]> {
  let query = supabase
    .from('recipes')
    // profiles is private; the recipe_authors view exposes only the display name.
    .select('*, author:recipe_authors(display_name)')
    .eq('is_public', true)
    // Owners can still read their hidden recipes, but the feed never shows them.
    .is('hidden_at', null)
    .order('created_at', { ascending: false })
    .range(from, to);

  const term = search.trim();
  // Escape LIKE wildcards so they are searched for literally.
  if (term) query = query.ilike('title', `%${term.replace(/[\\%_]/g, '\\$&')}%`);

  const { data, error } = await query;
  if (error) throw error;
  return data as Recipe[];
}

export async function getRecipe(id: string): Promise<Recipe | null> {
  const { data, error } = await supabase.from('recipes').select('*').eq('id', id).maybeSingle();
  // 22P02: the id in the URL is not a UUID, so there is no such recipe.
  if (error?.code === '22P02') return null;
  if (error) throw error;
  return data as Recipe | null;
}

/** The columns a client is allowed to choose when saving. */
const content = (recipe: Recipe) => ({
  title: recipe.title,
  ingredients: recipe.ingredients,
  instructions: recipe.instructions,
  meal_type: recipe.meal_type ?? null,
  complexity: recipe.complexity ?? null,
  dietary_tags: recipe.dietary_tags ?? [],
  servings: recipe.servings ?? null,
  est_time_minutes: recipe.est_time_minutes ?? null,
  calories: recipe.calories ?? null,
  macros: recipe.macros ?? null,
});

export async function saveRecipe(userId: string, recipe: Recipe): Promise<void> {
  const { error } = await supabase.from('recipes').insert({ user_id: userId, ...content(recipe) });
  if (error) throw error;
}

/** Saves a private copy of someone else's public recipe. */
export async function saveCopy(userId: string, source: Recipe): Promise<'saved' | 'already-saved'> {
  const { error } = await supabase
    .from('recipes')
    .insert({ user_id: userId, source_recipe_id: source.id, ...content(source) });
  if (error?.code === '23505') return 'already-saved';
  if (error) throw error;
  return 'saved';
}

export async function setRecipePublic(id: string, isPublic: boolean): Promise<void> {
  // Sharing is checked on the server first. Making a recipe private is not.
  if (isPublic) {
    const { error } = await supabase.functions.invoke('publish-recipe', { body: { id } });
    if (error) throw new Error(await functionErrorMessage(error));
    return;
  }
  // select() + single() turns "no row was changed" into an error.
  const { error } = await supabase
    .from('recipes')
    .update({ is_public: false })
    .eq('id', id)
    .select('id')
    .single();
  if (error) throw error;
}

export async function deleteRecipe(id: string): Promise<void> {
  const { error } = await supabase.from('recipes').delete().eq('id', id).select('id').single();
  if (error) throw error;
}

export type ReportReason = 'unsafe' | 'offensive' | 'spam' | 'other';

export async function reportRecipe(
  userId: string,
  recipeId: string,
  reason: ReportReason
): Promise<'reported' | 'already-reported'> {
  const { error } = await supabase.from('recipe_reports').insert({ reporter_id: userId, recipe_id: recipeId, reason });
  if (error?.code === '23505') return 'already-reported';
  if (error) throw error;
  return 'reported';
}

export async function blockAuthor(userId: string, authorId: string): Promise<void> {
  const { error } = await supabase.from('user_blocks').insert({ blocker_id: userId, blocked_id: authorId });
  if (error && error.code !== '23505') throw error;
}

export async function unblockAll(userId: string): Promise<void> {
  const { error } = await supabase.from('user_blocks').delete().eq('blocker_id', userId);
  if (error) throw error;
}

export async function hasBlocks(): Promise<boolean> {
  // Row level security limits this to the caller's own blocks.
  const { data, error } = await supabase.from('user_blocks').select('blocked_id').limit(1);
  if (error) throw error;
  return data.length > 0;
}
