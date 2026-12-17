import dialogueData from "./dialogues.json";

const [WHAT, WHY, BAD_BEHAVIOR, DOING_NOTHING, COME_FAST, TIME, COME_HERE, GREETING, EXPECTED_MORE, DISAPPOINTED] =
  dialogueData.dialogues;

const intentRules = [
  {
    id: "disappointed",
    patterns: [
      /\b(didn't expect|did not expect|expected more)\b/,
    ],
    replies: [DISAPPOINTED],
  },
  {
    id: "disappointed-you",
    patterns: [/\b(disappoint(?:ed)? you|let you down)\b/],
    replies: [EXPECTED_MORE],
  },
  {
    id: "late",
    patterns: [/\b(late|running behind|hurry|come fast)\b/],
    replies: [COME_FAST],
  },
  {
    id: "time",
    patterns: [/\b(time|management|schedule|deadline|on time)\b/],
    replies: [TIME],
  },
  {
    id: "doing-nothing",
    patterns: [/\b(nothing|idle|just sitting|not doing anything)\b/],
    replies: [DOING_NOTHING],
  },
  {
    id: "come-here",
    patterns: [/\b(can i come|may i come|come there|come here|come to you)\b/],
    replies: [COME_HERE],
  },
  {
    id: "why",
    patterns: [/^\s*why\b/, /\bwhy are you angry\b/],
    replies: [WHY, WHAT],
  },
  {
    id: "question",
    patterns: [/\?/, /\b(what happened|what|huh|angry)\b/],
    replies: [WHAT, WHY],
  },
  {
    id: "mistake",
    patterns: [/\b(mistake|messed up|failed|wrong|careless|bad behavior|behaviour|behavoir)\b/],
    replies: [BAD_BEHAVIOR],
  },
  {
    id: "greeting",
    patterns: [/\b(hi|hello|hey|good morning|good afternoon)\b/],
    replies: [GREETING],
  },
];

export function hasPredefinedReply(message) {
  const normalized = message.trim().toLowerCase();
  return intentRules.some((intent) =>
    intent.patterns.some((pattern) => pattern.test(normalized)),
  );
}

export function getAdvisorReply(message, history = []) {
  const normalized = message.trim().toLowerCase();
  const matchingIntent = intentRules.find((intent) =>
    intent.patterns.some((pattern) => pattern.test(normalized)),
  );
  const candidates = matchingIntent?.replies ?? [WHAT, WHY, GREETING];
  const previousReplies = history
    .filter((entry) => entry.role === "advisor")
    .slice(-2)
    .map((entry) => entry.text);
  const freshReply = candidates.find((reply) => !previousReplies.includes(reply));
  const reply = freshReply ?? candidates[0];

  if (!dialogueData.dialogues.includes(reply)) {
    throw new Error("The response engine selected a dialogue outside the approved dataset.");
  }

  return reply;
}
