let memoryOwner = null;
const DB_VERSION = 1;
const STORE = "memories";

export function setMemoryOwner(ownerId) {
  if (!ownerId || !/^[A-Za-z0-9_-]+$/.test(ownerId)) {
    throw new Error("A valid authenticated memory owner is required.");
  }
  memoryOwner = ownerId;
}

function openDatabase() {
  if (!memoryOwner) {
    return Promise.reject(new Error("Memory storage is unavailable until authentication."));
  }
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(`personal-bot-memory-${memoryOwner}`, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) {
        const store = db.createObjectStore(STORE, { keyPath: "id" });
        store.createIndex("category", "category", { unique: false });
        store.createIndex("value", "value", { unique: false });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function withStore(mode, operation) {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE, mode);
    const store = transaction.objectStore(STORE);
    const request = operation(store);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    transaction.oncomplete = () => db.close();
  });
}

export async function listMemories() {
  return withStore("readonly", (store) => store.getAll());
}

export async function saveMemory(memory) {
  const existing = await searchMemories(memory.value);
  const duplicate = existing.find((item) =>
    item.category === memory.category && item.value.toLowerCase() === memory.value.toLowerCase(),
  );
  if (duplicate) return duplicate;
  const record = {
    id: memory.id || `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    category: memory.category || "Important conversation facts",
    key: memory.key || "fact",
    value: memory.value.trim(),
    sourceText: memory.sourceText || "",
    createdAt: memory.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  await withStore("readwrite", (store) => store.put(record));
  return record;
}

export async function updateMemory(id, changes) {
  const memories = await listMemories();
  const current = memories.find((item) => item.id === id);
  if (!current) return null;
  const record = { ...current, ...changes, updatedAt: new Date().toISOString() };
  await withStore("readwrite", (store) => store.put(record));
  return record;
}

export async function deleteMemory(id) {
  await withStore("readwrite", (store) => store.delete(id));
}

export async function clearMemories() {
  await withStore("readwrite", (store) => store.clear());
}

export async function searchMemories(query) {
  const memories = await listMemories();
  if (!query) return memories;
  const normalized = query.toLowerCase().trim();
  return memories.filter((item) =>
    `${item.category} ${item.key} ${item.value} ${item.sourceText}`
      .toLowerCase()
      .includes(normalized),
  );
}

export async function getRelevantMemories(query, limit = 5) {
  const memories = await listMemories();
  const lowerQuery = query.toLowerCase();
  const tokens = lowerQuery
    .replace(/[^\p{L}\p{N}_\s-]/gu, " ")
    .split(/\s+/)
    .filter((token) => token.length >= 3);
  const stopWords = new Set(["the", "my", "your", "what", "when", "where", "which", "with", "that", "have", "from", "about"]);
  const meaningful = tokens.filter((token) => !stopWords.has(token));
  return memories
    .map((item) => {
      const haystack = `${item.category} ${item.key} ${item.value} ${item.sourceText}`.toLowerCase();
      const score = meaningful.reduce((sum, token) => sum + (haystack.includes(token) ? 1 : 0), 0);
      return { item, score };
    })
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score || b.item.updatedAt.localeCompare(a.item.updatedAt))
    .slice(0, limit)
    .map(({ item }) => item);
}

export function extractMemory(text) {
  const lower = text.trim();
  if (!lower) return null;
  let match;
  match = lower.match(/\b(?:my\s+)?(?:birthday|birth\s*day)\s*(?:is|:)\s*(.+)$/i);
  if (match) return { category: "Important dates", key: "birthday", value: match[1].replace(/[.!]+$/, "").trim(), sourceText: text };
  match = lower.match(/\b(?:my\s+)?project(?:\s+name)?\s*(?:is|:)\s*(.+)$/i);
  if (match) return { category: "Project details", key: "projectName", value: match[1].replace(/[.!]+$/, "").trim(), sourceText: text };
  match = lower.match(/\b(?:my\s+name\s+is|i am|i'm)\s+([A-Za-z][A-Za-z .'-]{1,40})$/i);
  if (match && !/\b(feeling|stress|sad|worried|tired|sick|depressed|happy|angry)\b/i.test(match[1])) {
    return { category: "Personal information", key: "name", value: match[1].trim(), sourceText: text };
  }
  match = lower.match(/\bmy\s+(goal|aim)\s*(?:is|:)\s*(.+)$/i);
  if (match) return { category: "Goals", key: "goal", value: match[2].replace(/[.!]+$/, "").trim(), sourceText: text };
  match = lower.match(/\b(?:remember this|remember that)\s*[:,-]?\s*(.+)$/i);
  if (match) return { category: "Important conversation facts", key: "rememberedFact", value: match[1].trim(), sourceText: text };
  return null;
}

export async function exportMemories() {
  const memories = await listMemories();
  return JSON.stringify({ app: "PERSONAL BOT", version: 1, exportedAt: new Date().toISOString(), memories }, null, 2);
}

export async function importMemories(jsonText) {
  const parsed = JSON.parse(jsonText);
  const records = Array.isArray(parsed) ? parsed : parsed.memories;
  if (!Array.isArray(records)) throw new Error("Invalid memory backup");
  for (const record of records) {
    await saveMemory(record);
  }
  return records.length;
}
