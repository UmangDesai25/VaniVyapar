import { useState, useEffect, useRef } from 'react';

export function useAudioVisualizer(isListening: boolean, stream: MediaStream | null) {
  const [frequencies, setFrequencies] = useState<number[]>([15, 25, 45, 75, 40, 20, 10]);
  const animationFrameRef = useRef<number | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const sourceRef = useRef<MediaStreamAudioSourceNode | null>(null);

  useEffect(() => {
    if (!isListening) {
      setFrequencies([12, 18, 28, 40, 25, 16, 10]);
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
      return;
    }

    // Try Web Audio API if stream is available
    if (stream) {
      try {
        const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
        if (AudioContextClass) {
          const audioCtx = new AudioContextClass();
          const analyser = audioCtx.createAnalyser();
          analyser.fftSize = 64;
          const source = audioCtx.createMediaStreamSource(stream);
          source.connect(analyser);

          audioContextRef.current = audioCtx;
          analyserRef.current = analyser;
          sourceRef.current = source;

          const bufferLength = analyser.frequencyBinCount;
          const dataArray = new Uint8Array(bufferLength);

          const renderLive = () => {
            analyser.getByteFrequencyData(dataArray);
            // Sample 7 frequency bands
            const bands = [
              dataArray[1] || 15,
              dataArray[3] || 35,
              dataArray[6] || 60,
              dataArray[9] || 85,
              dataArray[12] || 65,
              dataArray[15] || 30,
              dataArray[18] || 15
            ].map(val => Math.max(12, Math.min(100, (val / 255) * 100)));

            setFrequencies(bands);
            animationFrameRef.current = requestAnimationFrame(renderLive);
          };

          renderLive();
          return () => {
            if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
            source.disconnect();
            audioCtx.close();
          };
        }
      } catch (err) {
        console.warn('Web Audio API not supported or blocked, using synthetic waveform', err);
      }
    }

    // Fallback animated organic waveform
    let phase = 0;
    const animateSynthetic = () => {
      phase += 0.12;
      const b1 = Math.sin(phase) * 20 + 35;
      const b2 = Math.sin(phase * 1.3 + 1) * 35 + 45;
      const b3 = Math.cos(phase * 0.9 + 2) * 45 + 55;
      const b4 = Math.sin(phase * 1.5 + 3) * 55 + 50;
      const b5 = Math.cos(phase * 1.1 + 4) * 40 + 45;
      const b6 = Math.sin(phase * 0.8 + 5) * 25 + 30;
      const b7 = Math.cos(phase * 1.4 + 6) * 15 + 20;

      setFrequencies([
        Math.max(10, Math.min(95, b1)),
        Math.max(12, Math.min(95, b2)),
        Math.max(15, Math.min(95, b3)),
        Math.max(20, Math.min(95, b4)),
        Math.max(15, Math.min(95, b5)),
        Math.max(12, Math.min(95, b6)),
        Math.max(10, Math.min(95, b7))
      ]);

      animationFrameRef.current = requestAnimationFrame(animateSynthetic);
    };

    animateSynthetic();
    return () => {
      if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
    };
  }, [isListening, stream]);

  return frequencies;
}
