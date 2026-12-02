# SkillTube OS

SkillTube OS is a small studio for running a YouTube channel. You fill in a short profile of your channel. The app then helps you write video ideas, titles, outlines, scripts and thumbnail concepts, and you move each video across a board from idea to published.

This repository is a template. Make your own copy, then change the name, the logo, the colors and the features.

## Make your own copy

1. Open this repository on GitHub.
2. Press **Use this template**, then **Create a new repository**.
3. Pick a name, choose public or private, and press **Create repository**.
4. On your new repository, press **Code**, copy the address, and clone it to your computer:

```sh
git clone https://github.com/YOUR_NAME/YOUR_REPO.git
cd YOUR_REPO
```

If you do not see **Use this template**, press **Fork** instead. A fork is also your own copy.

## What you need

- Node.js 20 or newer. Download it from [nodejs.org](https://nodejs.org).
- A free [Supabase](https://supabase.com) project. That is where accounts and saved work live.
- One AI key so the app can write. [OpenRouter](https://openrouter.ai/settings/keys) is a single key that can call several models.
- Optional: a YouTube Data API key, or an [Apify](https://console.apify.com/settings/integrations) token, if you want the app to read channels.

## Run it on your computer

```sh
npm install
cp .env.example .env
```

Open `.env` and fill in the Supabase values from the table below. Then start the app:

```sh
npm run dev
```

Open the local address printed in the terminal. The first visit asks you to create an account with an email and a password of at least 8 characters.

### Try it without a real Supabase project

The tests include a stand-in for storage. It keeps files in memory, so nothing is saved after you stop it.

```sh
node tests/mock-storage.js 5392
```

In another terminal, from the same folder:

```sh
SUPABASE_URL=http://127.0.0.1:5392 SUPABASE_SERVICE_ROLE_KEY=test-service-key SUPABASE_PUBLISHABLE_KEY=test-service-key VITE_SUPABASE_URL=http://127.0.0.1:5392 VITE_SUPABASE_PUBLISHABLE_KEY=test-service-key npm run dev
```

Use a real Supabase project when you want accounts and files to stick around.

## Environment variables

Every variable is listed in `.env.example`. Copy that file to `.env`. Leave a line empty if you are not using that feature. Do not commit `.env`. Git is set to ignore it.

AI keys for writing (Claude, OpenAI, OpenRouter, Perplexity) and the YouTube key are pasted inside the app, under Connections. They are stored in your Supabase project, not in `.env`, except for the optional starter keys below.

### Required

| Variable | What to put | Where to get it |
| --- | --- | --- |
| `SUPABASE_URL` | Your project URL | Supabase, Project Settings, API, Project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | The server key. Keep it private. | Supabase, Project Settings, API, `service_role` secret |
| `SUPABASE_PUBLISHABLE_KEY` | The public anon key | Supabase, Project Settings, API, `anon` public key |
| `VITE_SUPABASE_URL` | The same URL as `SUPABASE_URL` | Copy `SUPABASE_URL` |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | The same value as `SUPABASE_PUBLISHABLE_KEY` | Copy the anon key |

`VITE_` variables are baked in when the app is built. Set them before `npm run build` or before a host builds the app. If you change them, build again.

### Optional

| Variable | What it does | Where to get it |
| --- | --- | --- |
| `SUPABASE_PROJECT_ID` | The id in your project URL, the part before `.supabase.co`. The app reads the URL and the keys. This line is here so you have a place to write the id down. | Supabase project settings |
| `VITE_SUPABASE_PROJECT_ID` | Same value as `SUPABASE_PROJECT_ID` | Copy it |
| `CHANNEL_OS_PASSWORD` | A backup way in if you forget the password. That value plus the account email signs in. Remove it after you set a new password. | You invent a long password |
| `CHANNEL_OS_PASSCODE` | Older name for the same backup password | Leave empty |
| `YTOS_PASSCODE` | Older name for the same backup password | Leave empty |
| `CHANNEL_OS_DEMO` | Set to `off` to hide the demo on the sign-in screen | Type `off` |
| `STARTER_OPENROUTER_KEY` | Lends your OpenRouter key to new accounts, up to a limit. Use a key made for this, with its own spending cap. | [openrouter.ai/settings/keys](https://openrouter.ai/settings/keys) |
| `STARTER_APIFY_TOKEN` | Same idea for reading YouTube through Apify | [Apify integrations](https://console.apify.com/settings/integrations) |
| `STARTER_CODE` | A join code. If set, only people who type it get the starter allowance. | You invent a short code |
| `STARTER_AI_TOKENS` | AI tokens each person gets. 200000 if empty. | A number |
| `STARTER_VIDEOS` | YouTube videos each person can read. 200 if empty. | A number |
| `STARTER_SEATS` | How many accounts can join. 60 if empty. | A number |
| `STARTER_MODEL` | OpenRouter model for the allowance. `anthropic/claude-sonnet-5.5` if empty. | An OpenRouter model id |
| `YTOS_OPENROUTER_IMAGE_MODELS` | Image models to try on OpenRouter, separated by commas | OpenRouter model ids |
| `YTOS_OPENAI_IMAGE_MODELS` | Image models to try on OpenAI, separated by commas | OpenAI model ids |
| `OPENROUTER_BASE_URL` | Send OpenRouter calls somewhere else. Tests use this. | Leave empty |
| `YTOS_YT_BASE` | Send YouTube API calls somewhere else. Tests use this. | Leave empty |
| `YTOS_APIFY_BASE` | Send Apify calls somewhere else. Tests use this. | Leave empty |

### Keys you paste inside the app

One AI key is enough. Drawing thumbnails needs an OpenAI or OpenRouter key. Without one, you can upload your own images.

| Service | Used for | Get a key |
| --- | --- | --- |
| Claude | Writing | [platform.claude.com](https://platform.claude.com/settings/keys) |
| OpenAI | Writing and thumbnail images | [platform.openai.com](https://platform.openai.com/api-keys) |
| OpenRouter | One key for several models, and thumbnail images | [openrouter.ai](https://openrouter.ai/settings/keys) |
| Perplexity | Writing | [console.perplexity.ai](https://console.perplexity.ai/project/keys) |
| YouTube Data API v3 | Live numbers for channels and videos | [Google Cloud credentials](https://console.cloud.google.com/apis/credentials) |
| Apify | Search YouTube, read subtitles, and read channels when you have no YouTube key | [Apify tokens](https://console.apify.com/settings/integrations) |

## Change the name, logo and colors

1. Open `src/config/brand.ts`.
2. Change `name` (the default is YouTube OS), `tagline` and `description`.
3. Change `colors` for the ink, the page background, the cards and the accent.
4. Change `fonts.sans`, `fonts.mono` and `fonts.stylesheet`. The stylesheet is the Google Fonts link for those families.
5. Replace `public/logo.svg` with your own square logo. The header, the sign-in screen and the browser tab all use this file.
6. Stop the app, run `npm run dev` again, and reload the browser.

The accent color is the second word of the name in the header (the "OS" in YouTube OS) and the mark in the logo file. If your logo is a full color SVG, you can leave the accent as a highlight only.

## Add a feature

The app has two layers.

- `public/js/` is what people see. `public/js/app.js` is the frame: the menu, search, sign-in and page titles. Each screen is a file in `public/js/views/`. Shared helpers are `public/js/core.js` and `public/js/ui.js`. Styles are in `public/app.css`.
- `channel/server/` is the API. Routes are listed in `channel/server/http.js`. A page calls the server with the `api()` helper in `public/js/api.js`.
- `src/routes/` connects the home page and the API to the web server. You can leave this alone for most features.
- `src/config/brand.ts` is the name, colors and fonts.
- `public/data/` holds example lists for outliers, offers, educators, and the studio. Replace those JSON files with your own.

A small feature is usually a change in the matching file under `public/js/views/`, plus a new route in `channel/server/http.js` if the server has to do the work.

## Put it on the internet

From the project folder:

```sh
npm run build
```

A successful build writes the browser files to `dist/client` and the server to `dist/server`. Set the same variables as in `.env` on the host before that build. The `VITE_` ones are copied into the browser bundle while it builds, so change them and build again if they were wrong.

### Vercel

1. Push your copy to GitHub.
2. Go to [vercel.com/new](https://vercel.com/new) and import the repository.
3. Set the build command to `npm run build`.
4. Add every variable from `.env`, including the `VITE_` ones.
5. Deploy, then open the URL Vercel gives you and create your account.

In Supabase, open Authentication, then URL Configuration, and add that site address as a site URL.

### Cloudflare or AI Studio

This app is built as a server bundle (see `dist/server/server.js`), the same shape HighLevel AI Studio runs. On Cloudflare, create a Worker, point it at that server build, and add the environment variables in the Worker settings. The private key (`SUPABASE_SERVICE_ROLE_KEY`) belongs in a secret, not in the browser.

In AI Studio, turn on Cloud (More, then Cloud, then Enable Cloud) and let Cloud fill in the Supabase variables. Then create your account in the app and paste an AI key under Connections.

## Tests

```sh
node tests/run.js
```

The tests start stand-in services, so they do not need real keys.

## License

MIT. Copyright Gusten Sun. See the LICENSE file.
