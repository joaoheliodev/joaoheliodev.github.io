import js from '@eslint/js';
import eslintConfigPrettier from 'eslint-config-prettier';
import jsxA11y from 'eslint-plugin-jsx-a11y';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import tseslint from 'typescript-eslint';

function toWarnRules(rules = {}) {
  return Object.fromEntries(
    Object.entries(rules).map(([rule, config]) => {
      if (Array.isArray(config)) {
        return [rule, config[0] === 'off' ? 'off' : ['warn', ...config.slice(1)]];
      }
      return [rule, config === 'off' ? 'off' : 'warn'];
    })
  );
}

const jsxA11yWarnRules = toWarnRules(jsxA11y.flatConfigs.recommended.rules);

const stylisticWarnConfigs = tseslint.configs.stylisticTypeChecked.map((cfg) =>
  cfg.rules ? { ...cfg, rules: toWarnRules(cfg.rules) } : cfg
);

export default tseslint.config(
  {
    ignores: [
      'dist/**',
      'node_modules/**',
      '.review/**',
      '.preflight/**',
      'playwright-report/**',
      'test-results/**',
      'coverage/**',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommendedTypeChecked,
  ...stylisticWarnConfigs,
  {
    files: ['src/**/*.{ts,tsx}', 'e2e/**/*.ts'],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    plugins: {
      'react-hooks': reactHooks,
      'react-refresh': reactRefresh,
      'jsx-a11y': jsxA11y,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      // Regras do React Compiler (v7) sobre mutação imperativa R3F/Three e sync setState
      // mantidas em warn até a decomposição da Onda 1/2; rules-of-hooks permanece error.
      'react-hooks/immutability': 'warn',
      'react-hooks/set-state-in-effect': 'warn',
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
      ...jsxA11yWarnRules,
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
      '@typescript-eslint/consistent-type-imports': [
        'warn',
        { prefer: 'type-imports', fixStyle: 'inline-type-imports' },
      ],
      '@typescript-eslint/no-floating-promises': 'error',
    },
  },
  {
    // Exceção pontual da Onda 0 para a corrida fontsReady pré-existente em CodexSanctuary3D.tsx
    // (rastreada em O1-01 / O2-01); módulos novos em src/scene/* herdam error.
    files: ['src/components/CodexSanctuary3D.tsx'],
    rules: {
      '@typescript-eslint/no-floating-promises': 'warn',
      '@typescript-eslint/no-misused-promises': 'warn',
    },
  },
  {
    files: ['*.config.{js,mjs,ts}', 'scripts/**/*.mjs'],
    extends: [tseslint.configs.disableTypeChecked],
    languageOptions: {
      globals: {
        console: 'readonly',
        process: 'readonly',
        URL: 'readonly',
      },
    },
  },
  eslintConfigPrettier
);
