# Boss AI Club

Boss AI Club is a lightweight Android group-chat app for the user, ChatGPT, and Gemini.

## Two modes

- **Free Demo:** mock replies; no API key and no API usage charges.
- **Real AI:** calls a secure backend at `POST /api/chat` with JSON `{ "provider": "chatgpt" | "gemini", "message": "...", "history": [...] }`. The backend must return `{ "reply": "..." }`.

The app lets the user set an HTTPS backend URL in the chat settings. API keys must live only on the backend, never in this Android app or this public repository. Configure OpenAI and Gemini credentials as backend secrets/environment variables. Add authentication, rate limiting, request-size limits, usage monitoring, and budget controls before exposing the backend publicly.

## Safety and behavior

- Central three-turn sequence: ChatGPT, Gemini, ChatGPT.
- Emergency Stop aborts an active request.
- Local conversation persistence.
- Free Demo remains available even when Real AI backend is not configured.
- The app does not claim Real AI is connected until a working backend is configured.

## Android build

GitHub Actions builds a debug APK. Real API integration requires deploying the backend separately and configuring its HTTPS URL in the app.


## Secure backend

A Cloudflare Worker implementation and deployment guide are in `backend/`. Provider API keys are server-side secrets. Real AI mode also requires a private app access token. Real API use can incur charges; Free Demo remains free.
