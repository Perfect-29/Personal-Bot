import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";

const app = express();
const port = Number(process.env.PORT || 5174);
const __dirname = path.dirname(fileURLToPath(import.meta.url));

app.use(express.json({ limit: "256kb" }));

app.get("/api/health", (_request, response) => {
  response.json({
    configured: Boolean(process.env.AI_API_KEY),
    provider: process.env.AI_PROVIDER || "not configured",
  });
});

app.post("/api/chat", async (request, response) => {
  const apiKey = process.env.AI_API_KEY;
  const apiUrl = process.env.AI_API_URL;
  const model = process.env.AI_MODEL || "gpt-4o-mini";
  const provider = (process.env.AI_PROVIDER || "openai").toLowerCase();

  if (!apiKey || !apiUrl) {
    return response.status(503).json({
      error: "AI provider is not configured. Set AI_API_KEY and AI_API_URL on the server.",
      fallback: true,
    });
  }

  const { message, language, personality, mood, history = [], memories = [] } = request.body || {};
  if (!message || typeof message !== "string") {
    return response.status(400).json({ error: "A message is required." });
  }

  const memoryText = memories.length
    ? memories.map((item) => `${item.category}: ${item.value}`).join("\n")
    : "No approved saved memories.";
  const historyText = history
    .slice(-10)
    .map((item) => `${item.role === "student" ? "Student" : "AIDS CA"}: ${item.text}`)
    .join("\n");

  const system = `You are AIDS CA, a respectful, caring college-friend chatbot for a 2024-2028 AIDS batch.
Reply in ${language || "the student's language style"}.
Personality: ${personality || "Friendly"}.
Detected mood: ${mood || "friendly"}.
For sadness, stress or distress, be empathetic and caring. Never joke about distress.
Be concise, natural, and non-repetitive. Use Tanglish naturally when the student uses Tanglish.
Never fabricate timetable, attendance, exam dates, announcements, or personal memories.
Use only this approved saved-memory list:
${memoryText}
`;

  try {
    const upstream = await fetch(apiUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: "system", content: system },
          historyText ? { role: "system", content: `Recent conversation:\n${historyText}` } : null,
          { role: "user", content: message },
        ].filter(Boolean),
        temperature: 0.7,
        max_tokens: 280,
      }),
      signal: AbortSignal.timeout(30000),
    });

    const body = await upstream.json().catch(() => ({}));
    if (!upstream.ok) {
      return response.status(upstream.status).json({
        error: body.error?.message || `The ${provider} provider returned an error.`,
      });
    }
    const text = body.choices?.[0]?.message?.content?.trim();
    if (!text) return response.status(502).json({ error: "The AI provider returned an empty response." });
    return response.json({ text, provider, model });
  } catch (error) {
    const timedOut = error?.name === "TimeoutError";
    return response.status(504).json({
      error: timedOut ? "The AI provider timed out." : "Could not reach the AI provider.",
    });
  }
});

app.use(express.static(path.join(__dirname, "dist")));
app.get("/{*path}", (_request, response) => {
  response.sendFile(path.join(__dirname, "dist", "index.html"));
});

app.listen(port, "127.0.0.1", () => {
  console.log(`AIDS CA server listening on http://127.0.0.1:${port}`);
});