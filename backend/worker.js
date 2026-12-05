function response(data, status, headers) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...headers, "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }
  });
}
function safeEqual(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get("Origin") || "";
    const allowed = (env.APP_ALLOWED_ORIGINS || "https://localhost").split(",").map(v => v.trim()).filter(Boolean);
    const headers = {
      "Access-Control-Allow-Origin": allowed.includes(origin) ? origin : "https://localhost",
      "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Authorization",
      "Vary": "Origin"
    };
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
    if (url.pathname === "/health" && request.method === "GET") return response({ ok: true, service: "Boss AI Club API" }, 200, headers);
    if (url.pathname !== "/api/chat" || request.method !== "POST") return response({ error: "Not found" }, 404, headers);
    if (!env.APP_ACCESS_TOKEN || !env.OPENAI_API_KEY || !env.GEMINI_API_KEY || !env.OPENAI_MODEL || !env.GEMINI_MODEL) {
      return response({ error: "Backend configuration is incomplete." }, 503, headers);
    }
    const auth = request.headers.get("Authorization") || "";
    const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
    if (!safeEqual(token, env.APP_ACCESS_TOKEN)) return response({ error: "Unauthorized" }, 401, headers);
    if (Number(request.headers.get("Content-Length") || "0") > 24000) return response({ error: "Request too large" }, 413, headers);
    let body;
    try { body = await request.json(); } catch { return response({ error: "Invalid JSON" }, 400, headers); }
    const provider = body && body.provider;
    const message = body && typeof body.message === "string" ? body.message.trim() : "";
    if (!["chatgpt", "gemini"].includes(provider)) return response({ error: "Unsupported provider" }, 400, headers);
    if (!message || message.length > 8000) return response({ error: "Message must be 1–8000 characters" }, 400, headers);
    const history = Array.isArray(body.history) ? body.history.slice(-8).filter(x =>
      x && ["user", "chatgpt", "gemini"].includes(x.role) && typeof x.text === "string"
    ).map(x => ({ role: x.role, text: x.text.slice(0, 2500) })) : [];
    try {
      const reply = provider === "chatgpt"
        ? await openAI(env, message, history)
        : await gemini(env, message, history);
      return response({ reply }, 200, headers);
    } catch (error) {
      console.error("Provider error", provider, error && error.message ? error.message : "unknown");
      return response({ error: "AI provider request failed. Check model ID, API access, billing and Worker logs." }, 502, headers);
    }
  }
};
async function openAI(env, message, history) {
  const input = history.map(x => ({ role: x.role === "user" ? "user" : "assistant", content: x.text }));
  input.push({ role: "user", content: message });
  const res = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: { "Authorization": "Bearer " + env.OPENAI_API_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: env.OPENAI_MODEL,
      instructions: "You are ChatGPT in Boss AI Club. Answer helpfully and accurately. Do not claim to be Gemini.",
      input,
      max_output_tokens: 600
    })
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data && data.error && data.error.message || "OpenAI API error");
  const text = data.output_text || (data.output || []).flatMap(x => x.content || []).filter(x => x.type === "output_text").map(x => x.text).join("\n");
  if (!text) throw new Error("Empty OpenAI response");
  return text;
}
async function gemini(env, message, history) {
  const contents = history.map(x => ({ role: x.role === "user" ? "user" : "model", parts: [{ text: x.text }] }));
  contents.push({ role: "user", parts: [{ text: message }] });
  const endpoint = "https://generativelanguage.googleapis.com/v1beta/models/" + encodeURIComponent(env.GEMINI_MODEL) + ":generateContent";
  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "x-goog-api-key": env.GEMINI_API_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: "You are Gemini in Boss AI Club. Answer helpfully and accurately. Do not claim to be ChatGPT." }] },
      contents,
      generationConfig: { maxOutputTokens: 600 }
    })
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data && data.error && data.error.message || "Gemini API error");
  const text = (data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts || []).map(x => x.text || "").join("\n").trim();
  if (!text) throw new Error("Empty Gemini response");
  return text;
}
