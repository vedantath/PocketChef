// deno-lint-ignore-file no-explicit-any
import OpenAI from "npm:openai";

// CORS headers (harmless even when invoking via supabase-js)
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

type GenerateBody = {
  ingredients: string;     // comma or newline separated
  mealType?: string;       // breakfast|lunch|dinner|snack
  complexity?: string;     // easy|medium|hard
  servings?: number;
};

type RecipeJSON = {
  title: string;
  est_time_minutes: number;
  servings: number;
  calories?: number;
  macros?: { protein?: number; carbs?: number; fat?: number };
  ingredients: string[];
  instructions: string[];
  meal_type?: string;
  complexity?: string;
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    // Supabase verifies JWT by default on deployed functions.
    // If you disabled that, uncomment below to guard manually:
    // const auth = req.headers.get("Authorization");
    // if (!auth) return new Response("Unauthorized", { status: 401, headers: corsHeaders });

    const body = (await req.json()) as GenerateBody;

    // Basic validation
    const ing = (body.ingredients || "").trim();
    if (!ing) {
      return new Response(
        JSON.stringify({ error: "Missing 'ingredients'." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const mealType = (body.mealType || "dinner").toLowerCase();
    const complexity = (body.complexity || "easy").toLowerCase();
    const servings = Number.isFinite(body.servings) ? Number(body.servings) : 2;

    const openai = new OpenAI({ apiKey: Deno.env.get("OPENAI_API_KEY") });

    // System prompt + strict JSON output
    const system = `
You are a culinary assistant. Generate practical, clearly written recipes for home cooks.
Return ONLY strict JSON matching this schema:

{
  "title": string,
  "est_time_minutes": number,
  "servings": number,
  "calories": number,
  "macros": { "protein": number, "carbs": number, "fat": number },
  "ingredients": string[],           // concise, measurable; no headers or numbering
  "instructions": string[],          // numbered-like steps as plain strings
  "meal_type": string,
  "complexity": string
}

Rules:
- Keep ingredients aligned with inputs; substitute sensibly if needed.
- est_time_minutes should be a realistic total time.
- Keep steps actionable and short.
- No extra prose or code fences. Output JSON ONLY.
`;

    const user = JSON.stringify({
      ingredients: ing,
      mealType,
      complexity,
      servings,
    });

    // Ask for JSON back
    const resp = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      response_format: { type: "json_object" },
      temperature: 0.8,
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
    });

    const content = resp.choices?.[0]?.message?.content ?? "{}";

    // Parse & lightly sanitize
    let recipe: RecipeJSON;
    try {
      recipe = JSON.parse(content);
    } catch {
      // Fallback: try to recover a JSON substring
      const match = content.match(/\{[\s\S]*\}$/);
      recipe = match ? JSON.parse(match[0]) : ({} as any);
    }

    // Coerce arrays
    if (!Array.isArray(recipe.ingredients)) recipe.ingredients = [];
    if (!Array.isArray(recipe.instructions)) recipe.instructions = [];

    // Add the requested metadata if missing
    recipe.meal_type ??= mealType;
    recipe.complexity ??= complexity;
    recipe.servings = servings;

    return new Response(JSON.stringify(recipe), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err: any) {
    console.error(err);
    return new Response(
      JSON.stringify({ error: err?.message ?? "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
