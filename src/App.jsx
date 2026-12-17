import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { getAdvisorReply, hasPredefinedReply } from "./responseEngine.js";
import { PERSONALITIES, adaptDialogue, detectLanguage, detectMood, resolvePersonality } from "./personalityEngine.js";
import {
  clearMemories,
  deleteMemory,
  exportMemories,
  extractMemory,
  getRelevantMemories,
  importMemories,
  listMemories,
  saveMemory,
  searchMemories,
  setMemoryOwner,
  updateMemory,
} from "./memoryService.js";
import { createBrowserSpeaker, getBrowserVoices } from "./voiceEngine.js";
import { requestAIChat } from "./aiProvider.js";
import { readAttachment } from "./fileAttachments.js";

const quickActions = [
  { label: "Today's Classes", icon: "calendar", message: "What happened?" },
  { label: "Study Plan", icon: "book", message: "Time management!" },
  { label: "Project Ideas", icon: "target", message: "I made a mistake." },
  { label: "Exam Tips", icon: "bulb", message: "I came late to class." },
];

const dashboardActions = [
  { label: "Plan my day", icon: "sparkle", action: "plan" },
  { label: "Add a reminder", icon: "calendar", action: "reminder" },
  { label: "Search the web", icon: "search", action: "research" },
  { label: "Create an image", icon: "image", action: "image" },
];

const initialMessage = {
  id: "welcome",
  role: "advisor",
  text: "Hello! I'm Personal Bot. 👋\nYour Personal AI Companion.\n\nI can explain study topics step-by-step, work through math, help write and debug code, review supported files, and help you plan. Ask in English, Tamil, or Tanglish.",
  time: new Date(),
};

function Icon({ name, size = 20 }) {
  const paths = {
    chat: <><path d="M4 5h16v11H9l-5 4v-4H4z" /><path d="M8 9h8M8 12h5" /></>,
    history: <><path d="M3 12a9 9 0 1 0 2.64-6.36L3 8" /><path d="M3 3v5h5M12 7v5l3 2" /></>,
    insights: <><path d="M4 20V10M9 20V5M14 20v-7M19 20V3" /><path d="M2 20h20" /></>,
    search: <><circle cx="10.8" cy="10.8" r="7.5" /><path d="m16.5 16.5 4 4" /></>,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M7 3v4M17 3v4M3 10h18M7 14h3M14 14h3M7 17h3" /></>,
    book: <><path d="M3 5c4-1 7 0 9 2v13c-2-2-5-3-9-2zM12 7c2-2 5-3 9-2v13c-4-1-7 0-9 2z" /></>,
    resources: <><path d="m12 3 9 5-9 5-9-5z" /><path d="m3 12 9 5 9-5M3 16l9 5 9-5" /></>,
    info: <><circle cx="12" cy="12" r="9" /><path d="M12 11v6M12 7v.5" /></>,
    tasks: <><rect x="4" y="4" width="16" height="17" rx="2" /><path d="M9 4.5h6M8 11l2 2 5-5M8 17h8" /></>,
    research: <><circle cx="10.8" cy="10.8" r="7.5" /><path d="m16.5 16.5 4 4M8 11h6M11 8v6" /></>,
    sparkle: <><path d="m12 3 1.7 5.3L19 10l-5.3 1.7L12 17l-1.7-5.3L5 10l5.3-1.7z" /><path d="m19 15 .8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z" /></>,
    globe: <><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" /></>,
    layers: <><path d="m12 3 9 5-9 5-9-5zM3 12l9 5 9-5M3 16l9 5 9-5" /></>,
    heart: <><path d="M20.8 8.7c0 5.2-8.8 10.1-8.8 10.1S3.2 13.9 3.2 8.7A4.7 4.7 0 0 1 12 6.1a4.7 4.7 0 0 1 8.8 2.6z" /></>,
    folder: <><path d="M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /></>,
    settings: <><circle cx="12" cy="12" r="3" /><path d="M19.4 15a8 8 0 0 0 0-6l1.2-1.1-1.8-3.1-1.6.6a8 8 0 0 0-5.2-1.5l-.5-1.7H8l-.5 1.7a8 8 0 0 0-2.6 1.5l-1.6-.6-1.8 3.1L2.7 9a8 8 0 0 0 0 6l-1.2 1.1 1.8 3.1 1.6-.6a8 8 0 0 0 2.6 1.5l.5 1.7h3.5l.5-1.7a8 8 0 0 0 2.6-1.5l1.6.6 1.8-3.1z" transform="translate(1 -1) scale(.92)" /></>,
    grid: <><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /></>,
    check: <><path d="m5 12 4 4L19 6" /></>,
    trash: <><path d="M4 7h16M10 11v6M14 11v6M5 7l1 14h12l1-14M9 7V4h6v3" /></>,
    image: <><rect x="3" y="4" width="18" height="16" rx="2" /><circle cx="8.5" cy="9" r="1.5" /><path d="m21 15-5-5L5 20" /></>,
    target: <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1" /><path d="m15 9 6-6M17 3h4v4" /></>,
    bulb: <><path d="M9 18h6M10 22h4M8 14c-1-1-2-3-2-5a6 6 0 0 1 12 0c0 2-1 4-3 5-.7.6-1 1.5-1 2H10c0-.5-.3-1.4-1-2z" /></>,
    bell: <><path d="M18 16H6l1-2V9a5 5 0 0 1 10 0v5zM10 19h4" /></>,
    user: <><circle cx="12" cy="8" r="4" /><path d="M5 21c0-4 3-7 7-7s7 3 7 7" /></>,
    paperclip: <><path d="M8 12.5 14.5 6a3 3 0 0 1 4.2 4.2l-8 8a5 5 0 0 1-7-7l8.5-8.5" /></>,
    mic: <><rect x="9" y="3" width="6" height="12" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3M8 21h8" /></>,
    send: <><path d="m3 11 18-8-6 18-4-8zM11 13l10-10" /></>,
    moon: <><path d="M20 15.5A8 8 0 0 1 8.5 4 8.5 8.5 0 1 0 20 15.5z" /></>,
    sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5 19 19M19 5l-1.5 1.5M6.5 17.5 5 19" /></>,
    sliders: <><path d="M4 6h16M4 12h16M4 18h16" /><circle cx="8" cy="6" r="2" /><circle cx="15" cy="12" r="2" /><circle cx="10" cy="18" r="2" /></>,
    memory: <><path d="M5 5h14v14H5z" /><path d="M8 8h8M8 12h5M8 16h7" /></>,
    volume: <><path d="M4 9v6h4l5 4V5L8 9zM16 9a4 4 0 0 1 0 6M18 6a8 8 0 0 1 0 12" /></>,
    stop: <><rect x="7" y="7" width="10" height="10" rx="1" /></>,
    replay: <><path d="M4 12a8 8 0 1 0 2-5M4 3v5h5" /></>,
  };
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}

function aiUnavailableReply(lang) {
  if (lang === "Tamil") return "இப்போது AI சேவை கிடைக்கவில்லை; அதனால் சரிபார்க்கப்பட்ட பதிலை வழங்க முடியவில்லை. சேவை கிடைத்ததும் மீண்டும் முயற்சிக்கவும்.";
  if (lang === "Tanglish") return "Ippo AI service available illa, so verified answer kudukka mudiyala. Service ready aana apram try pannunga.";
  return "The AI service isn’t available right now, so I couldn’t verify an answer. Please try again when it’s configured and reachable.";
}

