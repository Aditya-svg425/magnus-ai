import { LANG_LOCALES } from "../constants/curriculum";

let speechQueueId = 0;

function findBestVoice(langKey) {
  const voices = window.speechSynthesis ? window.speechSynthesis.getVoices() : [];
  if (!voices.length) return null;
  const target = (LANG_LOCALES[langKey] || "en-IN").toLowerCase();
  const base = target.split("-")[0];
  let match =
    voices.find((v) => v.lang.toLowerCase() === target) ||
    voices.find((v) => v.lang.toLowerCase().startsWith(base));
  if (!match && base === "mr") {
    match = voices.find((v) => v.lang.toLowerCase().startsWith("hi"));
  }
  return match || null;
}

function cleanTextForSpeech(text) {
  return (text || "")
    .replace(/```[\s\S]*?```/g, " code snippet ")
    .replace(/\$\$[\s\S]*?\$\$/g, " equation ")
    .replace(/\\\[[\s\S]*?\\\]/g, " equation ")
    .replace(/\$[^$\n]+\$/g, " formula ")
    .replace(/\\\([\s\S]*?\\\)/g, " formula ")
    .replace(/\\[a-zA-Z]+/g, " ")
    .replace(/[{}\[\]()#*_`>~^]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function splitIntoChunks(text, maxLen = 170) {
  const sentences = text.match(/[^।.!?]+[।.!?]*/g) || [text];
  const chunks = [];
  let current = "";

  for (const sentence of sentences) {
    const part = sentence.trim();
    if (!part) continue;
    if ((current + " " + part).trim().length <= maxLen) {
      current = (current + " " + part).trim();
    } else {
      if (current) chunks.push(current);
      if (part.length <= maxLen) {
        current = part;
      } else {
        for (let i = 0; i < part.length; i += maxLen) {
          chunks.push(part.slice(i, i + maxLen));
        }
        current = "";
      }
    }
  }

  if (current) chunks.push(current);
  return chunks;
}

export function isSpeechSynthesisSupported() {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

export function stopSpeech() {
  speechQueueId++;
  if (isSpeechSynthesisSupported()) {
    window.speechSynthesis.cancel();
  }
}

export function speakText(text, langKey, { onStart, onEnd } = {}) {
  if (!isSpeechSynthesisSupported()) return false;
  stopSpeech();
  const myId = speechQueueId;
  window.speechSynthesis.resume();

  const cleaned = cleanTextForSpeech(text);
  const chunks = splitIntoChunks(cleaned);
  if (!chunks.length) return false;

  const voice = findBestVoice(langKey);
  onStart?.();

  const playNext = (index) => {
    if (myId !== speechQueueId || index >= chunks.length) {
      if (myId === speechQueueId) onEnd?.();
      return;
    }

    const utterance = new SpeechSynthesisUtterance(chunks[index]);
    if (voice) {
      utterance.voice = voice;
      utterance.lang = voice.lang;
    } else {
      utterance.lang = LANG_LOCALES[langKey] || "en-IN";
    }
    utterance.rate = 0.96;
    utterance.onend = () => playNext(index + 1);
    utterance.onerror = () => {
      if (myId === speechQueueId) onEnd?.();
    };
    window.speechSynthesis.speak(utterance);
  };

  playNext(0);
  return true;
}

export function getSpeechRecognitionClass() {
  if (typeof window === "undefined") return null;
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}
