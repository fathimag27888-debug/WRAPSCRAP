import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/**/*.{ts,tsx}',
    '../../packages/ui/src/**/*.{ts,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        forest: '#064E3B',
        emeraldBrand: '#0B6B43',
        limeBrand: '#A3E635',
        softBg: '#F7FAF7',
        charcoal: '#202A25',
        ink: '#101915',
      },
      fontFamily: {
        sans: ['var(--font-inter)', 'Inter', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
        display: ['var(--font-jakarta)', 'Plus Jakarta Sans', 'Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 2px rgba(16, 25, 21, 0.04), 0 8px 24px -12px rgba(11, 107, 67, 0.18)',
        lift: '0 12px 32px -12px rgba(11, 107, 67, 0.32)',
        soft: '0 2px 10px rgba(16, 25, 21, 0.06)',
      },
      borderRadius: {
        '4xl': '2rem',
      },
      keyframes: {
        'fade-up': {
          '0%': { opacity: '0', transform: 'translateY(12px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        float: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-8px)' },
        },
        shimmer: {
          '100%': { transform: 'translateX(100%)' },
        },
        pop: {
          '0%': { transform: 'scale(0.9)', opacity: '0' },
          '100%': { transform: 'scale(1)', opacity: '1' },
        },
      },
      animation: {
        'fade-up': 'fade-up 0.45s ease-out both',
        float: 'float 5s ease-in-out infinite',
        pop: 'pop 0.2s ease-out both',
      },
    },
  },
  plugins: [],
};
export default config;
