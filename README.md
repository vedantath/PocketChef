# PocketChef

Tell it what's in your kitchen and it writes a recipe. Save the ones you like, or share them on a public feed.

**Live app: [pocketchef.expo.app](https://pocketchef.expo.app)**

[![Deploy production](https://github.com/vedantath/PocketChef/actions/workflows/deploy.yml/badge.svg)](https://github.com/vedantath/PocketChef/actions/workflows/deploy.yml)

TypeScript codebase for web, Android and iOS, built with Expo and Supabase.

## Demo

<p align="center">
  <img src="docs/demo.gif" width="300" alt="Entering ingredients, generating a recipe, scrolling through it and saving it">
</p>

| Recipe                                                                                    | Saved                                                              | Public feed                                                        | Dark theme                                                                        |
| ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------ | ------------------------------------------------------------------ | --------------------------------------------------------------------------------- |
| <img src="docs/recipe.png" width="200" alt="Generated recipe with nutrition per serving"> | <img src="docs/saved.png" width="200" alt="List of saved recipes"> | <img src="docs/feed.png" width="200" alt="Searchable public feed"> | <img src="docs/recipe-dark.png" width="200" alt="Saved recipe in the dark theme"> |

## Tech stack

| Layer              | Technology                                                             |
| ------------------ | ---------------------------------------------------------------------- |
| Language           | TypeScript 6                                                           |
| App                | Expo SDK 58, React Native 0.88, React 19, React Native Web             |
| Navigation and UI  | Expo Router, React Native Paper                                        |
| Client data        | supabase-js; sessions in AsyncStorage (mobile) or localStorage (web)   |
| Backend            | Supabase Auth, Postgres with row level security, Edge Functions (Deno) |
| AI                 | OpenAI `gpt-4o-mini`                                                   |
| Testing            | Jest, React Native Testing Library, pgTAP                              |
| CI/CD              | GitHub Actions, CodeQL, Dependabot                                     |
| Hosting and builds | EAS Hosting (web), EAS Build (mobile)                                  |

## Features

- Generate a recipe from your ingredients, choosing meal type, complexity and servings, with estimated nutrition per serving
- Set dietary needs such as vegan, gluten-free or nut-free. Keyword checks catch ingredients that go against them, but cannot guarantee a recipe is safe for an allergy
- Report recipes and block authors on the public feed
- Save recipes to a private collection
- Edit saved recipes and add a photo. Changing the ingredients gives a new nutrition estimate to check, flags allergens and asks you to confirm the dietary tags
- Share a recipe on a public, searchable feed, under a display name if you choose one, or save a copy of someone else's
- Email and password accounts, with sessions that persist across restarts
- Light and dark themes

## Architecture

```mermaid
flowchart TB
    subgraph Client["Expo app: web, Android, iOS"]
        UI["<b>Screens and auth guard</b><br/>Log in, Sign up, Cook, Saved, Feed, Recipe"]
        SDK["<b>Data access and supabase-js</b><br/>session kept on the device"]
        UI --> SDK
    end

    subgraph Services["Supabase services"]
        Auth["<b>Auth</b><br/>email and password"]
        API["<b>Data API</b><br/>runs as the signed-in user"]
        Fn["<b>Edge Function</b><br/>generate-recipe<br/>checks the user with Auth"]
        Pub["<b>Edge Function</b><br/>publish-recipe<br/>checks before sharing"]
    end

    subgraph DB["Supabase Postgres"]
        Users[("<b>auth.users, profiles</b><br/>profile created on sign-up")]
        Recipes[("<b>recipes</b><br/>row level security<br/>500 per user")]
        Credits[("<b>generation_credits</b><br/>20 a day each<br/>200 a day in total")]
    end

    OpenAI["<b>OpenAI API</b><br/>gpt-4o-mini"]

    SDK -- "sign in" --> Auth
    SDK -- "recipes" --> API
    SDK -- "generate" --> Fn
    SDK -- "share" --> Pub

    Auth --> Users
    API --> Recipes
    Fn -- "1. use a credit" --> Credits
    Fn -- "2. prompt" --> OpenAI
    Pub -- "moderate" --> OpenAI
    Pub -- "make public" --> Recipes
```

Recipe reads and writes go straight from the app to the database. Only generating, sharing and naming yourself pass through Edge Functions:

<details>
<summary>Sequence diagram: generating and saving a recipe</summary>

```mermaid
sequenceDiagram
    actor User
    participant App
    participant Fn as Edge Function
    participant Auth as Supabase Auth
    participant DB as Postgres
    participant AI as OpenAI

    User->>App: Ingredients, meal type, complexity, servings
    App->>App: Validate input
    App->>Fn: POST generate-recipe with access token
    Fn->>Auth: Who owns this token?
    Auth-->>Fn: User, or 401 to the app
    Fn->>Fn: Validate input again, or 400
    Fn->>DB: consume_generation_credit(user id)
    DB-->>Fn: ok, or a limit (429 to the app)
    Fn->>AI: Moderate the input, or 400
    Fn->>AI: System prompt and input
    AI-->>Fn: JSON reply
    Fn->>Fn: Check the reply and its safety, or 502
    Fn->>AI: Moderate the reply, or 502
    Fn-->>App: Recipe (not saved yet)
    App-->>User: Show recipe
    opt User taps Save
        App->>DB: Insert recipe through the Data API
    end
```

</details>

## Engineering decisions

**The database enforces access, not the app.** The key shipped in the app is public, so anyone can call the API directly. Row level security limits users to reading their own and public recipes and writing only their own. Column grants and constraints also stop clients from forging creation dates or storing malformed or oversized rows.

**The OpenAI key stays on the server.** Generation goes through an Edge Function that requires a signed-in user, validates input and checks the model's reply before returning it.

**Cost is capped.** Each user gets 20 generations a day and each network 40, with 200 across all users. A Postgres function takes a lock while counting, so concurrent requests cannot slip past either limit.

**Generated recipes are checked.** The ingredients and the reply go through OpenAI moderation and a list of rules for non-food items, toxic plants and undercooked poultry. If a check cannot run, no recipe is returned. The rules catch known hazards only.

**Sharing is checked.** A recipe reaches the public feed only through the `publish-recipe` function, which runs the same safety rules and moderation on it. The database refuses to let a client share one directly. A display name reaches other users only through `set-display-name`, which checks it the same way.

**Edits and photos are checked too.** Clients cannot write recipe text or upload files themselves; both go through the `edit-recipe` function. A change to a shared recipe must pass the sharing checks again or it is not saved, and photos on shared recipes go through image moderation, which covers fewer categories than text moderation. The photo bucket is public: anyone with a photo's unguessable link can open it, even if the recipe is private or hidden.

**Validation is shared.** The app and the Edge Function import the same [input rules](supabase/functions/generate-recipe/recipe.ts).

## Testing

- **App:** Jest and React Native Testing Library cover validation, error messages, owner-only controls and feed search failures.
- **Database:** [pgTAP tests](supabase/tests/access_test.sql) act as two different users and a signed-out visitor to check the access rules.
- **Model behaviour:** `npm run eval` sends adversarial ingredients to the real model. It needs `OPENAI_API_KEY` in your shell, costs a little and is not part of CI.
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
supabase functions deploy generate-recipe publish-recipe edit-recipe set-display-name
```

In the Supabase dashboard, turn "Confirm email" off unless you have set up custom SMTP, because the built-in email service only reaches your own team.

## Moderating the feed

Users can report a recipe or block its author. Reports are only visible from the Supabase SQL editor:

```sql
-- Reported recipes, most reported first
select r.id, r.title, count(*) as reports, array_agg(distinct p.reason) as reasons
from public.recipe_reports p
join public.recipes r on r.id = p.recipe_id
where r.hidden_at is null
group by r.id
order by reports desc;

-- Hide one from everyone but its owner
update public.recipes set hidden_at = now() where id = '<recipe id>';
```

Nothing is hidden automatically. Hiding a recipe also hides its saved copies, so they cannot be shared. The copies stay with their owners, and setting `hidden_at` back to null restores them unless the original has been deleted.

## Deploy

```bash
# Create both EXPO_PUBLIC_ variables in the preview and production environments (used by EAS builds)
npx eas-cli env:create

npm run export && npx eas-cli deploy --prod              # web, built from your local .env
npx eas-cli build --platform android --profile preview   # installable APK
```

## Project layout

| Path                              | Contents                                         |
| --------------------------------- | ------------------------------------------------ |
| `app/`                            | Routes                                           |
| `src/screens/`, `src/components/` | UI                                               |
| `src/lib/`                        | Session, data access and error handling          |
| `supabase/`                       | Migrations, database tests and the Edge Function |
| `__tests__/`                      | App tests                                        |

## Known limitations and roadmap

- No email verification or password reset yet ([#2](https://github.com/vedantath/PocketChef/issues/2))
- Not yet published to the app stores ([#3](https://github.com/vedantath/PocketChef/issues/3))
- The demo runs on Supabase's free tier, which pauses after about a week of low activity

Planned features are tracked in [issues](https://github.com/vedantath/PocketChef/issues).

Nutrition figures are AI estimates. Recipes are not checked for allergens, and the food safety checks cannot guarantee that a recipe is safe.
