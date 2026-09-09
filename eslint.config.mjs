import nextCoreWebVitals from 'eslint-config-next/core-web-vitals';
import nextTypescript from 'eslint-config-next/typescript';

/**
 * Flat ESLint config. eslint-config-next 16 ships native flat configs, so there
 * is no FlatCompat shim here.
 */
const config = [
  {
    ignores: [
      '.next/**',
      'node_modules/**',
      // Hand-written service worker: plain JS, browser SW globals.
      'public/sw.js',
      'playwright-report/**',
      'test-results/**',
      '.pgdata/**',
      'next-env.d.ts',
    ],
  },
  ...nextCoreWebVitals,
  ...nextTypescript,
  {
    rules: {
      // Unused values are an error, except deliberately-ignored parameters.
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrors: 'none' },
      ],
      // Untyped values must be narrowed before use — this matters most around
      // AI output and JSON columns.
      '@typescript-eslint/no-explicit-any': 'error',
    },
  },
];

export default config;
