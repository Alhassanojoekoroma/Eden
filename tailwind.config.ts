import type { Config } from 'tailwindcss';

/**
 * Design tokens are taken from PRD section 17 ("Design System — Use the Uploaded Reference")
 * and the supplied standalone design-system stylesheet. See docs/DECISIONS.md (D-002).
 */
const config: Config = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}', './lib/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: '#5B43FF',
          hover: '#4A34E6',
          press: '#3F2DDD',
          soft: '#E8E4FF',
          softer: '#F5F3FF',
          ink: '#3F2DDD',
        },
        // Greys are darker than a purely visual choice would make them, because
        // WCAG AA needs 4.5:1 for normal text and the previous `subtle`
        // (#88858D) measured 3.16:1 on the sunken surface — an automated axe
        // scan flagged it as a serious violation on every page. `muted` was
        // darkened alongside it so the two tiers stay visibly distinct rather
        // than collapsing into one. Measured worst-case ratios across
        // surface/raised/sunken: muted 6.60:1, subtle 4.51:1.
        //
        // `faint` is intentionally below the text threshold: it is only for
        // decorative icons and input placeholders, never for text that carries
        // information on its own.
        ink: {
          DEFAULT: '#101014',
          muted: '#55535A',
          subtle: '#6E6C74',
          faint: '#B4B2BA',
        },
        surface: {
          DEFAULT: '#F7F7F8',
          raised: '#FFFFFF',
          sunken: '#EFEFF2',
          inverse: '#101014',
        },
        line: {
          DEFAULT: '#E3E3E6',
          soft: '#EEEEF1',
          strong: '#D9D8DE',
        },
        lavender: '#E8E4FF',
        pink: '#FF9FBE',
        yellow: '#FFC400',
        success: { DEFAULT: '#16733C', bg: '#DFF7E8', solid: '#20C979' },
        warning: { DEFAULT: '#7A5B00', bg: '#FFF0C8', solid: '#FFC400' },
        danger: { DEFAULT: '#B3242F', bg: '#FFE0E4', solid: '#D52D3D' },
        info: { DEFAULT: '#3F2DDD', bg: '#E8E4FF', solid: '#5B43FF' },
      },
      fontFamily: {
        sans: ['var(--font-inter)', 'Inter', 'DM Sans', 'Arial', 'system-ui', 'sans-serif'],
        display: ['var(--font-dm-sans)', 'DM Sans', 'Inter', 'Arial', 'sans-serif'],
      },
      fontSize: {
        // Scale from the design system's type list, expressed as custom properties
        // so one attribute on <html> can retune it per examination level. The
        // fallbacks are the original values, so nothing changes for BECE or for a
        // signed-out visitor.
        caption: ['var(--type-caption, 0.6875rem)', { lineHeight: 'var(--type-caption-lh, 1rem)' }],
        body: ['var(--type-body, 0.875rem)', { lineHeight: 'var(--type-body-lh, 1.25rem)' }],
        title: [
          'var(--type-title, 1.25rem)',
          { lineHeight: 'var(--type-title-lh, 1.6rem)', letterSpacing: '-0.01em' },
        ],
        heading: [
          'var(--type-heading, 2rem)',
          { lineHeight: 'var(--type-heading-lh, 2.25rem)', letterSpacing: '-0.03em' },
        ],
        display: ['3rem', { lineHeight: '1.05', letterSpacing: '-0.045em' }],
        'display-lg': ['3.625rem', { lineHeight: '1.03', letterSpacing: '-0.055em' }],
      },
      borderRadius: {
        // Radius hierarchy 8 / 12 / 18 / 24 from the PRD token table.
        sm: '8px',
        DEFAULT: '8px',
        md: '12px',
        lg: '18px',
        xl: '24px',
        '2xl': '28px',
      },
      boxShadow: {
        card: '0 1px 2px rgba(16,16,20,0.04)',
        raised: '0 8px 18px rgba(16,16,20,0.08)',
        overlay: '0 25px 80px rgba(16,16,20,0.20)',
        focus: '0 0 0 3px rgba(91,67,255,0.28)',
      },
      maxWidth: { shell: '1440px', prose: '68ch' },
      keyframes: {
        shimmer: { '100%': { backgroundPosition: '-400% 0' } },
        spin: { to: { transform: 'rotate(360deg)' } },
        'fade-in': { from: { opacity: '0' }, to: { opacity: '1' } },
        'rise-in': {
          from: { opacity: '0', transform: 'translateY(8px)' },
          to: { opacity: '1', transform: 'none' },
        },
      },
      animation: {
        shimmer: 'shimmer 1.5s infinite linear',
        'fade-in': 'fade-in 0.2s ease-out',
        'rise-in': 'rise-in 0.22s ease-out',
      },
    },
  },
  plugins: [],
};

export default config;