function RobotMascot() {
  const group = useRef();
  const badgeTexture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 256;
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, 512, 256);
    ctx.fillStyle = "#f5f5f7";
    ctx.font = "800 150px Arial";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("CA", 256, 128);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  }, []);

  useFrame((state) => {
    if (!group.current) return;
    group.current.position.y = Math.sin(state.clock.elapsedTime * 1.35) * 0.06;
    group.current.rotation.y = Math.sin(state.clock.elapsedTime * 0.65) * 0.12;
  });

  return (
    <group ref={group} position={[0, -0.15, 0]} rotation={[0, -0.08, 0]}>
      <mesh position={[0, -1.4, 0]} receiveShadow>
        <cylinderGeometry args={[1.25, 1.45, 0.22, 48]} />
        <meshStandardMaterial color="#09090b" metalness={0.75} roughness={0.22} />
      </mesh>
      <mesh position={[0, -1.28, 0]} receiveShadow>
        <torusGeometry args={[1.04, 0.045, 12, 48]} />
        <meshStandardMaterial color="#ff1028" emissive="#ff1028" emissiveIntensity={4} />
      </mesh>
      <mesh position={[0, -0.5, 0]} castShadow>
        <capsuleGeometry args={[0.58, 0.75, 8, 24]} />
        <meshStandardMaterial color="#dfe2e8" metalness={0.55} roughness={0.25} />
      </mesh>
      <mesh position={[0, 0.9, 0]} castShadow scale={[1.12, 0.86, 0.82]}>
        <sphereGeometry args={[0.86, 48, 32]} />
        <meshStandardMaterial color="#eff0f3" metalness={0.48} roughness={0.18} />
      </mesh>
      <mesh position={[0, 0.78, 0.67]} scale={[0.85, 0.48, 0.16]}>
        <sphereGeometry args={[0.78, 48, 32]} />
        <meshStandardMaterial color="#08090b" metalness={0.3} roughness={0.16} />
      </mesh>
      {[-0.34, 0.34].map((x) => (
        <mesh key={x} position={[x, 0.82, 0.84]} rotation={[0, 0, 0]}>
          <sphereGeometry args={[0.105, 24, 16]} />
          <meshStandardMaterial color="#ff1028" emissive="#ff1028" emissiveIntensity={8} />
        </mesh>
      ))}
      {[-1, 1].map((side) => (
        <group key={side} position={[side * 0.84, 0.9, 0]}>
          <mesh rotation={[0, 0, side * 0.1]}>
            <torusGeometry args={[0.38, 0.09, 12, 32, Math.PI * 1.55]} />
            <meshStandardMaterial color="#a8adb5" metalness={0.75} roughness={0.2} />
          </mesh>
          <mesh position={[side * 0.08, -0.02, 0.05]}>
            <cylinderGeometry args={[0.16, 0.16, 0.24, 24]} />
            <meshStandardMaterial color="#ff1028" emissive="#ff1028" emissiveIntensity={3} metalness={0.45} />
          </mesh>
        </group>
      ))}
      <mesh position={[0, -0.62, 0.59]}>
        <planeGeometry args={[0.55, 0.28]} />
        <meshBasicMaterial map={badgeTexture} transparent />
      </mesh>
      {[-0.72, 0.72].map((x) => (
        <mesh key={x} position={[x, -0.58, 0.05]} rotation={[0, 0, x > 0 ? -0.35 : 0.35]} castShadow>
          <capsuleGeometry args={[0.17, 0.72, 6, 16]} />
          <meshStandardMaterial color="#dfe2e8" metalness={0.5} roughness={0.24} />
        </mesh>
      ))}
      <pointLight position={[0, 0.7, 1.4]} color="#ff1028" intensity={2.4} distance={4} />
    </group>
  );
}

function PersonalBotOrb() {
  const group = useRef();
  const orbit = useRef();
  const glow = useRef();
  const logoTexture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 256;
    const context = canvas.getContext("2d");
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.fillStyle = "#ff344b";
    context.font = "800 176px Arial";
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText("P", 128, 132);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  }, []);

  useFrame((state) => {
    const time = state.clock.elapsedTime;
    if (group.current) {
      group.current.position.y = Math.sin(time * 1.2) * 0.045;
      group.current.rotation.y = time * 0.16;
    }
    if (orbit.current) orbit.current.rotation.z = time * -0.22;
    if (glow.current) glow.current.intensity = 1.5 + Math.sin(time * 1.8) * 0.35;
  });

  return (
    <group ref={group} position={[-1.28, 0.05, 0]}>
      <mesh castShadow>
        <sphereGeometry args={[0.84, 64, 64]} />
        <meshPhysicalMaterial
          color="#23030a"
          metalness={0.8}
          roughness={0.18}
          clearcoat={0.9}
          clearcoatRoughness={0.14}
          emissive="#780012"
          emissiveIntensity={0.7}
        />
      </mesh>
      <mesh scale={0.93}>
        <sphereGeometry args={[0.84, 48, 48]} />
        <meshBasicMaterial color="#ff1838" wireframe transparent opacity={0.08} />
      </mesh>
      <mesh position={[0, 0, 0.86]} scale={[0.34, 0.34, 0.04]}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial map={logoTexture} transparent toneMapped={false} />
      </mesh>
      <group ref={orbit}>
        <mesh rotation={[1.08, 0.15, 0.1]}>
          <torusGeometry args={[1.1, 0.014, 10, 96]} />
          <meshStandardMaterial color="#ff1838" emissive="#e9002b" emissiveIntensity={2.2} metalness={0.4} roughness={0.25} />
        </mesh>
        <mesh rotation={[1.08, 0.15, 0.1]} scale={1.1}>
          <torusGeometry args={[1.1, 0.006, 8, 96]} />
          <meshBasicMaterial color="#ff5c70" transparent opacity={0.3} />
        </mesh>
      </group>
      <mesh position={[0, -0.97, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.78, 0.03, 12, 64]} />
        <meshStandardMaterial color="#ff1028" emissive="#ff1028" emissiveIntensity={3} />
      </mesh>
      <mesh position={[0, -1.08, 0]}>
        <cylinderGeometry args={[0.66, 0.8, 0.14, 48]} />
        <meshStandardMaterial color="#100c10" metalness={0.8} roughness={0.24} />
      </mesh>
      <mesh position={[0, -0.98, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.94, 0.01, 8, 64]} />
        <meshStandardMaterial color="#ff1028" emissive="#ff1028" emissiveIntensity={2.5} />
      </mesh>
      <pointLight ref={glow} position={[0, 0.1, 1.1]} color="#ff1838" intensity={1.5} distance={4} />
    </group>
  );
}

function formatTime(date) {
  return new Intl.DateTimeFormat([], { hour: "numeric", minute: "2-digit" }).format(date);
}

function readLocalList(key) {
  try {
    const stored = JSON.parse(window.localStorage.getItem(key) || "[]");
    return Array.isArray(stored) ? stored : [];
  } catch {
    return [];
  }
}

function createItemId() {
  return globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function formatReminderDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date not set";
  const today = new Date();
  const tomorrow = new Date();
  tomorrow.setDate(today.getDate() + 1);
  const sameDay = (left, right) =>
    left.getFullYear() === right.getFullYear() &&
    left.getMonth() === right.getMonth() &&
    left.getDate() === right.getDate();
  const day = sameDay(date, today) ? "Today" : sameDay(date, tomorrow) ? "Tomorrow" :
    new Intl.DateTimeFormat([], { month: "short", day: "numeric" }).format(date);
  return `${day}, ${formatTime(date)}`;
}

