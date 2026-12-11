import { VoiceOption } from '../data/story';

export interface SynthesizedClip {
  audioBase64: string;
  objectUrl: string;
  durationSec: number;
  arrayBuffer: ArrayBuffer;
}

const clipCache = new Map<string, SynthesizedClip>();
const inflightRequests = new Map<string, Promise<SynthesizedClip>>();

function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

export async function synthesizeTtsClip(
  text: string,
  voiceName: VoiceOption['id'],
  style?: string
): Promise<SynthesizedClip> {
  const key = `${voiceName}::${text.trim()}`;
  const existing = clipCache.get(key);
  if (existing) return existing;

  const inflight = inflightRequests.get(key);
  if (inflight) return inflight;

  const promise = (async () => {
    const response = await fetch('/api/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: text.trim(), voiceName, style }),
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data?.error || `Speech synthesis failed (${response.status})`);
    }

    const arrayBuffer = base64ToArrayBuffer(data.audioBase64);
    const blob = new Blob([arrayBuffer], { type: data.mimeType || 'audio/wav' });
    const objectUrl = URL.createObjectURL(blob);

    const clip: SynthesizedClip = {
      audioBase64: data.audioBase64,
      objectUrl,
      durationSec: typeof data.durationSec === 'number' ? data.durationSec : 5.5,
      arrayBuffer,
    };
    clipCache.set(key, clip);
    return clip;
  })();

  inflightRequests.set(key, promise);
  try {
    return await promise;
  } finally {
    inflightRequests.delete(key);
  }
}

export function getCachedClip(text: string, voiceName: VoiceOption['id']): SynthesizedClip | undefined {
  return clipCache.get(`${voiceName}::${text.trim()}`);
}

export function speakWithBrowserFallback(text: string, rate = 1): Promise<void> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      resolve();
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'en-US';
    utterance.rate = rate;
    const voices = window.speechSynthesis.getVoices();
    const preferred =
      voices.find((v) => v.lang.startsWith('en') && v.name.toLowerCase().includes('natural')) ||
      voices.find((v) => v.lang === 'en-US') ||
      voices.find((v) => v.lang.startsWith('en'));
    if (preferred) utterance.voice = preferred;
    utterance.onend = () => resolve();
    utterance.onerror = () => resolve();
    window.speechSynthesis.speak(utterance);
  });
}
