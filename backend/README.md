# Boss AI Club secure API backend (Cloudflare Workers)

Provider API keys remain on Cloudflare, never in the APK or this repository.

## Deploy
1. Sign in to Cloudflare and open Workers & Pages.
2. Create a Worker named `boss-ai-club-api`.
3. Paste `worker.js` into the editor and deploy.
4. In Settings → Variables and Secrets, add these as **Secrets**:
   - `APP_ACCESS_TOKEN`: a long private random token (32+ random bytes).
   - `OPENAI_API_KEY`: your OpenAI API key.
   - `GEMINI_API_KEY`: your Google Gemini API key.
5. Add these as ordinary variables:
   - `OPENAI_MODEL`: a model ID available to your OpenAI API account.
   - `GEMINI_MODEL`: a model ID available to your Gemini API account.
   - `APP_ALLOWED_ORIGINS`: `https://localhost` for the Android Capacitor app.
6. Deploy again and visit `https://YOUR-WORKER.workers.dev/health`. It should return `{"ok":true,"service":"Boss AI Club API"}`.
7. In the app Settings select Real AI, enter the Worker URL and the same `APP_ACCESS_TOKEN`, and save.

## Security and cost
- Never add provider API keys to the app or GitHub.
- Do not share the app access token or a Real-AI-configured APK.
- Enable Cloudflare rate limiting and provider spend alerts/limits before using real calls.
- This initial Worker checks the token and bounds request/history sizes, but does not provide per-user quotas.
- The app stores the backend access token in local device storage; suitable for private testing only, not public multi-user distribution.
- Real API calls may cost money. Free Demo makes no provider API calls.
- Model IDs vary by account and may change; set IDs actually enabled in your provider accounts.

## API contract
POST `/api/chat`, Authorization: Bearer APP_ACCESS_TOKEN, JSON:
`{ "provider": "chatgpt" | "gemini", "message": "...", "history": [...] }`
Response: `{ "reply": "..." }`