function Dashboard({ user, csrfToken, onLogout, onSessionExpired }) {
  const chatStorageKey = `personal-bot-chat-${user.sub}`;
  const settingsStorageKey = `personal-bot-settings-${user.sub}`;
  const tasksStorageKey = `personal-bot-tasks-${user.sub}`;
  const remindersStorageKey = `personal-bot-reminders-${user.sub}`;
  const [messages, setMessages] = useState(() => {
    try {
      const saved = window.localStorage.getItem(chatStorageKey);
      if (saved) return JSON.parse(saved).map((message) => ({ ...message, time: new Date(message.time) }));
    } catch {}
    return [initialMessage];
  });
  const [input, setInput] = useState("");
  const [attachment, setAttachment] = useState(null);
  const [isTyping, setIsTyping] = useState(false);
  const [activeNav, setActiveNav] = useState("Chat");
  const [theme, setTheme] = useState("dark");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notice, setNotice] = useState("");
  const [isListening, setIsListening] = useState(false);
  const [personality, setPersonality] = useState("Auto");
  const [activePersonality, setActivePersonality] = useState("Friendly");
  const [language, setLanguage] = useState("Auto");
  const [detectedLanguage, setDetectedLanguage] = useState("Tanglish");
  const [mood, setMood] = useState("friendly");
  const [voiceEnabled, setVoiceEnabled] = useState(false);
  const [autoSpeak, setAutoSpeak] = useState(false);
  const [speechSpeed, setSpeechSpeed] = useState(1);
  const [voices, setVoices] = useState([]);
  const [voiceURI, setVoiceURI] = useState("");
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [memories, setMemories] = useState([]);
  const [pendingMemory, setPendingMemory] = useState(null);
  const [memoryOpen, setMemoryOpen] = useState(false);
  const [memorySearch, setMemorySearch] = useState("");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [plannerOpen, setPlannerOpen] = useState(false);
  const [conversationOpen, setConversationOpen] = useState(false);
  const [appLauncherOpen, setAppLauncherOpen] = useState(false);
  const [tasks, setTasks] = useState(() => readLocalList(tasksStorageKey));
  const [reminders, setReminders] = useState(() => readLocalList(remindersStorageKey));
  const [taskDraft, setTaskDraft] = useState("");
  const [taskPriority, setTaskPriority] = useState("Medium");
  const [reminderDraft, setReminderDraft] = useState("");
  const [reminderDate, setReminderDate] = useState(() => {
    const time = new Date(Date.now() + 60 * 60 * 1000);
    time.setMinutes(Math.ceil(time.getMinutes() / 5) * 5, 0, 0);
    return new Date(time.getTime() - time.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  });
  const [researchQuery, setResearchQuery] = useState("");
  const [aiProviderStatus, setAiProviderStatus] = useState({ configured: false, provider: "not configured" });
  const [profileOpen, setProfileOpen] = useState(false);
  const [sidebarProfileOpen, setSidebarProfileOpen] = useState(false);
  const endRef = useRef(null);
  const timerRef = useRef(null);
  const fileRef = useRef(null);
  const researchRef = useRef(null);
  const speakerRef = useRef(createBrowserSpeaker());
  const recognitionRef = useRef(null);

  useEffect(() => {
    const list = endRef.current?.parentElement;
    if (list) list.scrollTo({ top: list.scrollHeight, behavior: "smooth" });
  }, [messages, isTyping]);

  useEffect(() => {
    return () => {
      window.clearTimeout(timerRef.current);
    };
  }, []);

  useEffect(() => {
    window.localStorage.setItem(chatStorageKey, JSON.stringify(messages));
  }, [chatStorageKey, messages]);

  useEffect(() => {
    window.localStorage.setItem(tasksStorageKey, JSON.stringify(tasks));
  }, [tasksStorageKey, tasks]);

  useEffect(() => {
    window.localStorage.setItem(remindersStorageKey, JSON.stringify(reminders));
  }, [remindersStorageKey, reminders]);

  useEffect(() => {
    setMemoryOwner(user.sub);
    listMemories().then(setMemories).catch(() => setMemories([]));
    fetch("/api/health")
      .then((response) => response.ok ? response.json() : null)
      .then((status) => status && setAiProviderStatus(status))
      .catch(() => setAiProviderStatus({ configured: false, provider: "not configured" }));
    const updateVoices = () => setVoices(getBrowserVoices());
    updateVoices();
    if ("speechSynthesis" in window) {
      window.speechSynthesis.addEventListener?.("voiceschanged", updateVoices);
    }
    return () => window.speechSynthesis?.removeEventListener?.("voiceschanged", updateVoices);
  }, [user.sub]);

  useEffect(() => {
    const saved = JSON.parse(window.localStorage.getItem(settingsStorageKey) || "{}");
    if (saved.personality) setPersonality(saved.personality);
    if (saved.language) setLanguage(saved.language);
    if (saved.voiceEnabled !== undefined) setVoiceEnabled(saved.voiceEnabled);
    if (saved.autoSpeak !== undefined) setAutoSpeak(saved.autoSpeak);
    if (saved.speechSpeed) setSpeechSpeed(saved.speechSpeed);
    if (saved.voiceURI) setVoiceURI(saved.voiceURI);
  }, [settingsStorageKey]);

  useEffect(() => {
    window.localStorage.setItem(settingsStorageKey, JSON.stringify({
      personality,
      language,
      voiceEnabled,
      autoSpeak,
      speechSpeed,
      voiceURI,
    }));
  }, [settingsStorageKey, personality, language, voiceEnabled, autoSpeak, speechSpeed, voiceURI]);

  async function sendMessage(rawMessage, includeAttachment = false) {
    const text = rawMessage.trim();
    const selectedAttachment = includeAttachment ? attachment : null;
    if ((!text && !selectedAttachment) || isTyping) return;
    const requestText = text || "Please analyze the attached file and explain its key points.";
    const displayText = selectedAttachment
      ? `${text || "Please analyze this attached file."}\n📎 ${selectedAttachment.name}`
      : text;
    const userMessage = { id: `${Date.now()}-user`, role: "student", text: displayText, time: new Date() };
    const conversation = [...messages, userMessage];
    setMessages(conversation);
    setInput("");
    setIsTyping(true);
    if (includeAttachment) setAttachment(null);

    const detected = detectLanguage(text || selectedAttachment?.text || requestText);
    const responseLanguage = language === "Auto" ? detected : language;
    const responseMood = detectMood(text, conversation, mood);
    const resolved = resolvePersonality(personality, text, conversation, mood);
    setDetectedLanguage(responseLanguage);
    setMood(responseMood);
    setActivePersonality(resolved);

    const lower = text.toLowerCase();
    let reply = getAdvisorReply(text || requestText, conversation);
    const candidateMemory = extractMemory(text);

    if (!selectedAttachment && /\b(forget|delete)\b.*\b(birthday|project|name|memory|memories)\b/i.test(lower)) {
      const matches = await searchMemories(lower.includes("birthday") ? "birthday" : lower.includes("project") ? "project" : "");
      if (matches.length) {
        await Promise.all(matches.map((item) => deleteMemory(item.id)));
        setMemories(await listMemories());
        reply = detectedLanguageForText(responseLanguage, "Saved memory deleted.");
      } else {
        reply = detectedLanguageForText(responseLanguage, "There is no matching saved memory.");
      }
    } else if (!selectedAttachment && !candidateMemory && (/\b(my|un|when|what|which)\b.*\b(birthday|project|name|remember)\b/i.test(lower) || /\bshow my saved memories|what do you remember about me\b/i.test(lower))) {
      const query = lower.includes("birthday") ? "birthday" : lower.includes("project") ? "project" : lower.includes("name") ? "name" : "";
      const matches = await searchMemories(query);
      if (matches.length) {
        reply = detectedLanguageForText(
          responseLanguage,
          matches.map((item) => `${item.key === "birthday" ? "Your birthday" : item.key === "projectName" ? "Your project name" : item.key}: ${item.value}`).join("; "),
        );
      } else {
        reply = detectedLanguageForText(responseLanguage, "I do not have that saved yet.");
      }
    } else {
      if (candidateMemory) setPendingMemory(candidateMemory);
      const memoryQuery = text || selectedAttachment?.text || selectedAttachment?.name || requestText;
      const relevantMemories = await getRelevantMemories(memoryQuery, 5);
      if (!selectedAttachment && hasPredefinedReply(text)) {
        reply = adaptDialogue(reply, resolved, responseLanguage, relevantMemories);
      } else {
        try {
          const aiResult = await requestAIChat({
            message: requestText,
            language: responseLanguage,
            personality: resolved,
            mood: responseMood,
            history: messages,
            memories: relevantMemories,
            attachment: selectedAttachment,
            csrfToken,
          });
          reply = aiResult.text;
        } catch (error) {
          if (error.status === 401) {
            onSessionExpired();
            reply = aiUnavailableReply(responseLanguage);
          } else {
            setNotice(error.message || "The configured AI provider could not complete this request.");
            reply = aiUnavailableReply(responseLanguage);
          }
        }
      }
    }

    timerRef.current = window.setTimeout(() => {
      setMessages((current) => [...current, { id: `${Date.now()}-advisor`, role: "advisor", text: reply, time: new Date() }]);
      setIsTyping(false);
      if (voiceEnabled && autoSpeak) {
        try {
          speakerRef.current.stop();
          speakerRef.current.speak(reply, {
            language: responseLanguage,
            locale: responseLanguage === "Tamil" ? "ta-IN" : "en-IN",
            rate: speechSpeed,
            voiceURI,
            onstart: () => setIsSpeaking(true),
            onend: () => setIsSpeaking(false),
            onerror: () => setIsSpeaking(false),
          });
          setIsSpeaking(true);
        } catch (error) {
          setNotice(error.message);
        }
      }
    }, 550);
  }

  function detectedLanguageForText(lang, text) {
    if (lang === "Tamil") {
      if (text === "Saved memory deleted.") return "சேமித்த நினைவகம் நீக்கப்பட்டது.";
      if (text === "There is no matching saved memory.") return "பொருந்தும் சேமித்த நினைவகம் இல்லை.";
      if (text === "I do not have that saved yet.") return "இதை நான் இன்னும் சேமிக்கவில்லை.";
      return text;
    }
    if (lang === "Tanglish") {
      if (text === "Saved memory deleted.") return "Saved memory-ah delete panniten da.";
      if (text === "There is no matching saved memory.") return "Match aagura saved memory onnum illa da.";
      if (text === "I do not have that saved yet.") return "Adhu naan innum save pannala da.";
      return text;
    }
    return text;
  }

  function clearConversation() {
    window.clearTimeout(timerRef.current);
    speakerRef.current.stop();
    setIsSpeaking(false);
    setMessages([{ ...initialMessage, id: `${Date.now()}-welcome`, time: new Date() }]);
    setInput("");
    setIsTyping(false);
    window.localStorage.removeItem(chatStorageKey);
  }

  function addTask(event) {
    event.preventDefault();
    const title = taskDraft.trim();
    if (!title) return;
    setTasks((current) => [{
      id: createItemId(),
      title,
      priority: taskPriority,
      done: false,
      createdAt: new Date().toISOString(),
    }, ...current]);
    setTaskDraft("");
    setTaskPriority("Medium");
  }

  function toggleTask(taskId) {
    setTasks((current) => current.map((task) =>
      task.id === taskId ? { ...task, done: !task.done, updatedAt: new Date().toISOString() } : task,
    ));
  }

  function deleteTask(taskId) {
    setTasks((current) => current.filter((task) => task.id !== taskId));
  }

  function addReminder(event) {
    event.preventDefault();
    const title = reminderDraft.trim();
    const date = new Date(reminderDate);
    if (!title || Number.isNaN(date.getTime())) return;
    setReminders((current) => [{
      id: createItemId(),
      title,
      at: date.toISOString(),
      createdAt: new Date().toISOString(),
    }, ...current].sort((a, b) => new Date(a.at) - new Date(b.at)));
    setReminderDraft("");
  }

  function deleteReminder(reminderId) {
    setReminders((current) => current.filter((reminder) => reminder.id !== reminderId));
  }

  function handleResearchSubmit(event) {
    event.preventDefault();
    const query = researchQuery.trim();
    if (!query) {
      setNotice("Enter a topic to search.");
      return;
    }
    const searchWindow = window.open(`https://www.google.com/search?q=${encodeURIComponent(query)}`, "_blank", "noopener,noreferrer");
    if (!searchWindow) setNotice("Your browser blocked the research tab.");
  }

  function handleDashboardAction(action) {
    if (action === "plan") {
      sendMessage("Help me plan my day.");
    } else if (action === "reminder") {
      setPlannerOpen(true);
    } else if (action === "research") {
      researchRef.current?.focus();
    } else if (action === "image") {
      setNotice("Image generation is not configured in this build.");
    }
  }

  function handleSubmit(event) {
    event.preventDefault();
    sendMessage(input, true);
  }

  function handleMicrophone() {
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Recognition) {
      setNotice("Microphone recognition is not supported");
      return;
    }
    const recognition = new Recognition();
    recognitionRef.current = recognition;
    recognition.lang = "en-IN";
    recognition.interimResults = true;
    recognition.onstart = () => setIsListening(true);
    recognition.onend = () => setIsListening(false);
    recognition.onresult = (event) => {
      let transcript = "";
      for (let index = 0; index < event.results.length; index += 1) {
        transcript += event.results[index][0].transcript;
      }
      setInput(transcript);
    };
    recognition.onerror = () => setIsListening(false);
    recognition.start();
  }

  function stopListening() {
    recognitionRef.current?.stop();
    setIsListening(false);
  }

  async function handleAttachment(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      setAttachment(await readAttachment(file));
      setNotice(`${file.name} is ready. It will be sent to the configured AI provider when you send your message; do not attach passwords or API keys.`);
    } catch (error) {
      setAttachment(null);
      setNotice(error.message || "The selected file could not be read.");
    }
  }

  async function confirmMemory() {
    if (!pendingMemory) return;
    const saved = await saveMemory(pendingMemory);
    setMemories(await listMemories());
    setPendingMemory(null);
    setNotice(`Memory saved: ${saved.value}`);
  }

  async function removeMemory(id) {
    await deleteMemory(id);
    setMemories(await listMemories());
  }

  async function handleMemoryExport() {
    const json = await exportMemories();
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "aids-ca-memory.json";
    anchor.click();
    URL.revokeObjectURL(url);
  }

  async function handleMemoryImport(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const count = await importMemories(await file.text());
      setMemories(await listMemories());
      setNotice(`Imported ${count} memories`);
    } catch (error) {
      setNotice(error.message);
    }
  }

  function speakLastResponse() {
    const last = [...messages].reverse().find((message) => message.role === "advisor");
    if (!last) return;
    try {
      speakerRef.current.stop();
      speakerRef.current.speak(last.text === "yennanga" ? "Hello! I'm ready to chat." : last.text, {
        language: detectedLanguage,
        locale: detectedLanguage === "Tamil" ? "ta-IN" : "en-IN",
        rate: speechSpeed,
        voiceURI,
        onstart: () => setIsSpeaking(true),
        onend: () => setIsSpeaking(false),
        onerror: () => setIsSpeaking(false),
      });
      setIsSpeaking(true);
    } catch (error) {
      setNotice(error.message);
    }
  }

  const navItems = [
    ["Chat", "chat"],
    ["Conversations", "history"],
    ["Tasks & Reminders", "tasks"],
    ["Memory", "layers"],
    ["Research", "globe"],
    ["Creative Studio", "sparkle"],
    ["Learning Hub", "book"],
    ["Files & Tools", "folder"],
    ["Settings", "settings"],
  ];
  const legacyNavItems = [["Insights", "insights"], ["Timetable", "calendar"], ["Resources", "resources"], ["About", "info"]];
  const pendingTasks = tasks.filter((task) => !task.done);
  const allUpcomingReminders = reminders
    .filter((reminder) => new Date(reminder.at).getTime() >= Date.now())
    .sort((left, right) => new Date(left.at) - new Date(right.at));
  const upcomingReminders = allUpcomingReminders.slice(0, 2);
  const displayName = user.name.split(/\s+/)[0] || "there";
  const currentHour = new Date().getHours();
  const greeting = currentHour < 12 ? "Good morning" : currentHour < 17 ? "Good afternoon" : "Good evening";

  function handleNavigation(label) {
    setActiveNav(label);
    setSidebarOpen(false);
    setAppLauncherOpen(false);
    if (label === "Tasks & Reminders") setPlannerOpen(true);
    else if (label === "Conversations") setConversationOpen(true);
    else if (label === "Memory") setMemoryOpen(true);
    else if (label === "Settings") setSettingsOpen(true);
    else if (label === "Research") {
      window.setTimeout(() => researchRef.current?.focus(), 0);
    } else if (label === "Files & Tools") {
      fileRef.current?.click();
    } else if (label === "Creative Studio" || label === "Learning Hub") {
      setNotice(`${label} tools are not configured yet.`);
    } else if (legacyNavItems.some(([legacyLabel]) => legacyLabel === label)) {
      setNotice(`${label} selected`);
    }
  }

  return (
    <main className={`app theme-${theme}`}>
      <button className="mobile-menu" type="button" aria-label="Toggle navigation" onClick={() => setSidebarOpen((open) => !open)}>☰</button>

      <aside className={`sidebar ${sidebarOpen ? "open" : ""}`}>
        <div className="brand">
          <div className="brand-mark" aria-hidden="true">∞</div>
          <div className="brand-copy">
            <strong>PERSONAL <b>BOT</b></strong>
            <small>Your Personal AI Companion</small>
          </div>
        </div>
        <nav aria-label="Main navigation">
          {navItems.map(([label, icon]) => (
            <button
              className={activeNav === label ? "active" : ""}
              key={label}
              type="button"
              onClick={() => handleNavigation(label)}
            >
              <Icon name={icon} size={19} /><span>{label}</span>
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="theme-toggle" role="group" aria-label="Theme">
            <button className={theme === "dark" ? "selected" : ""} type="button" aria-label="Dark theme" onClick={() => setTheme("dark")}><Icon name="moon" size={15} /></button>
            <button className={theme === "light" ? "selected" : ""} type="button" aria-label="Light theme" onClick={() => setTheme("light")}><Icon name="sun" size={15} /></button>
          </div>
          <button className="sidebar-profile" type="button" onClick={() => setSidebarProfileOpen((open) => !open)} aria-expanded={sidebarProfileOpen}>
            {user.picture ? <img src={user.picture} alt="" referrerPolicy="no-referrer" /> : <span className="profile-fallback">{user.name.slice(0, 1).toUpperCase()}</span>}
            <span className="sidebar-profile-copy"><strong>{user.name}</strong><small><i /> Google Account</small></span>
            <span className="profile-chevron">›</span>
          </button>
        </div>
        {sidebarProfileOpen && (
          <div className="account-menu sidebar-account-menu">
            <strong>{user.name}</strong>
            <span>{user.email}</span>
            <button type="button" onClick={clearConversation}>Clear chat</button>
            <button type="button" onClick={onLogout}>Log out</button>
          </div>
        )}
      </aside>

      <section className="main-workspace">
        <header className="top-header">
          <div className="welcome-heading">
            <span className="header-slash">/</span>
            <div>
              <h1>{greeting}, {displayName} <span>👋</span></h1>
              <p>How can I assist you today?</p>
            </div>
          </div>
          <div className="header-actions">
            <label className="personality-control">
              <Icon name="sparkle" size={16} />
              <span>{personality === "Auto" ? "Automatic" : activePersonality}</span>
              <select value={personality} onChange={(event) => setPersonality(event.target.value)} aria-label="Personality mode">
                {PERSONALITIES.map((mode) => <option key={mode}>{mode}</option>)}
              </select>
            </label>
            <span className="online"><i /> Online</span>
            <button type="button" aria-label={isListening ? "Stop voice input" : "Start voice input"} onClick={isListening ? stopListening : handleMicrophone}><Icon name="mic" size={19} /></button>
            <button type="button" aria-label="Notifications" onClick={() => setNotice("You’re all caught up")}><Icon name="bell" size={19} /><i /></button>
            <div className="launcher-wrap">
              <button type="button" aria-label="Open app shortcuts" aria-expanded={appLauncherOpen} onClick={() => setAppLauncherOpen((open) => !open)}><Icon name="grid" size={19} /></button>
              {appLauncherOpen && (
                <div className="app-launcher">
                  <strong>Quick access</strong>
                  {legacyNavItems.map(([label, icon]) => (
                    <button key={label} type="button" onClick={() => handleNavigation(label)}><Icon name={icon} size={16} />{label}</button>
                  ))}
                  <strong>Starter prompts</strong>
                  {quickActions.map((action) => (
                    <button key={action.label} type="button" onClick={() => { setAppLauncherOpen(false); sendMessage(action.message); }}>
                      <Icon name={action.icon} size={16} />{action.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div className="account-menu-wrap">
              <button
                className="account-button"
                type="button"
                aria-label="Open profile menu"
                aria-expanded={profileOpen}
                onClick={() => setProfileOpen((open) => !open)}
              >
                {user.picture
                  ? <img src={user.picture} alt="" referrerPolicy="no-referrer" />
                  : <span className="profile-fallback">{user.name.slice(0, 1).toUpperCase()}</span>}
              </button>
              {profileOpen && (
                <div className="account-menu">
                  <strong>{user.name}</strong>
                  <span>{user.email}</span>
                  <button type="button" onClick={clearConversation}>Clear chat</button>
                  <button type="button" onClick={onLogout}>Log out</button>
                </div>
              )}
            </div>
          </div>
        </header>

        <div className="content-grid">
          <section className="chat-column" aria-label="Chat">
            <div className="message-list" aria-live="polite">
              {messages.map((message) => (
                <article className={`message-row ${message.role}`} key={message.id}>
                  {message.role === "advisor" && (
                    <div className="assistant-avatar" aria-hidden="true">P</div>
                  )}
                  <div className="message-wrap">
                    {message.role === "advisor" && <div className="sender-name">PERSONAL BOT</div>}
                    <div className="message-bubble">
                      {message.text === "yennanga" ? "Hello! I'm ready to chat." : message.text}
                      {message.role === "advisor" && (
                        <div className="delivery">{formatTime(message.time)} <span>✓</span></div>
                      )}
                      {message.role === "student" && (
                        <div className="delivery student-time">{formatTime(message.time)} <span>✓✓</span></div>
                      )}
                    </div>
                  </div>
                  {message.role === "student" && (
                    <div className="student-avatar" aria-hidden="true">
                      {user.picture ? <img src={user.picture} alt="" referrerPolicy="no-referrer" /> : <Icon name="user" size={18} />}
                    </div>
                  )}
                </article>
              ))}
              {isTyping && (
                <article className="message-row advisor">
                  <div className="assistant-avatar">P</div>
                  <div className="typing-bubble"><i /><i /><i /></div>
                </article>
              )}
              <div className="context-status">
                <span>Mood: {mood}</span>
                <span>Language: {detectedLanguage}</span>
                {isSpeaking && <span className="speaking-status">Speaking</span>}
                {isListening && <span className="speaking-status">Listening</span>}
              </div>
              {pendingMemory && (
                <div className="memory-confirmation" role="alert">
                  <div>
                    <strong>Save this memory?</strong>
                    <span>{pendingMemory.category}: {pendingMemory.value}</span>
                  </div>
                  <button type="button" onClick={confirmMemory}>Save</button>
                  <button type="button" onClick={() => setPendingMemory(null)}>Ignore</button>
                </div>
              )}
              <div ref={endRef} />
            </div>

            <div className="quick-actions" aria-label="Quick actions">
              {dashboardActions.map((action) => (
                <button key={action.label} type="button" disabled={isTyping} onClick={() => handleDashboardAction(action.action)}>
                  <Icon name={action.icon} size={17} /><span>{action.label}</span>
                </button>
              ))}
            </div>

            <form className="chat-composer" onSubmit={handleSubmit}>
              <input
                ref={fileRef}
                className="visually-hidden"
                type="file"
                accept="text/*,application/json,application/pdf,image/png,image/jpeg,image/webp,image/gif,.md,.csv,.tsv,.xml,.html,.css,.js,.jsx,.mjs,.cjs,.ts,.tsx,.py,.ipynb,.java,.c,.cc,.cpp,.h,.hpp,.cs,.go,.rs,.php,.rb,.swift,.kt,.kts,.sql,.sh,.ps1,.yml,.yaml,.toml,.ini,.log,.r,.scala,.lua,.dart,.vue,.svelte,.graphql,.proto,.pl,.pm,.ex,.exs,.erl,.hrl,.hs,.lhs,.clj,.cljs,.groovy,.gradle,.tf,.hcl"
                onChange={handleAttachment}
              />
              <button type="button" aria-label="Attach a file" onClick={() => fileRef.current?.click()}><Icon name="paperclip" size={20} /></button>
              <button type="button" aria-label="Attach an image" onClick={() => fileRef.current?.click()}><Icon name="image" size={19} /></button>
              {attachment && (
                <div className="attachment-chip" title={attachment.name}>
                  <Icon name={attachment.kind === "image" ? "image" : "paperclip"} size={14} />
                  <span>{attachment.name}{attachment.truncated ? " (partial)" : ""}</span>
                  <button type="button" aria-label="Remove attachment" onClick={() => setAttachment(null)}>×</button>
                </div>
              )}
              <input
                id="chat-input"
                autoComplete="off"
                value={input}
                onChange={(event) => setInput(event.target.value)}
                placeholder={attachment ? `Ask about ${attachment.name}...` : "Message Personal Bot..."}
                aria-label="Message Personal Bot"
              />
              <button className={isListening ? "listening" : ""} type="button" aria-label={isListening ? "Stop listening" : "Use microphone"} onClick={isListening ? stopListening : handleMicrophone}><Icon name="mic" size={20} /></button>
              <button className="send-button" type="submit" disabled={(!input.trim() && !attachment) || isTyping} aria-label="Send message"><Icon name="send" size={20} /></button>
            </form>
          </section>

          <div className="right-rail">
            <section className="mascot-panel" aria-label="Personal Bot AI orb">
              <Canvas
                dpr={[1, 1.5]}
                gl={{ antialias: true, alpha: true }}
                camera={{ position: [0, 0.05, 5.1], fov: 38 }}
              >
                <ambientLight intensity={0.55} />
                <directionalLight position={[2, 3, 4]} intensity={1.1} color="#ffdce2" />
                <pointLight position={[-2, 1, 2]} intensity={1.4} color="#ff1838" />
                <PersonalBotOrb />
              </Canvas>
              <div className="mascot-copy">
                <strong>PERSONAL <b>BOT</b></strong>
                <span>Your AI Companion</span>
                <button className={`orb-status ${isListening ? "is-listening" : ""}`} type="button" onClick={isListening ? stopListening : handleMicrophone}>
                  <i />{isListening ? "Listening..." : "Ready to listen"}<Icon name="mic" size={17} />
                </button>
              </div>
              <div className="mascot-floor" aria-hidden="true" />
            </section>

            <div className="dashboard-cards">
              <section className="dashboard-card task-card" aria-label="Tasks">
                <header className="dashboard-card-heading">
                  <div className="dashboard-card-icon"><Icon name="tasks" size={20} /></div>
                  <div><h2>Tasks</h2><p>{pendingTasks.length} Pending</p></div>
                  <button className="card-open" type="button" aria-label="Open tasks" onClick={() => setPlannerOpen(true)}>›</button>
                </header>
                <div className="dashboard-card-list">
                  {[...pendingTasks, ...tasks.filter((task) => task.done)].slice(0, 3).map((task) => (
                    <label className={`task-preview ${task.done ? "is-done" : ""}`} key={task.id}>
                      <input type="checkbox" checked={task.done} onChange={() => toggleTask(task.id)} aria-label={`${task.done ? "Reopen" : "Complete"} ${task.title}`} />
                      <span>{task.title}</span>
                      <em className={`priority-${task.priority.toLowerCase()}`}>{task.priority}</em>
                    </label>
                  ))}
                  {!tasks.length && <p className="card-empty">No tasks yet. Add one to get started.</p>}
                </div>
                <button className="card-add" type="button" onClick={() => setPlannerOpen(true)}>+ Add a task</button>
              </section>

              <section className="dashboard-card reminder-card" aria-label="Reminders">
                <header className="dashboard-card-heading">
                  <div className="dashboard-card-icon"><Icon name="bell" size={19} /></div>
                  <div><h2>Reminders</h2><p>{allUpcomingReminders.length} Upcoming</p></div>
                  <button className="card-open" type="button" aria-label="Open reminders" onClick={() => setPlannerOpen(true)}>›</button>
                </header>
                <div className="dashboard-card-list">
                  {upcomingReminders.map((reminder) => (
                    <button className="reminder-preview" type="button" key={reminder.id} onClick={() => setPlannerOpen(true)}>
                      <span className="reminder-mini-icon"><Icon name="calendar" size={16} /></span>
                      <span><strong>{reminder.title}</strong><small>{formatReminderDate(reminder.at)}</small></span>
                    </button>
                  ))}
                  {!upcomingReminders.length && <p className="card-empty">No upcoming reminders.</p>}
                </div>
                <button className="card-add" type="button" onClick={() => setPlannerOpen(true)}>+ Add a reminder</button>
              </section>

              <section className="dashboard-card memory-card" aria-label="Saved memory">
                <header className="dashboard-card-heading">
                  <div className="dashboard-card-icon"><Icon name="layers" size={20} /></div>
                  <div><h2>Memory</h2><p>{memories.length} {memories.length === 1 ? "Item" : "Items"}</p></div>
                  <button className="card-open" type="button" aria-label="Open saved memories" onClick={() => setMemoryOpen(true)}>›</button>
                </header>
                <div className="memory-preview-list">
                  {memories.slice(0, 3).map((memory) => (
                    <button type="button" key={memory.id} onClick={() => setMemoryOpen(true)}>
                      <Icon name={memory.key === "goal" ? "target" : memory.key === "birthday" ? "calendar" : "heart"} size={15} />
                      <span>{memory.key === "goal" ? "Goal" : memory.key === "birthday" ? "Birthday" : memory.category}: {memory.value}</span>
                    </button>
                  ))}
                  {!memories.length && <p className="card-empty">Saved details will appear here.</p>}
                </div>
                <button className="card-add" type="button" onClick={() => setMemoryOpen(true)}>View memory</button>
              </section>

              <section className="dashboard-card research-card" aria-label="Web research">
                <header className="dashboard-card-heading">
                  <div className="dashboard-card-icon"><Icon name="globe" size={20} /></div>
                  <div><h2>Research</h2><p>Quick Search</p></div>
                </header>
                <form className="research-search" onSubmit={handleResearchSubmit}>
                  <input
                    ref={researchRef}
                    value={researchQuery}
                    onChange={(event) => setResearchQuery(event.target.value)}
                    placeholder="Ask or search anything..."
                    aria-label="Search the web"
                  />
                  <button type="submit" aria-label="Search the web"><Icon name="search" size={17} /></button>
                </form>
                <div className="research-topics">
                  {["News", "Tech", "Study", "Travel"].map((topic) => (
                    <button key={topic} type="button" onClick={() => {
                      setResearchQuery(topic);
                      const searchWindow = window.open(`https://www.google.com/search?q=${encodeURIComponent(topic)}`, "_blank", "noopener,noreferrer");
                      if (!searchWindow) setNotice("Your browser blocked the research tab.");
                    }}>{topic}</button>
                  ))}
                </div>
              </section>
            </div>
          </div>
        </div>
      </section>

      {plannerOpen && (
        <aside className="feature-drawer planner-drawer" aria-label="Tasks and reminders">
          <header>
            <div><strong>Tasks & Reminders</strong><small>Saved on this device for your account.</small></div>
            <button type="button" aria-label="Close tasks and reminders" onClick={() => setPlannerOpen(false)}>×</button>
          </header>
          <section className="planner-section">
            <div className="planner-section-heading"><strong>Tasks</strong><span>{pendingTasks.length} pending</span></div>
            <form className="planner-form task-form" onSubmit={addTask}>
              <input value={taskDraft} onChange={(event) => setTaskDraft(event.target.value)} placeholder="Add a task..." aria-label="New task" maxLength={160} required />
              <select value={taskPriority} onChange={(event) => setTaskPriority(event.target.value)} aria-label="Task priority">
                <option>Low</option><option>Medium</option><option>High</option>
              </select>
              <button type="submit">Add</button>
            </form>
            <div className="planner-list">
              {tasks.map((task) => (
                <div className={`planner-item ${task.done ? "is-done" : ""}`} key={task.id}>
                  <input type="checkbox" checked={task.done} onChange={() => toggleTask(task.id)} aria-label={`${task.done ? "Reopen" : "Complete"} ${task.title}`} />
                  <span>{task.title}<small>{task.priority} priority</small></span>
                  <button type="button" aria-label={`Delete ${task.title}`} onClick={() => deleteTask(task.id)}><Icon name="trash" size={16} /></button>
                </div>
              ))}
              {!tasks.length && <p className="planner-empty">No tasks yet.</p>}
            </div>
          </section>
          <section className="planner-section">
            <div className="planner-section-heading"><strong>Reminders</strong><span>{allUpcomingReminders.length} upcoming</span></div>
            <form className="planner-form reminder-form" onSubmit={addReminder}>
              <input value={reminderDraft} onChange={(event) => setReminderDraft(event.target.value)} placeholder="Reminder title..." aria-label="Reminder title" maxLength={160} required />
              <input type="datetime-local" value={reminderDate} onChange={(event) => setReminderDate(event.target.value)} aria-label="Reminder date and time" required />
              <button type="submit">Add reminder</button>
            </form>
            <div className="planner-list">
              {reminders.map((reminder) => (
                <div className="planner-item" key={reminder.id}>
                  <span className="planner-reminder-icon"><Icon name="bell" size={16} /></span>
                  <span>{reminder.title}<small>{formatReminderDate(reminder.at)}</small></span>
                  <button type="button" aria-label={`Delete reminder ${reminder.title}`} onClick={() => deleteReminder(reminder.id)}><Icon name="trash" size={16} /></button>
                </div>
              ))}
              {!reminders.length && <p className="planner-empty">No reminders yet.</p>}
            </div>
          </section>
        </aside>
      )}

      {conversationOpen && (
        <aside className="feature-drawer conversation-drawer" aria-label="Conversation history">
          <header>
            <div><strong>Conversation</strong><small>{messages.length} messages in this chat</small></div>
            <button type="button" aria-label="Close conversation history" onClick={() => setConversationOpen(false)}>×</button>
          </header>
          <p className="memory-privacy">Your conversation is stored in this browser under your signed-in account.</p>
          <div className="conversation-history">
            {messages.slice(-20).reverse().map((message) => (
              <article className={`history-item ${message.role}`} key={message.id}>
                <div><strong>{message.role === "student" ? "You" : "Personal Bot"}</strong><time>{formatTime(message.time)}</time></div>
                <p>{message.text}</p>
              </article>
            ))}
          </div>
          <div className="conversation-actions">
            <button type="button" className="danger" onClick={() => { clearConversation(); setConversationOpen(false); }}>Clear conversation</button>
          </div>
        </aside>
      )}

      {settingsOpen && (
        <aside className="feature-drawer settings-drawer" aria-label="AI and voice settings">
          <header>
            <strong>AI & Voice</strong>
            <button type="button" aria-label="Close settings" onClick={() => setSettingsOpen(false)}>×</button>
          </header>
          <div className="drawer-section">
            <label>
              <span>Personality</span>
              <select value={personality} onChange={(event) => setPersonality(event.target.value)}>
                {PERSONALITIES.map((mode) => <option key={mode}>{mode}</option>)}
              </select>
            </label>
            <label>
              <span>Response language</span>
              <select value={language} onChange={(event) => setLanguage(event.target.value)}>
                <option>Auto</option>
                <option>Tamil</option>
                <option>English</option>
                <option>Tanglish</option>
              </select>
            </label>
          </div>
          <div className="drawer-section">
            <label className="toggle-row"><span>Voice mode</span><input type="checkbox" checked={voiceEnabled} onChange={(event) => setVoiceEnabled(event.target.checked)} /></label>
            <label className="toggle-row"><span>Auto speak</span><input type="checkbox" checked={autoSpeak} onChange={(event) => setAutoSpeak(event.target.checked)} /></label>
            <label>
              <span>Speed: {speechSpeed.toFixed(1)}x</span>
              <input type="range" min="0.7" max="1.4" step="0.1" value={speechSpeed} onChange={(event) => setSpeechSpeed(Number(event.target.value))} />
            </label>
            <label>
              <span>Voice</span>
              <select value={voiceURI} onChange={(event) => setVoiceURI(event.target.value)}>
                <option value="">Browser default</option>
                {voices.map((voice) => <option key={voice.voiceURI} value={voice.voiceURI}>{voice.name} ({voice.lang})</option>)}
              </select>
            </label>
          </div>
          <div className="voice-buttons">
            <button type="button" onClick={speakLastResponse}><Icon name="volume" size={18} /> Play</button>
            <button type="button" onClick={() => speakerRef.current.pause()}><span>Ⅱ</span> Pause</button>
            <button type="button" onClick={() => speakerRef.current.resume()}><span>▶</span> Resume</button>
            <button type="button" onClick={() => { speakerRef.current.stop(); setIsSpeaking(false); }}><Icon name="stop" size={18} /> Stop</button>
            <button type="button" onClick={speakLastResponse}><Icon name="replay" size={18} /> Replay</button>
          </div>
          <p className="provider-note">
            AI provider: {aiProviderStatus.configured
              ? `${aiProviderStatus.provider}${aiProviderStatus.model ? ` (${aiProviderStatus.model})` : ""}`
              : "not configured"}.
            {aiProviderStatus.configured
              ? " Open-ended study and coding requests use this provider."
              : " Only built-in dialogue replies are available until the server provider is configured."}
            {" "}Browser speech synthesis remains available as the voice fallback.
          </p>
        </aside>
      )}

      {memoryOpen && (
        <aside className="feature-drawer memory-drawer" aria-label="Long-term local memory">
          <header>
            <strong>Saved Memories</strong>
            <button type="button" aria-label="Close memories" onClick={() => setMemoryOpen(false)}>×</button>
          </header>
          <p className="memory-privacy">Stored locally in this browser. Memories do not sync to other devices or browser profiles.</p>
          <input
            className="memory-search"
            value={memorySearch}
            onChange={(event) => setMemorySearch(event.target.value)}
            placeholder="Search memories..."
            aria-label="Search memories"
          />
          <div className="memory-list">
            {memories
              .filter((item) => `${item.category} ${item.key} ${item.value}`.toLowerCase().includes(memorySearch.toLowerCase()))
              .map((item) => (
                <article key={item.id}>
                  <div><span>{item.category}</span><strong>{item.value}</strong></div>
                  <div className="memory-actions">
                    <button type="button" onClick={async () => {
                      const value = window.prompt("Edit memory", item.value);
                      if (value?.trim()) {
                        await updateMemory(item.id, { value: value.trim() });
                        setMemories(await listMemories());
                      }
                    }}>Edit</button>
                    <button type="button" onClick={() => removeMemory(item.id)}>Delete</button>
                  </div>
                </article>
              ))}
            {!memories.length && <p className="empty-memory">No saved memories yet.</p>}
          </div>
          <div className="memory-actions-bottom">
            <button type="button" onClick={handleMemoryExport}>Export</button>
            <label>Import<input type="file" accept=".json,application/json" onChange={handleMemoryImport} /></label>
            <button type="button" className="danger" onClick={async () => { await clearMemories(); setMemories([]); setNotice("All local memories cleared"); }}>Clear all</button>
          </div>
        </aside>
      )}

      {notice && <button className="notice" type="button" onClick={() => setNotice("")}>{notice}</button>}
    </main>
  );
}

function LoginPage({ googleConfigured, initialError, retrySession }) {
  const [loading, setLoading] = useState(false);

  function startGoogleLogin() {
    if (!googleConfigured) return;
    setLoading(true);
    window.location.assign("/api/auth/google");
  }

  return (
    <main className="login-screen">
      <div className="login-light login-light-one" />
      <div className="login-light login-light-two" />
      <section className="login-card" aria-labelledby="login-title">
        <div className="login-logo">
          <span className="login-logo-mark">P</span>
          <span>PERSONAL <b>BOT</b></span>
        </div>
        <div className="login-orbit" aria-hidden="true"><i /><i /><i /></div>
        <div className="login-copy">
          <span className="login-eyebrow"><i /> PRIVATE · PERSONAL · YOURS</span>
          <h1 id="login-title">Your AI, <span>your space.</span></h1>
          <p>Your Personal AI Companion.</p>
        </div>
        <button
          className="google-login"
          type="button"
          onClick={startGoogleLogin}
          disabled={!googleConfigured || loading}
        >
          {loading
            ? <span className="login-spinner" aria-hidden="true" />
            : <svg className="google-mark" viewBox="0 0 48 48" aria-hidden="true">
                <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" transform="translate(0 3)" />
                <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.73 7.18l7.62 5.91c4.45-4.1 7.15-10.14 7.15-17.56z" transform="translate(0 0)" />
                <path fill="#FBBC05" d="M10.53 28.59A14.4 14.4 0 0 1 9.75 24c0-1.59.27-3.13.76-4.59l-7.98-6.19A23.9 23.9 0 0 0 0 24c0 3.87.93 7.54 2.56 10.78l7.97-6.19z" />
                <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.9-5.8l-7.62-5.91c-2.12 1.42-4.84 2.26-8.28 2.26-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
              </svg>}
          <span>{loading ? "Connecting to Google…" : "Continue with Google"}</span>
          {!loading && <span className="google-arrow" aria-hidden="true">→</span>}
        </button>
        {initialError && <p className="login-error" role="alert">{initialError}</p>}
        {googleConfigured === false && (
          <p className="login-configuration">
            Google Sign-In is not configured yet. Add the Google OAuth settings to the server environment.
          </p>
        )}
        {googleConfigured === null && (
          <p className="login-configuration">
            Authentication server is unavailable. Reconnect and retry before signing in.
          </p>
        )}
        {retrySession && (
          <button className="retry-session" type="button" onClick={retrySession}>Retry connection</button>
        )}
        <div className="login-security">
          <span className="security-lock">⌑</span>
          <span>Secure sign-in · Your conversations stay private</span>
        </div>
        <p className="login-terms">Only Google sign-in is available. Signing in continues to the existing chatbot.</p>
      </section>
      <footer className="login-footer"><span>PERSONAL BOT</span><i /> Your Personal AI Companion</footer>
    </main>
  );
}

function App() {
  const [authStatus, setAuthStatus] = useState("checking");
  const [user, setUser] = useState(null);
  const [csrfToken, setCsrfToken] = useState("");
  const [expiresAt, setExpiresAt] = useState(null);
  const [googleConfigured, setGoogleConfigured] = useState(null);
  const [authError, setAuthError] = useState("");

  const checkSession = useCallback(async () => {
    setAuthStatus("checking");
    try {
      const response = await fetch("/api/auth/session", { credentials: "same-origin" });
      if (!response.ok) throw new Error("Unable to validate your login session.");
      const data = await response.json();
      setGoogleConfigured(data.googleConfigured === true);
      setCsrfToken(data.csrfToken || "");
      setUser(data.authenticated ? data.user : null);
      setExpiresAt(data.authenticated ? data.expiresAt : null);
      setAuthStatus(data.authenticated ? "authenticated" : "unauthenticated");
    } catch {
      setAuthError("Could not reach the authentication server. Check your connection and try again.");
      setAuthStatus("error");
    }
  }, []);

  useEffect(() => {
    const url = new URL(window.location.href);
    const providerError = url.searchParams.get("authError");
    if (providerError) {
      setAuthError(providerError);
      url.searchParams.delete("authError");
      window.history.replaceState({}, "", `${url.pathname}${url.search}${url.hash}`);
    }
    checkSession();
  }, []);

  useEffect(() => {
    if (authStatus !== "authenticated" || !Number.isFinite(expiresAt)) return undefined;
    const timer = window.setTimeout(checkSession, Math.max(0, expiresAt - Date.now()));
    return () => window.clearTimeout(timer);
  }, [authStatus, expiresAt, checkSession]);

  async function logout() {
    if (!window.confirm("Log out of PERSONAL BOT?")) return;
    try {
      const response = await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "same-origin",
        headers: { "X-CSRF-Token": csrfToken },
      });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error || "Logout failed. Please try again.");
      }
      setUser(null);
      setCsrfToken("");
      setAuthError("");
      setAuthStatus("unauthenticated");
    } catch (error) {
      setAuthError(error.message);
    }
  }

  if (authStatus === "checking") {
    return <main className="auth-loading"><span className="login-spinner" /><p>Checking your secure session…</p></main>;
  }
  if (authStatus === "authenticated" && user) {
    return     <Dashboard key={user.sub} user={user} csrfToken={csrfToken} onLogout={logout} onSessionExpired={checkSession} />;
  }
  return (
    <LoginPage
      googleConfigured={googleConfigured}
      initialError={authError || (authStatus === "error" ? "Authentication is temporarily unavailable." : "")}
      retrySession={authStatus === "error" ? () => {
        setAuthError("");
        checkSession();
      } : null}
    />
  );
}

export default App;
