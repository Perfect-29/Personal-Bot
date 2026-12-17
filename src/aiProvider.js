export async function requestAIChat({
  message,
  language,
  personality,
  mood,
  history = [],
  memories = [],
  signal,
}) {
  const response = await fetch("/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      message,
      language,
      personality,
      mood,
      history: history.slice(-10),
      memories,
    }),
    signal,
  });

  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.error || `AI request failed (${response.status})`);
  }
  const data = await response.json();
  if (!data?.text) throw new Error("AI provider returned no response");
  return data;
}
