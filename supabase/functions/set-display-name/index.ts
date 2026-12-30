import { createClient } from "npm:@supabase/supabase-js@2.121.0";
import OpenAI from "npm:openai@7.82.1";
import { corsHeaders, json, userId } from "../_shared/http.ts";
import { checkName, cleanName } from "./check.ts";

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
    if (!user) return json(401, { error: "Please log in to change your name." });

    const body = await req.json().catch(() => null);
    if (typeof body?.name !== "string" || body.name.length > 500) {
      return json(400, { error: "Invalid request body." });
    }
    // An empty name removes it.
    const name = cleanName(body.name) || null;
    if (!name && body.name.trim()) return json(422, { error: "Use at least one letter or number." });

    if (name) {
      // Shares the daily publish limit, so one user cannot use up the moderation rate limit.
      const { data: allowed, error: creditError } = await admin.rpc("consume_publish_credit", {
        p_user_id: user,
      });
      if (creditError) throw creditError;
      if (!allowed) return json(429, { error: "Too many changes today. Try again tomorrow." });

      const openai = new OpenAI({ apiKey: Deno.env.get("OPENAI_API_KEY"), maxRetries: 1 });
      const refusal = await checkName(openai, name);
      if (refusal) {
        console.warn(`Name rejected (${refusal.reason})`);
        return json(422, { error: refusal.error });
      }
    }

    const { data: saved, error: updateError } = await admin
      .from("profiles")
      .update({ display_name: name, public_name: name })
      .eq("id", user)
      .select("id");
    if (updateError) throw updateError;
    if (!saved.length) return json(404, { error: "Your profile isn't available." });

    return json(200, { name });
  } catch (err) {
    console.error(err);
    return json(500, { error: "Couldn't save your name. Please try again." });
  }
});
