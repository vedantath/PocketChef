# PocketChef

Tell it what's in your kitchen and it writes a recipe. Save the ones you like, or share them on a public feed.

Built with Expo (React Native, Expo Router) and Supabase (Auth, Postgres with row level security, and an Edge Function that calls OpenAI). Runs on web, Android and iOS.

## Requirements

Node 22.13 or later. For the backend: Docker and Supabase CLI 3.1 or later (older versions do not read `supabase/config.jsonc`).

## Run it

```bash
npm install
cp .env.example .env   # fill in your Supabase URL and anon key
npx expo start
```

## Checks

```bash
npm run lint
npm run typecheck
npm test
npm run export          # web build into dist/

supabase db start       # needs Docker
supabase test db        # access rules, with two users
```

## Backend

```bash
supabase link --project-ref <ref>
supabase db push
supabase secrets set OPENAI_API_KEY=...
supabase functions deploy generate-recipe
```

Generation is limited to 20 recipes per user and 200 overall per day (UTC). The limits live in `supabase/migrations`.

In the Supabase dashboard, "Confirm email" is expected to be off until custom SMTP is set up, because the built-in email service only reaches your own team.

## Deploy

```bash
# Create both EXPO_PUBLIC_ variables in the preview AND production environments (used by EAS builds)
npx eas-cli env:create
npm run export && npx eas-cli deploy --prod              # web: built from your local .env
npx eas-cli build --platform android --profile preview   # installable APK
```

A free Supabase project pauses after about a week of low activity. Resume it from the dashboard.

## Layout

| Path | Contents |
| --- | --- |
| `app/` | Routes |
| `src/screens/`, `src/components/` | UI |
| `src/lib/` | Session, data access and error handling |
| `supabase/` | Migrations, database tests and the Edge Function |
