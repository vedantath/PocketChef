// No Deno or npm imports: the client is passed in, so tests can fake it.

export type ModerationClient = {
  moderations: {
    create(
      body: { model: string; input: string },
      options?: { timeout?: number },
    ): PromiseLike<{ results: { flagged: boolean; categories: object }[] }>;
  };
};

/**
 * The categories OpenAI flags in the text, or null if it is clean.
 * Throws if the check cannot be made, so callers never publish unchecked text.
 */
export async function findFlagged(client: ModerationClient, text: string): Promise<string | null> {
  const { results } = await client.moderations.create(
    { model: "omni-moderation-latest", input: text },
    { timeout: 10_000 },
  );
  if (!results.length) throw new Error("Moderation returned no result.");
  if (!results.some((r) => r.flagged)) return null;

  const categories = results.flatMap((r) =>
    Object.entries(r.categories).filter(([, hit]) => hit).map(([name]) => name)
  );
  return categories.join(", ") || "flagged";
}
