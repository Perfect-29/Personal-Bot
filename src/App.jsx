import { useEffect, useMemo, useRef, useState } from "react";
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
  updateMemory,
} from "./memoryService.js";
import { createBrowserSpeaker, getBrowserVoices } from "./voiceEngine.js";
import { requestAIChat } from "./aiProvider.js";

const quickActions = [
  { label: "Today's Classes", icon: "calendar", message: "What happened?" },
  { label: "Study Plan", icon: "book", message: "Time management!" },
  { label: "Project Ideas", icon: "target", message: "I made a mistake." },
  { label: "Exam Tips", icon: "bulb", message: "I came late to class." },
];

const initialMessage = {
  id: "welcome",
  role: "advisor",
  text: "Hello! I'm your AIDS Class Advisor. How can I help you today?",
  time: new Date(),
};

function Icon({ name, size = 20 }) {
  const paths = {
    chat: <><path d="M4 5h16v11H9l-5 4v-4H4z" /><path d="M8 9h8M8 12h5" /></>,
    insights: <><path d="M4 20V10M9 20V5M14 20v-7M19 20V3" /><path d="M2 20h20" /></>,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M7 3v4M17 3v4M3 10h18M7 14h3M14 14h3M7 17h3" /></>,
    book: <><path d="M3 5c4-1 7 0 9 2v13c-2-2-5-3-9-2zM12 7c2-2 5-3 9-2v13c-4-1-7 0-9 2z" /></>,
    resources: <><path d="m12 3 9 5-9 5-9-5z" /><path d="m3 12 9 5 9-5M3 16l9 5 9-5" /></>,
    info: <><circle cx="12" cy="12" r="9" /><path d="M12 11v6M12 7v.5" /></>,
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

function formatTime(date) {
  return new Intl.DateTimeFormat([], { hour: "numeric", minute: "2-digit" }).format(date);
}

function App() {
  const [messages, setMessages] = useState(() => {
    try {
      const saved = window.localStorage.getItem("aids-ca-chat");
      if (saved) return JSON.parse(saved).map((message) => ({ ...message, time: new Date(message.time) }));
    } catch {}
    return [initialMessage];
  });
  const [input, setInput] = useState("");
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
  const [aiProviderStatus, setAiProviderStatus] = useState({ configured: false, provider: "not configured" });
  const endRef = useRef(null);
  const timerRef = useRef(null);
  const fileRef = useRef(null);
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
    window.localStorage.setItem("aids-ca-chat", JSON.stringify(messages));
  }, [messages]);

  useEffect(() => {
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
  }, []);

  useEffect(() => {
    const saved = JSON.parse(window.localStorage.getItem("aids-ca-settings") || "{}");
    if (saved.personality) setPersonality(saved.personality);
    if (saved.language) setLanguage(saved.language);
    if (saved.voiceEnabled !== undefined) setVoiceEnabled(saved.voiceEnabled);
    if (saved.autoSpeak !== undefined) setAutoSpeak(saved.autoSpeak);
    if (saved.speechSpeed) setSpeechSpeed(saved.speechSpeed);
    if (saved.voiceURI) setVoiceURI(saved.voiceURI);
  }, []);

  useEffect(() => {
    window.localStorage.setItem("aids-ca-settings", JSON.stringify({
      personality,
      language,
      voiceEnabled,
      autoSpeak,
      speechSpeed,
      voiceURI,
    }));
  }, [personality, language, voiceEnabled, autoSpeak, speechSpeed, voiceURI]);

  async function sendMessage(rawMessage) {
    const text = rawMessage.trim();
    if (!text || isTyping) return;
    const userMessage = { id: `${Date.now()}-user`, role: "student", text, time: new Date() };
    const conversation = [...messages, userMessage];
    setMessages(conversation);
    setInput("");
    setIsTyping(true);

    const detected = detectLanguage(text);
    const responseLanguage = language === "Auto" ? detected : language;
    const responseMood = detectMood(text, conversation, mood);
    const resolved = resolvePersonality(personality, text, conversation, mood);
    setDetectedLanguage(responseLanguage);
    setMood(responseMood);
    setActivePersonality(resolved);

    const lower = text.toLowerCase();
    let reply = getAdvisorReply(text, conversation);
    const candidateMemory = extractMemory(text);

    if (/\b(forget|delete)\b.*\b(birthday|project|name|memory|memories)\b/i.test(lower)) {
      const matches = await searchMemories(lower.includes("birthday") ? "birthday" : lower.includes("project") ? "project" : "");
      if (matches.length) {
        await Promise.all(matches.map((item) => deleteMemory(item.id)));
        setMemories(await listMemories());
        reply = detectedLanguageForText(responseLanguage, "Saved memory deleted.");
      } else {
        reply = detectedLanguageForText(responseLanguage, "There is no matching saved memory.");
      }
    } else if (!candidateMemory && (/\b(my|un|when|what|which)\b.*\b(birthday|project|name|remember)\b/i.test(lower) || /\bshow my saved memories|what do you remember about me\b/i.test(lower))) {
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
      const relevantMemories = await getRelevantMemories(text, 5);
      if (hasPredefinedReply(text)) {
        reply = adaptDialogue(reply, resolved, responseLanguage, relevantMemories);
      } else {
        try {
          const aiResult = await requestAIChat({
            message: text,
            language: responseLanguage,
            personality: resolved,
            mood: responseMood,
            history: conversation,
            memories: relevantMemories,
          });
          reply = aiResult.text;
        } catch {
          reply = adaptDialogue(reply, resolved, responseLanguage, relevantMemories);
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
    window.localStorage.removeItem("aids-ca-chat");
  }

  function handleSubmit(event) {
    event.preventDefault();
    sendMessage(input);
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

  function handleAttachment(event) {
    const file = event.target.files?.[0];
    if (file) setNotice(`Attached: ${file.name}`);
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
    ["Chat", "chat"], ["Insights", "insights"], ["Timetable", "calendar"],
    ["Resources", "resources"], ["About", "info"],
  ];

  return (
    <main className={`app theme-${theme}`}>
      <button className="mobile-menu" type="button" aria-label="Toggle navigation" onClick={() => setSidebarOpen((open) => !open)}>☰</button>

      <aside className={`sidebar ${sidebarOpen ? "open" : ""}`}>
        <div className="brand">
          <div className="brand-seal">
            <span>🎓</span>
          </div>
          <div className="brand-copy">
            <strong>AIDS <b>CA</b></strong>
            <small>Class Advisor</small>
          </div>
        </div>
        <nav aria-label="Main navigation">
          {navItems.map(([label, icon]) => (
            <button
              className={activeNav === label ? "active" : ""}
              key={label}
              type="button"
              onClick={() => {
                setActiveNav(label);
                setSidebarOpen(false);
                if (label !== "Chat") setNotice(`${label} selected`);
              }}
            >
              <Icon name={icon} size={22} /><span>{label}</span>
            </button>
          ))}
        </nav>
        <div className="theme-toggle" role="group" aria-label="Theme">
          <button className={theme === "dark" ? "selected" : ""} type="button" aria-label="Dark theme" onClick={() => setTheme("dark")}><Icon name="moon" size={17} /></button>
          <button className={theme === "light" ? "selected" : ""} type="button" aria-label="Light theme" onClick={() => setTheme("light")}><Icon name="sun" size={17} /></button>
        </div>
      </aside>

      <section className="main-workspace">
        <header className="top-header">
          <div>
            <h1>AIDS CA <b>- Your Class Advisor</b></h1>
            <p>Your Smart Class Advisor for the 2024 – 2028 Batch</p>
          </div>
          <div className="header-actions">
            <label className="personality-control">
              <span>{activePersonality}</span>
              <select value={personality} onChange={(event) => setPersonality(event.target.value)} aria-label="Personality mode">
                {PERSONALITIES.map((mode) => <option key={mode}>{mode}</option>)}
              </select>
            </label>
            <span className="online"><i /> Online</span>
            <button type="button" aria-label="Voice and AI settings" onClick={() => setSettingsOpen(true)}><Icon name="sliders" size={20} /></button>
            <button type="button" aria-label="Saved memories" onClick={() => setMemoryOpen(true)}><Icon name="memory" size={20} /></button>
            <button type="button" aria-label="Notifications" onClick={() => setNotice("You’re all caught up")}><Icon name="bell" size={20} /><i /></button>
            <button type="button" aria-label="Clear chat" onClick={clearConversation}><Icon name="user" size={20} /></button>
          </div>
        </header>

        <div className="content-grid">
          <section className="chat-column" aria-label="Chat">
            <div className="message-list" aria-live="polite">
              {messages.map((message) => (
                <article className={`message-row ${message.role}`} key={message.id}>
                  {message.role === "advisor" && (
                    <div className="assistant-avatar" aria-hidden="true">CA</div>
                  )}
                  <div className="message-wrap">
                    {message.role === "advisor" && <div className="sender-name">AIDS CA</div>}
                    <div className="message-bubble">
                      {message.text === "yennanga" ? "Hello! I'm ready to chat." : message.text}
                      {message.role === "advisor" && (
                        <div className="delivery">7:30 PM <span>✓✓</span></div>
                      )}
                      {message.role === "student" && (
                        <div className="delivery student-time">{formatTime(message.time)} <span>✓✓</span></div>
                      )}
                    </div>
                  </div>
                </article>
              ))}
              {isTyping && (
                <article className="message-row advisor">
                  <div className="assistant-avatar">CA</div>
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
              {quickActions.map((action) => (
                <button key={action.label} type="button" disabled={isTyping} onClick={() => sendMessage(action.message)}>
                  <Icon name={action.icon} size={20} /><span>{action.label}</span>
                </button>
              ))}
            </div>

            <form className="chat-composer" onSubmit={handleSubmit}>
              <input ref={fileRef} className="visually-hidden" type="file" onChange={handleAttachment} />
              <button type="button" aria-label="Attach a file" onClick={() => fileRef.current?.click()}><Icon name="paperclip" size={22} /></button>
              <input
                id="chat-input"
                autoComplete="off"
                value={input}
                onChange={(event) => setInput(event.target.value)}
                placeholder="Type a message to your Class Advisor..."
                aria-label="Message your advisor"
              />
              <button className={isListening ? "listening" : ""} type="button" aria-label={isListening ? "Stop listening" : "Use microphone"} onClick={isListening ? stopListening : handleMicrophone}><Icon name="mic" size={22} /></button>
              <button className="send-button" type="submit" disabled={!input.trim() || isTyping} aria-label="Send message"><Icon name="send" size={20} /></button>
            </form>
          </section>

          <aside className="mascot-panel" aria-label="AIDS CA 3D mascot">
            <div className="mascot-heading">
              <div className="mascot-brand"><span>🎓</span><strong>AIDS <b>CA</b></strong></div>
              <small>Class Advisor</small>
            </div>
            <Canvas
              shadows
              dpr={[1, 1.5]}
              gl={{ antialias: true, alpha: true }}
              camera={{ position: [0, 0.2, 5.2], fov: 38 }}
            >
              <ambientLight intensity={0.8} />
              <directionalLight position={[3, 5, 4]} intensity={2.2} color="#e9edf5" castShadow />
              <pointLight position={[-3, 1, 2]} intensity={1.8} color="#ff1028" />
              <pointLight position={[2, -1, 3]} intensity={1.2} color="#ff1028" />
              <RobotMascot />
            </Canvas>
            <div className="mascot-floor" aria-hidden="true" />
          </aside>
        </div>
      </section>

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
            AI provider: {aiProviderStatus.configured ? aiProviderStatus.provider : "not configured"}.
            Browser speech synthesis remains available as the voice fallback.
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

export default App;
