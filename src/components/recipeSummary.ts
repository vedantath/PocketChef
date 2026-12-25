import type { Recipe } from '../types/recipe';

export const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function recipeSummary(recipe: Recipe) {
  return [
    capitalize(recipe.meal_type || 'meal'),
    recipe.est_time_minutes != null && `${recipe.est_time_minutes} min`,
    recipe.servings != null && `${recipe.servings} ${recipe.servings === 1 ? 'serving' : 'servings'}`,
  ]
    .filter(Boolean)
    .join(' • ');
}
