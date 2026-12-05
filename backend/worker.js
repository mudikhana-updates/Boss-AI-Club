const corsHeaders = {
  "Access-Control-Allow-Origin": "https://localhost",
  "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
  "Access-Control-Max-Age": "86400"
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get("Origin");
    const allowed = (env.APP_ALLOWED_ORIGINS || "https://localhost").split(",").map(x => x.trim()).filter(Boolean);
    const headers = { ...corsHeaders, "Access-Control-Allow-Origin": allowed.includes(origin) ? origin : "null" };
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
    if (url.pathname === "/health" && request.method === "GET") return new Response(JSON.stringify({ ok: true, service: "Boss AI Club backend" }), { headers: { ...headers, "Content-Type": "application/json", "Cache-Control": "no-store" } });
    if (url.pathname !== "/api/chat" || request.method !== "POST") return new Response(JSON.stringify({ error: "Not found" }), { status: 404, headers: { ...headers, "Content-Type": "application/json" } });

    if (!env.APP_ACCESS_TOKEN || !env.OPENAI_API_KEY || !env.GEMINI_API_KEY || !env.OPENAI_MODEL || !env.GEMINI_MODEL) {
      return new Response(JSON.stringify({ error: "Backend secrets or model names are not configured." }), { status: 503, headers: { ...headers, "Content-Type": "application/json" } });
    }
    const auth = request.headers.get("Authorization") || "";
    const supplied = auth.startsWith("Bearer ") ? auth.slice(7) : "";
    if (!constantTimeEqual(supplied, env.APP_ACCESS_TOKEN)) return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: { ...headers, "Content-Type": "application/json" } });

    const declaredLength = Number(request.headers.get("Content-Length") || 0);
    if (declaredLength > 24000) return new Response(JSON.stringify({ error: "Request too large" }), { status: 413, headers: { ...headers, "Content-Type": "application/json" } });
    let body;
    try { body = await request.json(); } catch { return new Response(JSON.stringify({ error: "Invalid JSON" }), { status: 400, headers: { ...headers, "Content-Type": "application/json" } }); }
    const provider = body?.provider;
    const message = typeof body?.message === "string" ? body.message.trim() : "";
    if (!["chatgpt", "gemini"].includes(provider)) return new Response(JSON.stringify({ error: "Unsupported provider" }), { status: 400, headers: { ...headers, "Content-Type": "application/json" } });
    if (!message || message.length > 8000) return new Response(JSON.stringify({ error: "Message must be 1-8000 characters" }), { status: 400, headers: { ...headers, "Content-Type": "application/json" } });

    const history = Array.isArray(body.history) ? body.history.slice(-10).filter(x =>
      x && ["user", "chatgpt", "gemini"].includes(x.role) && typeof x.text === "string"
    ).map(x => ({ role: x.role, text: x.text.slice(0, 3000) })) : [];

    try {
      const reply = provider === "chatgpt"
        ? await askOpenAI(env, message, history)
        : await askGemini(env, message, history);
      return new Response(JSON.stringify({ reply }), { headers: { ...headers, "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });
    } catch (error) {
      console.error("Provider request failed:", provider, error?.message || "unknown");
      return new Response(JSON.stringify({ error: provider + " provider request failed. Check server logs and provider billing." }), { status: 502, headers: { ...headers, "Content-Type": "application/json" } });
    }
  }
};

function constantTimeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || !a || !b || a.length !== b.length) return false;
  let result = 0;
  for (let i = 0; i < a.length; i++) result |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return result === 0;
}

async function askOpenAI(env, message, history) {
  const input = [
    ...history.map(x => ({ role: x.role === "user" ? "user" : "assistant", content: x.text })),
    { role: "user", content: message }
  ];
  const response = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: { "Authorization": "Bearer " + env.OPENAI_API_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: env.OPENAI_MODEL,
      instructions: "You are ChatGPT in the user's Boss AI Club group conversation. Reply helpfully and clearly. Do not claim to be Gemini.",
      input,
      max_output_tokens: 600
    })
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data?.error?.message || "OpenAI API error");
  const output = data.output_text || (data.output || []).flatMap(item => item.content || []).filter(part => part.type === "output_text").map(part => part.text).join("\n");
  if (!output) throw new Error("OpenAI returned no text");
  return output;
}

async function askGemini(env, message, history) {
  const contents = [
    ...history.map(x => ({ role: x.role === "user" ? "user" : "model", parts: [{ text: x.text }] })),
    { role: "user", parts: [{ text: message }] }
  ];
  const response = await fetch("https://generativelanguage.googleapis.com/v1beta/models/" + encodeURIComponent(env.GEMINI_MODEL) + ":generateContent", {
    method: "POST",
    headers: { "x-goog-api-key": env.GEMINI_API_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: "You are Gemini in the user's Boss AI Club group conversation. Reply helpfully and clearly. Do not claim to be ChatGPT." }] },
      contents,
      generationConfig: { maxOutputTokens: 600 }
    })
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data?.error?.message || "Gemini API error");
  const output = (data.candidates?.[0]?.content?.parts || []).map(part => part.text || "").join("\n").trim();
  if (!output) throw new Error("Gemini returned no text");
  return output;
}
