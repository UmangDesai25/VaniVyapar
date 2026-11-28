/**
 * SpeechAdapter — Swappable, browser-agnostic speech recognition interface.
 * Wraps Web Speech API (Chrome/Edge) and provides graceful degradation for
 * Firefox / headless environments.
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

// ----- WebSpeechAdapter (Chrome / Edge) -----
class WebSpeechAdapter implements SpeechAdapter {
  private recognition: any = null;
  private lang = 'en-IN';

  isSupported(): boolean {
    return !!(
      typeof window !== 'undefined' &&
      ((window as any).SpeechRecognition ||
        (window as any).webkitSpeechRecognition ||
        (window as any).mozSpeechRecognition)
    );
  }

  setLanguage(lang: string): void {
    this.lang = lang;
    if (this.recognition) {
      this.recognition.lang = lang;
    }
  }

  start(callbacks: SpeechAdapterCallbacks): void {
    if (!this.isSupported()) {
      callbacks.onError('Speech recognition not supported in this browser');
      return;
    }

    const SpeechRecognitionClass =
      (window as any).SpeechRecognition ||
      (window as any).webkitSpeechRecognition ||
      (window as any).mozSpeechRecognition;

    this.recognition = new SpeechRecognitionClass();
    this.recognition.continuous = false;
    this.recognition.interimResults = true;
    this.recognition.maxAlternatives = 1;
    this.recognition.lang = this.lang;

    this.recognition.onstart = callbacks.onStart;
    this.recognition.onend = callbacks.onEnd;

    this.recognition.onresult = (event: any) => {
      let interim = '';
      let final = '';
      for (let i = event.resultIndex; i < event.results.length; ++i) {
        const text = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          final += text;
        } else {
          interim += text;
        }
      }
      if (interim) callbacks.onInterimResult(interim);
      if (final) callbacks.onFinalResult(final);
    };

    this.recognition.onerror = (event: any) => {
      callbacks.onError(event.error || 'Speech recognition error');
    };

    try {
      this.recognition.start();
    } catch (e) {
      console.warn('SpeechRecognition start failed:', e);
    }
  }

  stop(): void {
    if (this.recognition) {
      try {
        this.recognition.stop();
      } catch (e) {
        // ignore
      }
      this.recognition = null;
    }
  }
}

// ----- NullAdapter (silent fallback for unsupported browsers) -----
class NullSpeechAdapter implements SpeechAdapter {
  isSupported(): boolean {
    return false;
  }
  setLanguage(_lang: string): void {}
  start(callbacks: SpeechAdapterCallbacks): void {
    callbacks.onError('Speech recognition not supported');
  }
  stop(): void {}
}

// ----- Factory: returns the best available adapter -----
let _adapter: SpeechAdapter | null = null;

export function getSpeechAdapter(): SpeechAdapter {
  if (!_adapter) {
    const web = new WebSpeechAdapter();
    _adapter = web.isSupported() ? web : new NullSpeechAdapter();
  }
  return _adapter;
}

export function isSpeechSupported(): boolean {
  return getSpeechAdapter().isSupported();
}
