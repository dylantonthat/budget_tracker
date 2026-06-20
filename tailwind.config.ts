import type { Config } from 'tailwindcss'

const config: Config = {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        // Apple brand & accent (fixed — no dark variant)
        'apple-blue': '#0066cc',
        'apple-blue-focus': '#0071e3',
        'apple-blue-dark': '#2997ff',

        // Apple surfaces — theme-aware via CSS variables
        'canvas': 'rgb(var(--color-canvas) / <alpha-value>)',
        'canvas-parchment': 'rgb(var(--color-canvas-parchment) / <alpha-value>)',
        'surface-pearl': 'rgb(var(--color-surface-pearl) / <alpha-value>)',

        // Fixed dark surfaces (always dark)
        'surface-tile-1': '#1c1c1e',
        'surface-tile-2': '#2c2c2e',
        'surface-tile-3': '#252527',
        'surface-elevated': '#3a3a3c',
        'surface-black': '#000000',

        // Theme-aware chip
        'chip-translucent': 'rgb(var(--color-chip-translucent) / <alpha-value>)',

        // Apple text — theme-aware
        'ink': 'rgb(var(--color-ink) / <alpha-value>)',
        'ink-80': 'rgb(var(--color-ink-80) / <alpha-value>)',
        'ink-48': 'rgb(var(--color-ink-48) / <alpha-value>)',
        'muted': '#cccccc',

        // Apple hairlines — theme-aware
        'divider': 'rgb(var(--color-divider) / <alpha-value>)',
        'hairline': 'rgb(var(--color-hairline) / <alpha-value>)',

        // Budget app extensions — theme-aware
        'input-editable': 'rgb(var(--color-input-editable) / <alpha-value>)',
        'kpi-green': 'rgb(var(--color-kpi-green) / <alpha-value>)',
        'kpi-green-text': 'rgb(var(--color-kpi-green-text) / <alpha-value>)',
        'input-editable-border': 'rgb(var(--color-input-editable-border) / <alpha-value>)',

        // Status colors (fixed)
        'status-green': '#34c759',
        'status-yellow': '#ff9f0a',
        'status-red': '#ff3b30',
      },
      fontFamily: {
        display: [
          'SF Pro Display',
          'Inter Variable',
          'Inter',
          'system-ui',
          '-apple-system',
          'BlinkMacSystemFont',
          'sans-serif',
        ],
        body: [
          'SF Pro Text',
          'Inter Variable',
          'Inter',
          'system-ui',
          '-apple-system',
          'BlinkMacSystemFont',
          'sans-serif',
        ],
      },
      fontSize: {
        // Apple type scale
        'hero': ['56px', { lineHeight: '1.07', letterSpacing: '-0.28px', fontWeight: '600' }],
        'display-lg': ['40px', { lineHeight: '1.1', letterSpacing: '0', fontWeight: '600' }],
        'display-md': ['34px', { lineHeight: '1.47', letterSpacing: '-0.374px', fontWeight: '600' }],
        'lead': ['28px', { lineHeight: '1.14', letterSpacing: '0.196px', fontWeight: '400' }],
        'lead-airy': ['24px', { lineHeight: '1.5', letterSpacing: '0', fontWeight: '300' }],
        'tagline': ['21px', { lineHeight: '1.19', letterSpacing: '0.231px', fontWeight: '600' }],
        'body-strong': ['17px', { lineHeight: '1.24', letterSpacing: '-0.374px', fontWeight: '600' }],
        'body-apple': ['17px', { lineHeight: '1.47', letterSpacing: '-0.374px', fontWeight: '400' }],
        'caption': ['14px', { lineHeight: '1.43', letterSpacing: '-0.224px', fontWeight: '400' }],
        'caption-strong': ['14px', { lineHeight: '1.29', letterSpacing: '-0.224px', fontWeight: '600' }],
        'nav-link': ['12px', { lineHeight: '1.0', letterSpacing: '-0.12px', fontWeight: '400' }],
        'fine-print': ['12px', { lineHeight: '1.0', letterSpacing: '-0.12px', fontWeight: '400' }],
      },
      borderRadius: {
        'none': '0px',
        'xs': '6px',
        'sm': '12px',
        'md': '16px',
        'lg': '24px',
        'xl': '32px',
        'pill': '9999px',
      },
      backdropBlur: {
        'frost': '20px',
        'glass': '40px',
      },
      spacing: {
        'xxs': '4px',
        'xs': '8px',
        'sm': '12px',
        'md': '17px',
        'lg': '24px',
        'xl': '32px',
        'xxl': '48px',
        'section': '80px',
      },
      boxShadow: {
        'product': 'rgba(0, 0, 0, 0.22) 3px 5px 30px 0',
        'hairline': '0 0 0 1px var(--shadow-hairline)',
        'card': '0 0 0 1px var(--shadow-card)',
      },
      keyframes: {
        'pulse-red': {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '0.4' },
        },
      },
      animation: {
        'pulse-red': 'pulse-red 1s ease-in-out infinite',
      },
      maxWidth: {
        'content': '980px',
        'wide': '1440px',
      },
    },
  },
  plugins: [],
}

export default config
