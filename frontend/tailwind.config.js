/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        bg: 'var(--bg)',
        surface: {
          DEFAULT: 'var(--surface)',
          2: 'var(--surface-2)',
        },
        ink: 'var(--ink)',
        muted: 'var(--muted)',
        accent: {
          DEFAULT: 'var(--accent)',
          text: 'var(--accent-text)',
          hover: 'var(--accent-hover)',
        },
        maroon: {
          DEFAULT: 'var(--maroon)',
          ink: 'var(--maroon-ink)',
        },
        line: 'var(--line)',
      },
      fontFamily: {
        serif: ['Fraunces', '"Noto Serif Devanagari"', 'Georgia', 'serif'],
        sans: ['Inter', '"Noto Sans Devanagari"', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
      },
      boxShadow: {
        'warm': '0 1px 2px rgba(28, 25, 23, 0.06), 0 20px 50px -24px rgba(91, 26, 36, 0.28)',
        'warm-hover': '0 4px 16px rgba(28, 25, 23, 0.08), 0 25px 60px -20px rgba(91, 26, 36, 0.38)',
        'soft': '0 10px 30px -10px rgba(91, 26, 36, 0.12)',
        'search': '0 20px 50px -15px rgba(28, 25, 23, 0.12), 0 0 0 1px var(--line)',
        'glow-accent': '0 0 25px -5px rgba(232, 163, 61, 0.35)',
      },
      borderRadius: {
        'card': '20px',
        '2xl': '1rem',
        '3xl': '1.5rem',
      },
      backgroundImage: {
        'paper-grain': "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noiseFilter'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.8' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noiseFilter)'/%3E%3C/svg%3E\")",
      },
    },
  },
  plugins: [],
};
