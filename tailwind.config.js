/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        obsidian: {
          950: '#06080C',
          900: '#0C0F17', // Primary surface
          800: '#141923', // Card surface
          700: '#1B2232', // Secondary card / hover
          600: '#263044', // Border / subtle highlight
        },
        ember: {
          DEFAULT: '#FF6B2B', // Warm ember orange
          light: '#FF884D',
          dark: '#E05517',
          glow: 'rgba(255, 107, 43, 0.35)',
        },
      },
      fontFamily: {
        condensed: ['"Barlow Condensed"', '"Oswald"', 'sans-serif'],
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
      boxShadow: {
        'ember-glow': '0 0 25px -4px rgba(255, 107, 43, 0.45), 0 0 10px -2px rgba(255, 107, 43, 0.25)',
        'ember-lg': '0 0 50px -5px rgba(255, 107, 43, 0.5)',
        'subtle': '0 4px 20px rgba(0, 0, 0, 0.5)',
      },
      animation: {
        'pulse-slow': 'pulse 2.5s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'ripple': 'ripple 1.8s ease-out infinite',
        'marquee': 'marquee 22s linear infinite',
      },
      keyframes: {
        ripple: {
          '0%': { transform: 'scale(0.8)', opacity: '0.9' },
          '100%': { transform: 'scale(1.8)', opacity: '0' },
        },
        marquee: {
          '0%': { transform: 'translateX(0%)' },
          '100%': { transform: 'translateX(-50%)' },
        },
      },
    },
  },
  plugins: [],
};
