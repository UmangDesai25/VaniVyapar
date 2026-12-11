/**
 * Hybrid Text-to-Speech (TTS) Service for VaniVyapar
 * - Default / Fallback: ₹0 offline window.speechSynthesis (gu-IN / hi-IN / en-IN)
 * - Optional Neural Upgrade: Sarvam AI Bulbul V4 Flash via backend /api/tts/sarvam
 *   (automatically falls back to window.speechSynthesis if offline or if credits run out).
 */

let currentAudio: HTMLAudioElement | null = null;

export interface HybridTtsResult {
  engine: 'sarvam' | 'browser' | 'none';
  fallbackReason?: string;
  cached?: boolean;
}

export function stopTtsPlayback(): void {
  if (currentAudio) {
    try {
      currentAudio.pause();
      currentAudio.currentTime = 0;
    } catch {
      // ignore
    }
    currentAudio = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }
}

export function isBrowserSynthesisAvailable(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';
}

export function speakWithBrowserSynthesis(text: string, locale: string = 'en-IN'): boolean {
  const cleanText = text.trim();
  if (!cleanText || !isBrowserSynthesisAvailable()) return false;

  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(cleanText);
    utter.lang = locale || 'en-IN';
    utter.rate = 1.0;

    // Pick best matching installed voice for gu-IN / hi-IN / en-IN when available
    const voices = window.speechSynthesis.getVoices?.() || [];
    if (voices.length > 0) {
      const exact = voices.find(v => v.lang.toLowerCase() === utter.lang.toLowerCase());
      const prefix = voices.find(v => v.lang.toLowerCase().startsWith(utter.lang.split('-')[0].toLowerCase()));
      if (exact || prefix) utter.voice = exact || prefix!;
    }

    window.speechSynthesis.speak(utter);
    return true;
  } catch {
    return false;
  }
}

export async function speakHybridTts(
  text: string,
  locale: string = 'en-IN',
  options?: { useSarvamNeural?: boolean }
): Promise<HybridTtsResult> {
  const cleanText = text.trim();
  if (!cleanText) return { engine: 'none' };

  stopTtsPlayback();

  const wantsSarvam = Boolean(options?.useSarvamNeural);
  const isOnline = typeof navigator === 'undefined' ? true : navigator.onLine;

  if (wantsSarvam && isOnline) {
    try {
      const res = await fetch('/api/tts/sarvam', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: cleanText, locale }),
      });

      if (res.ok) {
        const data = await res.json();
        if (data?.audioBase64) {
          const audio = new Audio(`data:audio/wav;base64,${data.audioBase64}`);
          currentAudio = audio;
          await audio.play();
          return { engine: 'sarvam', cached: Boolean(data.cached) };
        }
      }

      const errData = await res.json().catch(() => null);
      const reason = errData?.reason || `Sarvam returned ${res.status}`;
      const ok = speakWithBrowserSynthesis(cleanText, locale);
      return { engine: ok ? 'browser' : 'none', fallbackReason: reason };
    } catch {
      const ok = speakWithBrowserSynthesis(cleanText, locale);
      return {
        engine: ok ? 'browser' : 'none',
        fallbackReason: 'Network/server unavailable — fell back to browser voice',
      };
    }
  }

  const ok = speakWithBrowserSynthesis(cleanText, locale);
  return {
    engine: ok ? 'browser' : 'none',
    fallbackReason: wantsSarvam && !isOnline ? 'Offline — used browser voice' : undefined,
  };
}
