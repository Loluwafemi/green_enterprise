import type { Config } from 'tailwindcss';
const v = (n: string) => `var(--${n})`;
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        surface: v('surface'), 'surface-low': v('surface-low'), 'surface-mid': v('surface-mid'),
        'surface-highest': v('surface-highest'), 'surface-lowest': v('surface-lowest'),
        primary: v('primary'), 'primary-container': v('primary-container'), tint: v('surface-tint'),
        'on-surface': v('on-surface'), 'on-variant': v('on-surface-variant'),
        'tertiary-container': v('tertiary-container'), 'on-tertiary-container': v('on-tertiary-container'),
        'tertiary-dim': v('tertiary-fixed-dim'), 'tertiary-variant': v('on-tertiary-fixed-variant'),
        error: v('error'), rail: '#1b2230', 'rail-hi': '#2d3850',
      },
      fontFamily: { display: ['Manrope', 'Inter', 'sans-serif'], sans: ['Inter', 'system-ui', 'sans-serif'] },
      borderRadius: { xl: '1.5rem' },
      boxShadow: {
        ambient: '0 8px 24px rgba(0,49,120,0.08)',
        soft: '0 14px 34px rgba(25,40,70,0.09), inset 0 1px 0 rgba(255,255,255,0.9)',
        raised: '0 4px 14px rgba(25,40,70,0.10), inset 0 1px 0 rgba(255,255,255,0.95)',
        inset: 'inset 0 2px 6px rgba(25,40,70,0.10)',
      },
    },
  },
} satisfies Config;
