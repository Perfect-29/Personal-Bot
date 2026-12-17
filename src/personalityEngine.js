export const PERSONALITIES = [
  "Auto",
  "Friendly",
  "Funny",
  "Ultimate Comedy",
  "Caring",
  "Happiness",
  "Kalaaikura",
  "Intelligent",
  "Serious",
];

export function detectLanguage(text) {
  const tamil = /[\u0B80-\u0BFF]/;
  if (tamil.test(text)) return "Tamil";
  const tanglishHints = /\b(dei|di|da|anna|akka|dai|enna|nalla|illa|ill[a]?|romba|semma|thaan|irukku|iruka|inniku|college|pannu|pannunga|unakku|unaku|sollu|vach|poda|pogave|manasu)\b/i;
  const tanglishScore = (text.match(tanglishHints) || []).length;
  if (tanglishScore >= 1) return "Tanglish";
  return "English";
}

export function detectMood(text, history = [], previousMood = "friendly") {
  const lower = text.toLowerCase();
  if (/(sad|stress|stressed|tension|depress|worried|worri|cry|mental|romba sad|enakku\s+(sad|tension)|overwhelmed|kavala|bayam|fear|anxiety|can't cope|cant cope)/i.test(lower)) return "caring";
  if (/(joke|comedy|funny|kalaika|kalai|jolly)/i.test(lower)) return "ultimate-comedy";
  if (/(completed|achievement|won|success|top|happy|super|congrats|project submitted)/i.test(lower)) return "happiness";
  if (/(attendance|kammi|exam|deadline|late|warning|important|marks|failed|fail)/i.test(lower)) return "serious";
  if (/(machine learning|explain|project|technical|doubt|algorithm|code|assignment|academic)/i.test(lower)) return "intelligent";
  if (/(\bdei\b|\bda\b|\bdi\b|enna(?:nga)?|college pogave)/i.test(lower)) return "funny";
  if (/(thank|good morning|hello|hi|hey)/i.test(lower)) return "friendly";
  if (previousMood === "caring" && history.slice(-4).some((item) =>
    /sad|stress|tension|worried|kavala/i.test(item.text),
  )) return "caring";
  return "friendly";
}

export function resolvePersonality(manualMode, text, history = [], previousMood = "friendly") {
  if (manualMode !== "Auto") {
    return manualMode;
  }
  const mood = detectMood(text, history, previousMood);
  const names = {
    caring: "Caring",
    "ultimate-comedy": "Ultimate Comedy",
    happiness: "Happiness",
    serious: "Serious",
    intelligent: "Intelligent",
    funny: "Funny",
    friendly: "Friendly",
  };
  return names[mood] || "Friendly";
}

export function adaptDialogue(reply, personality, language, memories = []) {
  const memoryHint = memories.length
    ? language === "Tamil"
      ? ` ${memories[0].value} பற்றி நான் நினைவில் வைத்திருக்கிறேன்.`
      : language === "Tanglish"
        ? ` I remember ${memories[0].value}.`
        : ` I remember ${memories[0].value}.`
    : "";

  if (personality === "Caring") {
    return language === "Tamil"
      ? `பரவாயில்லை, நானும் இருக்கிறேன். ${reply}${memoryHint}`
      : language === "Tanglish"
        ? `Paravala da, naan irukken. ${reply}${memoryHint}`
        : `It’s okay—you’re not alone. ${reply}${memoryHint}`;
  }
  if (personality === "Ultimate Comedy" || personality === "Funny") {
    if (language === "Tamil") return `டேய் 😄 ${reply}${memoryHint}`;
    if (language === "Tanglish") return `Dei 😄 ${reply}${memoryHint}`;
    return `Okay okay 😄 ${reply}${memoryHint}`;
  }
  if (personality === "Happiness") {
    return language === "Tamil"
      ? `அருமை! 🎉 ${reply}${memoryHint}`
      : language === "Tanglish"
        ? `Semma! 🎉 ${reply}${memoryHint}`
        : `That’s awesome! 🎉 ${reply}${memoryHint}`;
  }
  if (personality === "Serious") {
    return language === "Tamil"
      ? `சீரியசாக கவனிக்கவேண்டும்: ${reply}${memoryHint}`
      : language === "Tanglish"
        ? `Serious-ah paaru da: ${reply}${memoryHint}`
        : `Please take this seriously: ${reply}${memoryHint}`;
  }
  if (personality === "Intelligent") {
    return language === "Tamil"
      ? `இதனை இந்த வகையில் புரிந்துகொள்ளலாம்: ${reply}${memoryHint}`
      : language === "Tanglish"
        ? `Simple-ah understand pannanumna: ${reply}${memoryHint}`
        : `Here is the clear take: ${reply}${memoryHint}`;
  }
  if (personality === "Kalaaikura") {
    return language === "Tanglish"
      ? `Aama da 😏 ${reply}${memoryHint}`
      : `You too, chill a little 😏 ${reply}${memoryHint}`;
  }
  return reply + memoryHint;
}

export function buildContextPrompt({ language, personality, mood, memories, history }) {
  const recent = history.slice(-6).map((item) => `${item.role}: ${item.text}`).join("\n");
  const memoryText = memories.map((item) => `${item.category}: ${item.value}`).join("; ");
  return `You are AIDS CA, a respectful Tamil-English college friend. Language=${language}; Personality=${personality}; Mood=${mood}. Saved memories=${memoryText || "none"}.\nRecent conversation:\n${recent}\nRespond briefly, naturally, and in the detected language style.`;
}
