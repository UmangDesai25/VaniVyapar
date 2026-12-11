import React from 'react';
import { Mic, Sparkles } from 'lucide-react';
import { useAudioVisualizer } from '../../hooks/useAudioVisualizer';

interface VoiceOrbProps {
  isListening: boolean;
  transcript: string;
  interimTranscript: string;
  stream: MediaStream | null;
  onToggleListening: () => void;
  statusLabel?: string;
  hintText?: string;
}

export const VoiceOrb: React.FC<VoiceOrbProps> = ({
  isListening,
  transcript,
  interimTranscript,
  stream,
  onToggleListening,
  statusLabel,
  hintText = 'Try saying: "2 balaji masala" or "1 amul milk"'
}) => {
  const frequencies = useAudioVisualizer(isListening, stream);
  const displayText = interimTranscript || transcript;

  return (
    <div className="flex flex-col items-center justify-center my-3 relative">
      {/* Floating Transcript Bubble */}
      <div className="min-h-[3.25rem] flex items-end justify-center mb-3 w-full max-w-md px-2">
        {displayText ? (
          <div
            data-testid="voice-transcript-bubble"
            className="bg-surface border border-calm-500/40 rounded-2xl px-4 py-2 shadow-calm-md animate-fade-in text-center max-w-full"
          >
            <div className="flex items-center justify-center gap-1.5 mb-0.5">
              <span className="w-2 h-2 rounded-full bg-calm-600 animate-pulse" />
              <span className="text-[10px] uppercase tracking-wider font-bold text-calm-600">
                {isListening ? 'Listening...' : 'Heard'}
              </span>
            </div>
            <p className="text-sm font-medium text-ink truncate max-w-xs sm:max-w-sm">
              "{displayText}"
            </p>
          </div>
        ) : (
          <div className="text-center">
            <span className="text-xs text-ink-muted font-medium flex items-center justify-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-calm-600" />
              {hintText}
            </span>
          </div>
        )}
      </div>

      {/* Calm Breathing Voice Orb */}
      <div className="relative flex items-center justify-center">
        {isListening && (
          <>
            <div className="absolute w-36 h-36 rounded-full border border-calm-500/35 animate-ripple pointer-events-none" />
            <div className="absolute w-44 h-44 rounded-full border border-calm-500/20 animate-ripple delay-300 pointer-events-none" />
          </>
        )}

        <button
          data-testid="wispr-voice-orb"
          onClick={onToggleListening}
          className={`relative z-10 w-24 h-24 rounded-full flex flex-col items-center justify-center transition-all duration-300 transform active:scale-95 select-none ${
            isListening
              ? 'bg-calm-600 text-white shadow-ember-lg scale-105'
              : 'bg-surface border-2 border-line hover:border-calm-500 shadow-calm-md hover:shadow-ember-glow'
          }`}
          title={isListening ? 'Listening... Tap to stop' : 'Tap to Speak Bill'}
        >
          {isListening ? (
            <div className="flex items-center justify-center gap-1 h-7 px-2">
              {frequencies.map((height, idx) => (
                <div
                  key={idx}
                  className="w-1 bg-white rounded-full transition-all duration-75"
                  style={{
                    height: `${Math.max(5, (height / 100) * 28)}px`,
                    opacity: 0.9
                  }}
                />
              ))}
            </div>
          ) : (
            <div className="w-11 h-11 rounded-full bg-calm-50 dark:bg-calm-800/30 flex items-center justify-center">
              <Mic className="w-5 h-5 text-calm-600 dark:text-calm-200" />
            </div>
          )}
        </button>
      </div>

      {/* Status Label & Privacy Line */}
      <div className="mt-3 text-center">
        <p className="text-xs font-semibold text-ink-secondary">
          {isListening ? 'Tap to finish speaking' : statusLabel || 'Tap to Speak Bill'}
        </p>
        <p className="text-[10px] text-ink-muted mt-0.5">
          Uses configured .env Speech API when online; typed input &amp; Tap Staples always work offline.
        </p>
      </div>
    </div>
  );
};
