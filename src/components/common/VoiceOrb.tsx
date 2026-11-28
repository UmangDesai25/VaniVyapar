import React from 'react';
import { Mic, MicOff, Sparkles } from 'lucide-react';
import { useAudioVisualizer } from '../../hooks/useAudioVisualizer';

interface VoiceOrbProps {
  isListening: boolean;
  transcript: string;
  interimTranscript: string;
  stream: MediaStream | null;
  onToggleListening: () => void;
  statusLabel?: string;
}

export const VoiceOrb: React.FC<VoiceOrbProps> = ({
  isListening,
  transcript,
  interimTranscript,
  stream,
  onToggleListening,
  statusLabel
}) => {
  const frequencies = useAudioVisualizer(isListening, stream);

  const displayText = interimTranscript || transcript;

  return (
    <div className="flex flex-col items-center justify-center my-4 relative">
      {/* Floating Transcript Bubble Above Orb */}
      <div className="h-16 flex items-end justify-center mb-4 w-full max-w-sm px-4">
        {displayText ? (
          <div
            data-testid="voice-transcript-bubble"
            className="bg-obsidian-800/90 border border-ember/40 rounded-2xl px-4 py-2 shadow-ember-glow backdrop-blur-md animate-fade-in text-center max-w-full"
          >
            <div className="flex items-center justify-center gap-1.5 mb-0.5">
              <span className="w-2 h-2 rounded-full bg-ember animate-ping" />
              <span className="text-[10px] uppercase tracking-wider font-bold text-ember">
                {isListening ? 'Live Dictation' : 'Voice Command'}
              </span>
            </div>
            <p className="text-sm font-medium text-white truncate max-w-xs sm:max-w-sm">
              "{displayText}"
            </p>
          </div>
        ) : (
          <div className="text-center">
            <span className="text-xs text-slate-400 font-medium flex items-center justify-center gap-1">
              <Sparkles className="w-3.5 h-3.5 text-ember/70" />
              Say: "2 balaji masala" or "Balaji Tomato Twist rupees 10 quantity 2"
            </span>
          </div>
        )}
      </div>

      {/* Wispr Flow Center-Stage Glowing Ember Orb Container */}
      <div className="relative flex items-center justify-center">
        {/* Pulsing Concentric Halo Rings */}
        {isListening && (
          <>
            <div className="absolute w-44 h-44 rounded-full border border-ember/30 animate-ripple pointer-events-none" />
            <div className="absolute w-56 h-56 rounded-full border border-ember/15 animate-ripple delay-300 pointer-events-none" />
            <div className="absolute w-36 h-36 rounded-full bg-ember/15 blur-xl animate-pulse-slow pointer-events-none" />
          </>
        )}

        {/* Center Orb Interactive Button */}
        <button
          data-testid="wispr-voice-orb"
          onClick={onToggleListening}
          className={`relative z-10 w-28 h-28 rounded-full flex flex-col items-center justify-center transition-all duration-300 transform active:scale-90 select-none shadow-2xl ${
            isListening
              ? 'bg-gradient-to-tr from-ember-dark via-ember to-ember-light shadow-ember-lg scale-105'
              : 'bg-gradient-to-tr from-obsidian-800 via-obsidian-700 to-obsidian-600 border border-obsidian-600 hover:border-ember/60 hover:shadow-ember-glow'
          }`}
          title={isListening ? 'Listening... Tap to stop' : 'Tap to Speak Bill'}
        >
          {/* Audio Waveform Bars (Center of the Orb) */}
          {isListening ? (
            <div className="flex items-center justify-center gap-1 h-8 px-2">
              {frequencies.map((height, idx) => (
                <div
                  key={idx}
                  className="w-1.5 bg-white rounded-full transition-all duration-75"
                  style={{
                    height: `${Math.max(6, (height / 100) * 32)}px`,
                    opacity: 0.9 + (height / 100) * 0.1
                  }}
                />
              ))}
            </div>
          ) : (
            <div className="w-12 h-12 rounded-full bg-obsidian-800/80 border border-ember/30 flex items-center justify-center group-hover:scale-110 transition-transform">
              <Mic className="w-6 h-6 text-ember transition-colors" />
            </div>
          )}
        </button>
      </div>

      {/* Status Label Below Orb */}
      <div className="mt-4 text-center">
        <button
          onClick={onToggleListening}
          className={`text-sm font-semibold tracking-wide uppercase transition-colors flex items-center justify-center gap-1.5 ${
            isListening ? 'text-ember animate-pulse' : 'text-slate-300 hover:text-white'
          }`}
        >
          {isListening ? (
            <>
              <span className="w-2 h-2 rounded-full bg-ember" />
              <span>Listening to bill... Tap to finish</span>
            </>
          ) : (
            <>
              <Mic className="w-4 h-4 text-ember" />
              <span>{statusLabel || 'Tap to Speak Bill'}</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
};
