import { createClient } from "npm:@supabase/supabase-js@2.121.0";
import OpenAI from "npm:openai@7.82.1";
import { clientIp, corsHeaders, json, userId } from "../_shared/http.ts";
import { PHOTO_BUCKET } from "../_shared/photo.ts";
import { type CurrentRecipe, estimateNutrition, type Outcome, saveEdit, setPhoto } from "./edit.ts";
import { parseEdit, parseIngredients } from "./input.ts";

const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json(405, { error: "Method not allowed." });

  try {
    const admin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
      { auth: { persistSession: false, autoRefreshToken: false } },
    );

    const user = await userId(req, admin);
    if (!user) return json(401, { error: "Please log in to edit recipes." });

    const body = await req.json().catch(() => null);
    const id = typeof body?.id === "string" && UUID.test(body.id) ? body.id : null;
    if (!id || !["save", "photo", "estimate"].includes(body.action)) {
      return json(400, { error: "Invalid request body." });
    }

    // The service role skips row level security, so filter by owner here.
    const { data: recipe, error: loadError } = await admin
      .from("recipes")
      .select("title, ingredients, instructions, dietary_tags, servings, is_public, image_url, revision")
      .eq("id", id)
      .eq("user_id", user)
      .maybeSingle();
    if (loadError) throw loadError;
    if (!recipe) return json(404, { error: "This recipe isn't available." });
    const current = recipe as CurrentRecipe;

    const ai = new OpenAI({
      apiKey: Deno.env.get("OPENAI_API_KEY"),
      timeout: 30_000,
      maxRetries: 1,
    });
    const deps = {
      ai,
      publishCredit: async () => {
        const { data, error } = await admin.rpc("consume_publish_credit", { p_user_id: user });
        if (error) throw error;
        return !!data;
      },
      // Writes only if what was checked is still what is stored.
      write: async (changes: Record<string, unknown>) => {
        const { data, error } = await admin
          .from("recipes")
          .update(changes)
          .eq("id", id)
          .eq("user_id", user)
          .eq("revision", current.revision)
          .eq("is_public", current.is_public)
          .select("revision")
          .maybeSingle();
        if (error) throw error;
        return (data?.revision ?? null) as number | null;
      },
    };

    let outcome: Outcome;
    if (body.action === "save") {
      const edit = parseEdit(body);
      if (!edit.ok) return json(400, { error: edit.error });
      outcome = await saveEdit(current, edit.value, deps);
    } else if (body.action === "photo") {
      outcome = await setPhoto(current, user, body.image, {
        ...deps,
        upload: async (bytes) => {
          const path = `${user}/${crypto.randomUUID()}.jpg`;
          const { error } = await admin.storage
            .from(PHOTO_BUCKET)
            .upload(path, bytes, { contentType: "image/jpeg", cacheControl: "31536000" });
          if (error) throw error;
          return path;
        },
        remove: async (path) => {
          const { error } = await admin.storage.from(PHOTO_BUCKET).remove([path]);
          if (error) console.error(error);
        },
      });
    } else {
      const ingredients = parseIngredients(body.ingredients);
      if (!ingredients.ok) return json(400, { error: ingredients.error });
      const p_ip = clientIp(req);
      outcome = await estimateNutrition(current, ingredients.value, {
        ai,
        credit: async () => {
          const { data, error } = await admin.rpc("consume_generation_credit", { p_user_id: user, p_ip });
          if (error) throw error;
          return data;
        },
        refund: async () => {
          const { error } = await admin.rpc("refund_generation_credit", { p_user_id: user, p_ip });
          if (error) console.error(error);
        },
      });
    }
    return json(outcome.status, outcome.body);
  } catch (err) {
    console.error(err);
    return json(500, { error: "Something went wrong. Please try again." });
  }
});
