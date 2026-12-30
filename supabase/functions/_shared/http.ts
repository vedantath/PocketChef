// Request handling shared by the Edge Functions. No npm imports.

export const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

export function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

type Auth = {
  auth: {
    getUser(token: string): PromiseLike<{ data: { user: { id: string } | null }; error: unknown }>;
  };
};

/** The signed-in user's id, or null. The public anon key is a valid JWT too, so ask Auth. */
export async function userId(req: Request, client: Auth): Promise<string | null> {
  const token = req.headers.get("Authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  const { data, error } = await client.auth.getUser(token);
  return error ? null : data.user?.id ?? null;
}

/** What to tell the user when consume_generation_credit does not answer "ok". */
export function limitMessage(credit: unknown) {
  if (credit === "user_limit") return "You've reached today's recipe limit. Try again tomorrow.";
  if (credit === "ip_limit") return "Your network has reached today's recipe limit. Try again tomorrow.";
  return "PocketChef is very busy today. Try again tomorrow.";
}

/** cf-connecting-ip is set by the platform's proxy; x-forwarded-for covers local runs. */
export function clientIp(req: Request) {
  return req.headers.get("cf-connecting-ip") ??
    req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? null;
}
