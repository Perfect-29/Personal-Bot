export function getBrowserVoices() {
  if (!("speechSynthesis" in window)) return [];
  return window.speechSynthesis.getVoices();
}

export function detectSpeechLocale(language) {
  if (language === "Tamil") return "ta-IN";
  if (language === "Tanglish") return "en-IN";
  return "en-IN";
}

export function prepareSpeechText(text, language) {
  if (language !== "Tanglish") return text;
  return text
    .replace(/\bdei\b/gi, "day")
    .replace(/\bda\b/gi, "dha")
    .replace(/\bdi\b/gi, "dhee")
    .replace(/\binniku\b/gi, "in-nick-ku")
    .replace(/\bunakku\b/gi, "un-na-kkum")
    .replace(/\bromba\b/gi, "rumba")
    .replace(/\bsemma\b/gi, "semma");
}

export function createBrowserSpeaker() {
  let utterance = null;
  let lastOptions = null;

  return {
    speak(text, options = {}) {
      if (!("speechSynthesis" in window)) throw new Error("Browser speech synthesis is not supported");
      window.speechSynthesis.cancel();
      const speechText = prepareSpeechText(text, options.language);
      utterance = new SpeechSynthesisUtterance(speechText);
      utterance.lang = options.locale || detectSpeechLocale(options.language);
      utterance.rate = options.rate || 1;
      utterance.pitch = options.pitch || 1;
      if (options.voiceURI) {
        const voice = getBrowserVoices().find((item) => item.voiceURI === options.voiceURI);
        if (voice) utterance.voice = voice;
      }
      utterance.onstart = options.onstart || null;
      utterance.onend = options.onend || null;
      utterance.onerror = options.onerror || null;
      lastOptions = options;
      window.speechSynthesis.speak(utterance);
      return utterance;
    },
    pause() {
      window.speechSynthesis.pause();
    },
    resume() {
      window.speechSynthesis.resume();
    },
    stop() {
      window.speechSynthesis.cancel();
    },
    replay(text) {
      if (text) this.speak(text, lastOptions || {});
    },
  };
}
