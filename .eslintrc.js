// ESLint configuration for Housen project
// Prettier formatting issues show as warnings (not errors)
// Use `npm run lint:fix` to auto-fix formatting issues
module.exports = {
  root: true,
  extends: [
    'eslint:recommended'
  ],
  plugins: [
    'prettier'
  ],
  parserOptions: {
    ecmaVersion: 2020,
    sourceType: 'module'
  },
  env: {
    es6: true,
    node: true
  },
  rules: {
    // Basic rules
    'no-console': 'off', // Allow console logs
    'no-debugger': 'error',
    'prefer-const': 'error',
    'no-var': 'error',

    // Prettier integration - show formatting issues as warnings
    'prettier/prettier': 'warn'
  },
  overrides: [
    // TypeScript files
    {
      files: ['**/*.{ts,tsx}'],
      parser: '@typescript-eslint/parser',
      plugins: ['@typescript-eslint'],
      rules: {
        '@typescript-eslint/no-unused-vars': 'warn',
        'no-unused-vars': 'off'
      }
    },
    // React files
    {
      files: ['frontend/**/*.{jsx,tsx}'],
      env: {
        browser: true
      },
      rules: {
        // React-specific overrides can go here
      }
    }
  ],
  ignorePatterns: [
    'node_modules/',
    'dist/',
    'build/',
    'web-build/',
    '.expo/',
    'coverage/',
    '*.config.js'
  ]
};