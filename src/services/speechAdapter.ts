/**
 * SpeechAdapter — API-first speech adapter (Browser Web Speech STT API is intentionally disabled).
 * Uses configurable STT API credentials from .env (VITE_STT_API_KEY / VITE_STT_API_URL)
 * and tracks live online/error state for the Header Voice Mic status badge.
 */

export interface SpeechAdapterCallbacks {
  onInterimResult: (text: string) => void;
  onFinalResult: (text: string) => void;
  onError: (error: string) => void;
  onStart: () => void;
  onEnd: () => void;
}

export interface SpeechAdapter {
  start: (callbacks: SpeechAdapterCallbacks) => void;
  stop: () => void;
  setLanguage: (lang: string) => void;
  isSupported: () => boolean;
}

export interface SpeechStatusSnapshot {
  isOnline: boolean;
  hasNetworkError: boolean;
  lastError: string | null;
  hasSttApiKey: boolean;
}

type SpeechStatusListener = (snapshot: SpeechStatusSnapshot) => void;

const listeners = new Set<SpeechStatusListener>();
let speechNetworkError = false;
let lastSpeechError: string | null = null;

function isNavigatorOnline(): boolean {
  return typeof navigator !== 'undefined' ? navigator.onLine : true;
}

export function hasSttApiKey(): boolean {
  const key = import.meta.env.VITE_STT_API_KEY?.trim();
  const url = import.meta.env.VITE_STT_API_URL?.trim();
  return Boolean(key && url);
}

export function getSpeechStatusSnapshot(): SpeechStatusSnapshot {
  return {
    isOnline: isNavigatorOnline(),
    hasNetworkError: speechNetworkError,
    lastError: lastSpeechError,
    hasSttApiKey: hasSttApiKey(),
  };
}

function notifySpeechListeners(): void {
  const snap = getSpeechStatusSnapshot();
  listeners.forEach(fn => {
    try {
      fn(snap);
    } catch {
      // ignore listener errors
    }
  });
}

export function reportSpeechError(errorCode: string): void {
  const lower = errorCode.toLowerCase();
  if (lower.includes('network') || lower.includes('offline') || lower.includes('fetch') || !isNavigatorOnline()) {
    speechNetworkError = true;
  }
  lastSpeechError = errorCode;
  notifySpeechListeners();
}

export function clearSpeechError(): void {
  speechNetworkError = false;
  lastSpeechError = null;
  notifySpeechListeners();
}

export function subscribeSpeechStatus(listener: SpeechStatusListener): () => void {
  listeners.add(listener);
  listener(getSpeechStatusSnapshot());
  return () => {
    listeners.delete(listener);
  };
}

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => {
    speechNetworkError = false;
    lastSpeechError = null;
    notifySpeechListeners();
  });
  window.addEventListener('offline', () => {
    speechNetworkError = true;
    lastSpeechError = 'offline';
    notifySpeechListeners();
  });
}

// ----- ApiMediaSpeechAdapter (MediaRecorder + external .env STT endpoint; no browser SpeechRecognition) -----
class ApiMediaSpeechAdapter implements SpeechAdapter {
  private lang = 'en-IN';
  private recorder: MediaRecorder | null = null;
  private stream: MediaStream | null = null;
  private chunks: BlobPart[] = [];
  private activeCallbacks: SpeechAdapterCallbacks | null = null;

  isSupported(): boolean {
    return Boolean(
      typeof navigator !== 'undefined' &&
        typeof navigator.mediaDevices?.getUserMedia === 'function' &&
        typeof MediaRecorder !== 'undefined' &&
        hasSttApiKey()
    );
  }

  setLanguage(lang: string): void {
    this.lang = lang;
  }

  async start(callbacks: SpeechAdapterCallbacks): Promise<void> {
    this.activeCallbacks = callbacks;

    if (!isNavigatorOnline()) {
      reportSpeechError('network-offline');
      callbacks.onError('network-offline');
      callbacks.onEnd();
      return;
    }

    const apiKey = import.meta.env.VITE_STT_API_KEY?.trim();
    const apiUrl = import.meta.env.VITE_STT_API_URL?.trim();
    if (!apiKey || !apiUrl) {
      callbacks.onError('STT_API_NOT_CONFIGURED');
      callbacks.onEnd();
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      this.stream = stream;
      this.chunks = [];

      const recorder = new MediaRecorder(stream);
      this.recorder = recorder;

      recorder.ondataavailable = (evt: BlobEvent) => {
        if (evt.data && evt.data.size > 0) {
          this.chunks.push(evt.data);
        }
      };

      recorder.onstop = async () => {
        const audioBlob = new Blob(this.chunks, { type: recorder.mimeType || 'audio/webm' });
        this.cleanupStream();

        if (!isNavigatorOnline()) {
          reportSpeechError('network-offline');
          callbacks.onError('network-offline');
          callbacks.onEnd();
          return;
        }

        try {
          callbacks.onInterimResult('Transcribing...');
          const form = new FormData();
          form.append('file', audioBlob, 'voice.webm');
          form.append('language', this.lang);
          const model = import.meta.env.VITE_STT_MODEL?.trim();
          if (model) form.append('model', model);

          const isSarvam = apiUrl.toLowerCase().includes('sarvam.ai');
          const headers: Record<string, string> = isSarvam
            ? { 'api-subscription-key': apiKey }
            : { Authorization: `Bearer ${apiKey}` };

          const res = await fetch(apiUrl, { method: 'POST', headers, body: form });
          if (!res.ok) {
            reportSpeechError(`stt-http-${res.status}`);
            callbacks.onError(`Speech API returned ${res.status}`);
            callbacks.onEnd();
            return;
          }

          const data = await res.json();
          const transcript = String(data?.text || data?.transcript || '').trim();
          clearSpeechError();
          if (transcript) {
            callbacks.onFinalResult(transcript);
          } else {
            callbacks.onError('empty-transcript');
          }
        } catch {
          reportSpeechError('network-error');
          callbacks.onError('network-error');
        } finally {
          callbacks.onEnd();
        }
      };

      clearSpeechError();
      recorder.start();
      callbacks.onStart();
    } catch (err: any) {
      this.cleanupStream();
      reportSpeechError(err?.name || 'mic-error');
      callbacks.onError(err?.message || 'Microphone access error');
      callbacks.onEnd();
    }
  }

  stop(): void {
    if (this.recorder && this.recorder.state !== 'inactive') {
      try {
        this.recorder.stop();
      } catch {
        this.cleanupStream();
        this.activeCallbacks?.onEnd();
      }
    } else {
      this.cleanupStream();
    }
  }

  private cleanupStream(): void {
    if (this.stream) {
      this.stream.getTracks().forEach(t => t.stop());
      this.stream = null;
    }
  }
}

let _adapter: SpeechAdapter | null = null;

export function getSpeechAdapter(): SpeechAdapter {
  if (!_adapter) {
    _adapter = new ApiMediaSpeechAdapter();
  }
  return _adapter;
}

export function isSpeechSupported(): boolean {
  return getSpeechAdapter().isSupported();
}
