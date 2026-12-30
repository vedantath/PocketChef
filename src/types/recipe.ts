export interface Recipe {
  id?: string;
  user_id?: string;
  title: string;
  ingredients: string[];
  instructions: string[];
  meal_type?: string | null;
  complexity?: string | null;
  dietary_tags?: string[] | null;
  servings?: number | null;
  est_time_minutes?: number | null;
  calories?: number | null;
  macros?: {
    protein?: number | null;
    carbs?: number | null;
    fat?: number | null;
  } | null;
  created_at?: string;

  is_public?: boolean | null;
  hidden_at?: string | null;
  /** A path in the recipe-images bucket; see photoUrl. */
  image_url?: string | null;
  revision?: number;
  source_recipe_id?: string | null;
  /** Only the feed loads this. Null when the author has no display name. */
  author?: { display_name: string } | null;
}
