/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // Calm Semantic Surfaces backed by CSS variables (supports Calm Daylight & Calm Night Slate)
        canvas: 'var(--bg-canvas)',
        surface: {
          DEFAULT: 'var(--bg-surface)',
          subtle: 'var(--bg-surface-subtle)',
          muted: 'var(--bg-surface-muted)',
        },
        ink: {
          DEFAULT: 'var(--text-ink)',
          secondary: 'var(--text-ink-secondary)',
          muted: 'var(--text-ink-muted)',
        },
        line: {
          DEFAULT: 'var(--border-line)',
          strong: 'var(--border-line-strong)',
        },
        // Dynamic Category Accent Palette backed by CSS variables (Purple for Grocery, Green for Pharma, etc.)
        calm: {
          50: 'var(--accent-50)',
          100: 'var(--accent-100)',
          200: 'var(--accent-200)',
          500: 'var(--accent-500)',
          600: 'var(--accent-600)',
          700: 'var(--accent-700)',
          800: 'var(--accent-800)',
        },
        // Keep obsidian/ember mapped smoothly to calm slate/accent
        obsidian: {
          950: 'var(--bg-canvas)',
          900: 'var(--bg-canvas)',
          850: 'var(--bg-surface-subtle)',
          800: 'var(--bg-surface)',
          750: 'var(--bg-surface-muted)',
          700: 'var(--bg-surface-muted)',
          600: 'var(--border-line)',
          500: 'var(--border-line-strong)',
        },
        ember: {
          DEFAULT: 'var(--accent-600)',
          light: 'var(--accent-500)',
          dark: 'var(--accent-700)',
          glow: 'var(--accent-glow)',
        },
      },
      fontFamily: {
        condensed: ['"Plus Jakarta Sans"', '"Inter"', 'system-ui', 'sans-serif'],
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
      boxShadow: {
        'calm': '0 1px 3px 0 rgba(15, 23, 42, 0.05), 0 1px 2px -1px rgba(15, 23, 42, 0.04)',
        'calm-md': '0 4px 16px -2px rgba(15, 23, 42, 0.06), 0 2px 6px -1px rgba(15, 23, 42, 0.04)',
        'calm-lg': '0 10px 30px -5px rgba(15, 23, 42, 0.08)',
        'ember-glow': '0 4px 16px -2px rgba(13, 148, 136, 0.22)',
        'ember-lg': '0 8px 28px -4px rgba(13, 148, 136, 0.28)',
        'subtle': '0 2px 10px rgba(15, 23, 42, 0.06)',
      },
      animation: {
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'ripple': 'ripple 2.4s ease-out infinite',
        'fade-in': 'fadeIn 0.22s ease-out',
      },
      keyframes: {
        ripple: {
          '0%': { transform: 'scale(0.85)', opacity: '0.55' },
          '100%': { transform: 'scale(1.65)', opacity: '0' },
        },
        fadeIn: {
          '0%': { opacity: '0', transform: 'translateY(4px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
      },
    },
  },
  plugins: [],
};
