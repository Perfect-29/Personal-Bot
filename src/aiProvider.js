export async function requestAIChat({
  message,
  language,
  personality,
  mood,
  history = [],
  memories = [],
  attachment,
  signal,
  csrfToken,
}) {
  const response = await fetch("/api/chat", {
    method: "POST",
    credentials: "same-origin",
    headers: {
      "Content-Type": "application/json",
      "X-CSRF-Token": csrfToken,
    },
    body: JSON.stringify({
      message,
      language,
      personality,
      mood,
      history: history.slice(-10),
      memories,
      attachment,
    }),
    signal,
  });

  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    const error = new Error(body.error || `AI request failed (${response.status})`);
    error.status = response.status;
    throw error;
  }
  const data = await response.json();
  if (!data?.text) throw new Error("AI provider returned no response");
  return data;
}
