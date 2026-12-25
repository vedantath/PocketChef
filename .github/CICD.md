# CI/CD

`main` is production. Changes reach it through pull requests.

## Workflows

| Workflow | Runs on | Does |
| --- | --- | --- |
| `ci.yml` | pull requests, and before every deploy | lint, types, tests with a coverage floor, web build, Expo Doctor and dependency audit (pull requests only), migration order (pull requests only), Edge Function lint and type check, migrations + schema lint + pgTAP, secret scan, workflow lint, dependency review |
| `codeql.yml` | pull requests, `main`, weekly | static security analysis |
| `deploy.yml` | push to `main`, or manually | CI, then migrations, Edge Function, web app, each with a check afterwards |
| `mobile-build.yml` | manually | starts an EAS build |

## One-time setup

**1. Environment.** Settings → Environments → New environment: `production`. Under "Deployment branches and tags", allow only `main`. Add yourself as a required reviewer if you want to approve each deploy (there are two deploy jobs, and each asks).

**2. Secrets** in the `production` environment:

| Name | From |
| --- | --- |
| `SUPABASE_ACCESS_TOKEN` | Supabase → Account → Access Tokens |
| `SUPABASE_DB_PASSWORD` | the database password |
| `EXPO_TOKEN` | expo.dev → Account settings → Access tokens |

**3. Repository variables** (Settings → Secrets and variables → Actions → Variables):

| Name | Value |
| --- | --- |
| `SUPABASE_PROJECT_REF` | the project ref |
| `PRODUCTION_WEB_URL` | `https://pocketchef.expo.app` |
| `DEPLOY_ENABLED` | `true`. Until then, merges run CI and deploy nothing |

The web build reads `EXPO_PUBLIC_*` from the EAS `production` environment. `OPENAI_API_KEY` stays in Supabase secrets; the pipeline does not touch it.

**4. Branch protection**, after the workflows have run once on a pull request: Settings → Rules → Rulesets → New ruleset → Import a ruleset → `.github/rulesets/main.json`. It blocks force pushes and deletion, and requires a pull request with passing CI, and no new CodeQL error or high-severity alert. It requires no approvals, so a sole maintainer can merge.

**5. Security settings** (Settings → Advanced Security): turn on **Dependency graph** (the `dependency-review` check fails with `Forbidden` without it), Dependabot alerts and security updates, and secret scanning with push protection.

## Running deploy steps by hand

The pipeline pins Supabase CLI 3.8.0. From CLI 3.x, `db push` targets the **local** database unless you add `--remote`.

## Rolling back

- **Web:** in the EAS dashboard under Hosting, promote the previous deployment, or revert the app files on `main`.
- **Edge Function:** revert the function's files on `main`.
- **Never revert a migration file**, even when the commit you are undoing added one. Production still lists it, so `db push` would fail and nothing after it would deploy.
- **Database:** migrations only go forward. Write a new one that undoes the change. Because migrations apply before the new app is live, keep each one compatible with the app version already running.
