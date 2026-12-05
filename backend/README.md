# Boss AI Club secure backend — Cloudflare Workers

This backend keeps OpenAI and Gemini API keys on the server. Never place provider API keys in the Android app or GitHub repository.

## Setup in Cloudflare dashboard

1. Sign in to Cloudflare and open **Workers & Pages**.
2. Create a Worker named `boss-ai-club-api`.
3. Copy `worker.js` into its editor and deploy.
4. Open Worker **Settings → Variables and Secrets**. Add these as **Secrets** (not plain text variables):
   - `APP_ACCESS_TOKEN`: a long random private token (at least 32 random bytes).
   - `OPENAI_API_KEY`: your OpenAI API key.
   - `GEMINI_API_KEY`: your Gemini API key.
5. Add these as ordinary variables:
   - `OPENAI_MODEL`: a model identifier enabled for your OpenAI API account.
   - `GEMINI_MODEL`: a model identifier enabled for your Gemini API account.
   - `APP_ALLOWED_ORIGINS`: `https://localhost` for the Android Capacitor app. Add other exact origins only if needed, comma-separated.
6. Deploy again. Open `https://YOUR-WORKER.workers.dev/health`; it should show an OK response.
7. In the app Settings, choose Real AI and enter the Worker URL and the same `APP_ACCESS_TOKEN`.

## Before real use

- Set Cloudflare rate limiting for `/api/chat` and strict spend/budget alerts or limits in both provider dashboards.
- The worker checks the bearer token, provider name, message length, and history size. It does not yet provide per-user quotas.
- Keep the app access token private. Anyone who gets it could use the API budget.
- The app stores this app access token in local device storage; it is not equivalent to a high-security login system. Do not share the APK/token publicly.
- API usage can incur charges. Free Demo mode does not call either provider.
- Select current model IDs that your API accounts support; model availability and prices can change.

## Request contract

`POST /api/chat` with JSON `{ "provider": "chatgpt" | "gemini", "message": "...", "history": [...] }`, and `Authorization: Bearer APP_ACCESS_TOKEN`. Returns `{ "reply": "..." }`.
