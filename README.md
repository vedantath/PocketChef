# PocketChef

Tell it what's in your kitchen and it writes a recipe. Save the ones you like, or share them on a public feed.

**Live app: [pocketchef.expo.app](https://pocketchef.expo.app)**

[![Deploy production](https://github.com/vedantath/PocketChef/actions/workflows/deploy.yml/badge.svg)](https://github.com/vedantath/PocketChef/actions/workflows/deploy.yml)

One TypeScript codebase for web, Android and iOS, built with Expo and Supabase.

## Demo

<p align="center">
  <img src="docs/demo.gif" width="300" alt="Entering ingredients, generating a recipe, scrolling through it and saving it">
</p>

| Recipe | Saved | Public feed | Dark theme |
| --- | --- | --- | --- |
| <img src="docs/recipe.png" width="200" alt="Generated recipe with nutrition per serving"> | <img src="docs/saved.png" width="200" alt="List of saved recipes"> | <img src="docs/feed.png" width="200" alt="Searchable public feed"> | <img src="docs/recipe-dark.png" width="200" alt="Saved recipe in the dark theme"> |

## Features

- Generate a recipe from your ingredients, choosing meal type, complexity and servings, with estimated nutrition per serving
- Save recipes to a private collection
- Share a recipe on a public, searchable feed, or save a copy of someone else's
- Email and password accounts, with sessions that persist across restarts
- Light and dark themes

## Architecture

```mermaid
flowchart LR
    App["Expo app<br/>web, Android, iOS"]
    subgraph Supabase
        Auth
        DB[("Postgres<br/>row level security")]
        Fn["Edge Function<br/>generate-recipe"]
    end
    OpenAI["OpenAI API"]

    App -- sign in --> Auth
    App -- read and write recipes --> DB
    App -- generate --> Fn
    Fn -- verify user --> Auth
    Fn -- use a daily credit --> DB
    Fn --> OpenAI
```

| Layer | Technology |
| --- | --- |
| App | Expo SDK 58, React Native, Expo Router, React Native Paper, TypeScript |
| Backend | Supabase Auth, Postgres, Edge Functions (Deno) |
| AI | OpenAI `gpt-4o-mini` |
| Delivery | GitHub Actions, EAS Hosting and EAS Build |

## Engineering decisions

**The database enforces access, not the app.** The key shipped in the app is public, so anyone can call the API directly. Row level security limits users to reading their own and public recipes and writing only their own. Column grants and constraints also stop clients from forging creation dates or storing malformed or oversized rows.

**The OpenAI key stays on the server.** Generation goes through an Edge Function that requires a signed-in user, validates input and checks the model's reply before returning it.

**Cost is capped.** Each user gets 20 generations a day, with 200 across all users. A Postgres function takes a lock while counting, so concurrent requests cannot slip past either limit.

**Validation is shared.** The app and the Edge Function import the same [input rules](supabase/functions/generate-recipe/recipe.ts).

## Testing

- **App:** Jest and React Native Testing Library cover validation, error messages, owner-only controls and feed search failures.
- **Database:** [pgTAP tests](supabase/tests/access_test.sql) act as two different users and a signed-out visitor to check the access rules.
- **CI:** every pull request runs lint, type checking, tests, a web build, an Edge Function type check and the database tests.

## Run it locally

You need Node 22.13 or later and a Supabase project (see [Backend setup](#backend-setup)).

```bash
npm install
cp .env.example .env   # add your Supabase URL and anon key
npx expo start
```

Run the checks:

```bash
npm run lint
npm run typecheck
npm test
npm run export          # web build into dist/

supabase db start       # needs Docker
supabase test db
```

## Backend setup

Needs Supabase CLI 3.1 or later (older versions do not read `supabase/config.jsonc`).

```bash
supabase link --project-ref <ref>
supabase db push --remote
supabase secrets set OPENAI_API_KEY=...
supabase functions deploy generate-recipe
```

In the Supabase dashboard, turn "Confirm email" off unless you have set up custom SMTP, because the built-in email service only reaches your own team.

## Deploy

```bash
# Create both EXPO_PUBLIC_ variables in the preview and production environments (used by EAS builds)
npx eas-cli env:create

npm run export && npx eas-cli deploy --prod              # web, built from your local .env
npx eas-cli build --platform android --profile preview   # installable APK
```

## Project layout

| Path | Contents |
| --- | --- |
| `app/` | Routes |
| `src/screens/`, `src/components/` | UI |
| `src/lib/` | Session, data access and error handling |
| `supabase/` | Migrations, database tests and the Edge Function |
| `__tests__/` | App tests |

## Known limitations and roadmap

- No email verification or password reset yet ([#2](https://github.com/vedantath/PocketChef/issues/2))
- No reporting or blocking on the public feed ([#4](https://github.com/vedantath/PocketChef/issues/4))
- Not yet published to the app stores ([#3](https://github.com/vedantath/PocketChef/issues/3))
- The demo runs on Supabase's free tier, which pauses after about a week of low activity

Planned features are tracked in [issues](https://github.com/vedantath/PocketChef/issues).

Nutrition figures are AI estimates, and recipes are not checked for allergens or food safety.
