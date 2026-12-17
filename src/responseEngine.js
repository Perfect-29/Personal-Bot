import dialogueData from "./dialogues.json" with { type: "json" };

const [WHAT, WHY, BAD_BEHAVIOR, DOING_NOTHING, COME_FAST, TIME, COME_HERE, GREETING, EXPECTED_MORE, DISAPPOINTED] =
  dialogueData.dialogues;

const intentRules = [
  {
    id: "disappointed",
    patterns: [
      /^\s*(?:i didn't expect that|i did not expect that|i expected more)\s*[.!?]*$/i,
    ],
    replies: [DISAPPOINTED],
  },
  {
    id: "disappointed-you",
    patterns: [/^\s*(?:i disappointed you|i let you down)\s*[.!?]*$/i],
    replies: [EXPECTED_MORE],
  },
  {
    id: "late",
    patterns: [/^\s*(?:(?:i am|i'm|im) late|running late|hurry(?: up)?|come fast|i came late to class)\s*[.!?]*$/i],
    replies: [COME_FAST],
  },
  {
    id: "time",
    patterns: [/^\s*(?:time management|need time management|help with time management|schedule|deadline|on time)\s*[.!?]*$/i],
    replies: [TIME],
  },
  {
    id: "doing-nothing",
    patterns: [/^\s*(?:i am just sitting|i'm just sitting|i am doing nothing|i'm doing nothing|nothing|idle)\s*[.!?]*$/i],
    replies: [DOING_NOTHING],
  },
  {
    id: "come-here",
    patterns: [/^\s*(?:can i come(?: there)?|may i come(?: there)?|come there|come here|come to you)\s*[.!?]*$/i],
    replies: [COME_HERE],
  },
  {
    id: "why",
    patterns: [/^\s*why are you angry\s*[!?]*$/i],
    replies: [WHY, WHAT],
  },
  {
    id: "question",
    patterns: [/^\s*(?:what happened|huh)\s*[.!?]*$/i],
    replies: [WHAT, WHY],
  },
  {
    id: "mistake",
    patterns: [/^\s*(?:i made a mistake|i messed up|i failed|i was careless|that was bad behavior|that was bad behaviour)\s*[.!?]*$/i],
    replies: [BAD_BEHAVIOR],
  },
  {
    id: "greeting",
    patterns: [/^\s*(?:hi|hello|hey|good morning|good afternoon)(?: there)?\s*[.!?]*$/i],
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
