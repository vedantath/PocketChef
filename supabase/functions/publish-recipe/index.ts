import { createClient } from "npm:@supabase/supabase-js@2.121.0";
import OpenAI from "npm:openai@7.82.1";
import { corsHeaders, json, userId } from "../_shared/http.ts";
import { isPhotoPath, PHOTO_BUCKET, toDataUrl } from "../_shared/photo.ts";
import { checkRecipe } from "./check.ts";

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
    if (!user) return json(401, { error: "Please log in to share recipes." });

    const body = await req.json().catch(() => null);
    const id = typeof body?.id === "string" && UUID.test(body.id) ? body.id : null;
    if (!id) return json(400, { error: "Invalid request body." });

    // The service role skips row level security, so filter by owner here.
    const { data: recipe, error: loadError } = await admin
      .from("recipes")
      .select("title, ingredients, instructions, dietary_tags, is_public, hidden_at, image_url, revision")
      .eq("id", id)
      .eq("user_id", user)
      .maybeSingle();
    if (loadError) throw loadError;
    if (!recipe) return json(404, { error: "This recipe isn't available." });
    if (recipe.hidden_at) {
      return json(403, { error: "This recipe was hidden by moderation and can't be shared." });
    }
    if (recipe.is_public) return json(200, { is_public: true });

    const { data: allowed, error: creditError } = await admin.rpc("consume_publish_credit", {
      p_user_id: user,
    });
    if (creditError) throw creditError;
    if (!allowed) {
      return json(429, { error: "You've shared too many recipes today. Try again tomorrow." });
    }

    const openai = new OpenAI({
      apiKey: Deno.env.get("OPENAI_API_KEY"),
      maxRetries: 1,
    });
    // The app shows any photo in our bucket, so check whatever it would show.
    let image: string | undefined;
    if (isPhotoPath(recipe.image_url)) {
      const { data, error } = await admin.storage.from(PHOTO_BUCKET).download(recipe.image_url);
      if (error) throw error;
      image = toDataUrl(new Uint8Array(await data.arrayBuffer()));
    }
    const refusal = await checkRecipe(openai, recipe, image);
    if (refusal) {
      console.warn(`Publish rejected (${refusal.reason})`);
      return json(422, { error: refusal.error });
    }

    // An edit since the load bumps the revision, so only what was checked above goes out.
    const { data: published, error: updateError } = await admin
      .from("recipes")
      .update({ is_public: true })
      .eq("id", id)
      .eq("user_id", user)
      .eq("revision", recipe.revision)
      .select("id");
    if (updateError) throw updateError;
    if (!published.length) {
      return json(409, { error: "This recipe changed. Reopen it and try again." });
    }

    return json(200, { is_public: true });
  } catch (err) {
    console.error(err);
    return json(500, { error: "Couldn't share the recipe. Please try again." });
  }
});
