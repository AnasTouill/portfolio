/** @type {import('tailwindcss').Config} */
export default {
  content: { relative: true, files: ['./index.html', './src/**/*.{ts,tsx}'] },
  theme: {
    extend: {
      colors: {
        ink: {
          950: '#05070d',
          900: '#080c16',
          850: '#0b101d',
          800: '#0f1626',
          700: '#162034',
          600: '#1f2c45',
        },
        mint: { 100: '#dcfdf3', 200: '#b5f7e5', 300: '#86efd3', 400: '#5fe3c0', 500: '#2fcfa6', 600: '#18a884' },
        azure: { 300: '#a8c1ff', 400: '#7aa2ff', 500: '#5b84f5' },
        lilac: { 300: '#cdb5ff', 400: '#b18cff', 500: '#9466f5' },
        ember: { 300: '#ffd7a3', 400: '#ffc37a', 500: '#ff9d4d' },
        rosy: { 400: '#ff8fb1' },
      },
      fontFamily: {
        display: ['"Space Grotesk"', 'system-ui', 'sans-serif'],
        sans: ['"Inter Variable"', 'Inter', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      keyframes: {
        marquee: { from: { transform: 'translate3d(0,0,0)' }, to: { transform: 'translate3d(-50%,0,0)' } },
        'spin-slow': { to: { transform: 'rotate(360deg)' } },
        'spin-rev': { to: { transform: 'rotate(-360deg)' } },
        float: { '0%,100%': { transform: 'translateY(0)' }, '50%': { transform: 'translateY(-8px)' } },
        blink: { '0%,100%': { opacity: '1' }, '50%': { opacity: '0' } },
        'scroll-dot': {
          '0%': { transform: 'translateY(0)', opacity: '0' },
          '30%': { opacity: '1' },
          '100%': { transform: 'translateY(14px)', opacity: '0' },
        },
        dash: { to: { strokeDashoffset: '-20' } },
      },
      animation: {
        marquee: 'marquee 48s linear infinite',
        'spin-slow': 'spin-slow 26s linear infinite',
        'spin-rev': 'spin-rev 38s linear infinite',
        float: 'float 6s ease-in-out infinite',
        blink: 'blink 1s steps(1) infinite',
        'scroll-dot': 'scroll-dot 1.8s ease-in-out infinite',
        dash: 'dash 1.2s linear infinite',
      },
    },
  },
  plugins: [],
};
