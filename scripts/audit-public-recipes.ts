// Lists public recipes that fail the sharing checks, for review. Changes nothing.
// Run with SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and OPENAI_API_KEY set:
//   node --experimental-strip-types scripts/audit-public-recipes.ts

import { checkRecipe } from '../supabase/functions/publish-recipe/check.ts';
import type { ModerationClient } from '../supabase/functions/_shared/moderation.ts';
import { isPhotoPath, PHOTO_BUCKET } from '../supabase/functions/_shared/photo.ts';

const SUPABASE_URL: string = process.env.SUPABASE_URL ?? '';
const serviceKey: string = process.env.SUPABASE_SERVICE_ROLE_KEY ?? '';
const openaiKey: string = process.env.OPENAI_API_KEY ?? '';
if (!SUPABASE_URL || !serviceKey || !openaiKey) {
  console.error('Set SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and OPENAI_API_KEY.');
  process.exit(1);
}

async function request(url: string, init: RequestInit) {
  const response = await fetch(url, { ...init, signal: AbortSignal.timeout(30_000) });
  if (!response.ok) throw new Error(`${response.status}: ${await response.text()}`);
  return response.json();
}

const client: ModerationClient = {
  moderations: {
    create: (body) =>
      request('https://api.openai.com/v1/moderations', {
        method: 'POST',
        headers: { Authorization: `Bearer ${openaiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }),
  },
};

const PAGE = 500;
let checked = 0;
let failed = 0;
for (let offset = 0; ; offset += PAGE) {
  const rows = await request(
    `${SUPABASE_URL}/rest/v1/recipes?select=id,title,ingredients,instructions,dietary_tags,image_url` +
      `&is_public=eq.true&hidden_at=is.null&order=id&limit=${PAGE}&offset=${offset}`,
    // New secret keys go in apikey alone; only legacy service role JWTs are also bearer tokens.
    {
      headers: serviceKey.startsWith('sb_secret_')
        ? { apikey: serviceKey }
        : { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` },
    },
  );
  // One at a time, to stay within the moderation rate limit.
  for (const row of rows) {
    const photo = isPhotoPath(row.image_url)
      ? `${SUPABASE_URL}/storage/v1/object/public/${PHOTO_BUCKET}/${row.image_url}`
      : undefined;
    const refusal = await checkRecipe(client, row, photo);
    checked++;
    if (refusal) {
      failed++;
      console.log(`${row.id}  ${refusal.reason}  ${JSON.stringify(row.title)}`);
    }
  }
  if (rows.length < PAGE) break;
}
console.log(`${failed} of ${checked} public recipes need review.`);
