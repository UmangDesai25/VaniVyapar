import { useState, useRef, useCallback, useEffect } from 'react';
import { Locale } from '../types';
import { getSpeechAdapter } from '../services/speechAdapter';

interface UseVoiceRecognitionProps {
  locale: Locale;
  onCommandFinalized: (text: string) => void;
}

export function useVoiceRecognition({ locale, onCommandFinalized }: UseVoiceRecognitionProps) {
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [interimTranscript, setInterimTranscript] = useState('');
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [isSimulating, setIsSimulating] = useState(false);
  const [lastError, setLastError] = useState<string | null>(null);

  const adapter = getSpeechAdapter();
  const simulationTimerRef = useRef<any>(null);
  const onFinalRef = useRef(onCommandFinalized);
  onFinalRef.current = onCommandFinalized;

  // Keep adapter language in sync with locale
  useEffect(() => {
    adapter.setLanguage(locale);
  }, [locale, adapter]);

  const startListening = useCallback(async () => {
    if (isSimulating) {
      clearTimeout(simulationTimerRef.current);
      setIsSimulating(false);
    }

    setTranscript('');
    setInterimTranscript('');
    setLastError(null);

    if (!adapter.isSupported()) {
      setLastError(
        typeof navigator !== 'undefined' && !navigator.onLine
          ? 'Voice Mic Offline — Use Tap Staples'
          : 'Configure VITE_STT_API_KEY in .env or use text / Tap Staples'
      );
      setIsListening(false);
      return;
    }

    // Request mic stream for audio visualizer
    try {
      if (navigator.mediaDevices?.getUserMedia) {
        const audioStream = await navigator.mediaDevices.getUserMedia({ audio: true });
        setStream(audioStream);
      }
    } catch (e) {
      // Mic denied — visualizer uses organic fallback
    }

    adapter.start({
      onStart: () => setIsListening(true),
      onEnd: () => {
        setIsListening(false);
        if (stream) {
          stream.getTracks().forEach(t => t.stop());
          setStream(null);
        }
      },
      onInterimResult: (text) => setInterimTranscript(text),
      onFinalResult: (text) => {
        setTranscript(text);
        setInterimTranscript('');
        onFinalRef.current(text);
      },
      onError: (err) => {
        console.warn('Speech recognition error:', err);
        setLastError(err);
        setIsListening(false);
      }
    });
  }, [adapter, isSimulating, stream]);

  const stopListening = useCallback(() => {
    adapter.stop();
    if (stream) {
      stream.getTracks().forEach(t => t.stop());
      setStream(null);
    }
    setIsListening(false);
    setIsSimulating(false);
  }, [adapter, stream]);

  const toggleListening = useCallback(() => {
    if (isListening) {
      stopListening();
    } else {
      startListening();
    }
  }, [isListening, startListening, stopListening]);

  // Simulate streaming speech dictation (demo chips — no mic needed)
  const simulateVoiceInput = useCallback((fullText: string) => {
    if (simulationTimerRef.current) {
      clearTimeout(simulationTimerRef.current);
    }
    stopListening();
    setIsSimulating(true);
    setIsListening(true);
    setTranscript('');
    setInterimTranscript('Listening...');

    const words = fullText.split(' ');
    let currentWordIdx = 0;
    let accumulated = '';

    const streamNextWord = () => {
      if (currentWordIdx < words.length) {
        accumulated += (currentWordIdx > 0 ? ' ' : '') + words[currentWordIdx];
        setInterimTranscript(accumulated);
        currentWordIdx++;
        simulationTimerRef.current = setTimeout(streamNextWord, 90);
      } else {
        setTranscript(fullText);
        setInterimTranscript('');
        setIsListening(false);
        setIsSimulating(false);
        onFinalRef.current(fullText);
      }
    };

    simulationTimerRef.current = setTimeout(streamNextWord, 120);
  }, [stopListening]);

  return {
    isListening,
    transcript,
    interimTranscript,
    stream,
    lastError,
    startListening,
    stopListening,
    toggleListening,
    simulateVoiceInput,
    isSupported: adapter.isSupported()
  };
}
