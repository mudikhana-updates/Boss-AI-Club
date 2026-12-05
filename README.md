# Boss AI Club

Boss AI Club is a lightweight Android group-chat app concept that brings the user, ChatGPT, and Gemini into one conversation.

## Phase 1: Free foundation

- Android app shell built with Capacitor.
- Mock ChatGPT and Gemini adapters (no paid API keys required).
- Central turn manager with a three-turn AI-to-AI limit.
- Emergency stop and local conversation persistence.
- GitHub Actions workflow to build a debug APK.

## Planned architecture

The UI talks to a provider-neutral orchestrator. AI providers are implemented behind adapters so real OpenAI and Gemini APIs can be added later without rewriting the chat UI. API keys will not be hard-coded into the APK.

## Status

Initial project setup. Real API integration, secure backend proxy, release signing, and background processing are future work.
