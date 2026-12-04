/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        brand: {
          50:  '#eef9ff',
          100: '#d9f1ff',
          200: '#bbe6ff',
          300: '#8cd7ff',
          400: '#56c0fd',
          500: '#2fa3f9',
          600: '#1a85ee',
          700: '#136ddb',
          800: '#1659b1',
          900: '#174c8b',
          950: '#122f57',
        },
        surface: {
          DEFAULT: '#0f1117',
          50: '#1a1d27',
          100: '#222536',
          200: '#2a2d3d',
          300: '#383b4f',
        }
      },
      fontFamily: {
        sans: ['Inter var', 'Inter', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'Fira Code', 'monospace'],
        display: ['"Clash Display"', 'Inter', 'sans-serif'],
      },
      animation: {
        'fade-in': 'fadeIn 0.3s ease-out',
        'slide-up': 'slideUp 0.3s ease-out',
        'slide-in-right': 'slideInRight 0.3s ease-out',
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'skeleton': 'skeleton 1.5s ease-in-out infinite',
        'typing': 'typing 1s steps(40, end)',
      },
      keyframes: {
        fadeIn: { from: { opacity: 0 }, to: { opacity: 1 } },
        slideUp: { from: { opacity: 0, transform: 'translateY(12px)' }, to: { opacity: 1, transform: 'translateY(0)' } },
        slideInRight: { from: { opacity: 0, transform: 'translateX(20px)' }, to: { opacity: 1, transform: 'translateX(0)' } },
        skeleton: {
          '0%, 100%': { opacity: 1 },
          '50%': { opacity: 0.4 }
        }
      },
      backdropBlur: { xs: '2px' },
      boxShadow: {
        'glow': '0 0 20px rgba(47, 163, 249, 0.15)',
        'glow-lg': '0 0 40px rgba(47, 163, 249, 0.2)',
        'inner-glow': 'inset 0 1px 0 rgba(255,255,255,0.06)',
      }
    }
  },
  plugins: []
};
