// No Deno or npm imports: the client is passed in, so tests can fake it.

type ModerationPart =
  | { type: "text"; text: string }
  | { type: "image_url"; image_url: { url: string } };

export type ModerationClient = {
  moderations: {
    create(
      body: { model: string; input: string | ModerationPart[] },
      options?: { timeout?: number },
    ): PromiseLike<{ results: { flagged: boolean; categories: object }[] }>;
  };
};

/**
 * The categories OpenAI flags in the text and image, or null if they are clean.
 * `image` is a URL or data URL. Images are only checked for some categories.
 * Throws if the check cannot be made, so callers never publish unchecked text.
 */
export async function findFlagged(
  client: ModerationClient,
  text: string,
  image?: string,
): Promise<string | null> {
  const input: string | ModerationPart[] = image
    ? [
      ...(text ? [{ type: "text" as const, text }] : []),
      { type: "image_url" as const, image_url: { url: image } },
    ]
    : text;
  const { results } = await client.moderations.create(
    { model: "omni-moderation-latest", input },
    { timeout: 10_000 },
  );
  if (!results.length) throw new Error("Moderation returned no result.");
  if (!results.some((r) => r.flagged)) return null;

  const categories = results.flatMap((r) =>
    Object.entries(r.categories).filter(([, hit]) => hit).map(([name]) => name)
  );
  return categories.join(", ") || "flagged";
}
