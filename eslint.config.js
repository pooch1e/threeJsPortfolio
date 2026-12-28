/**
 * ESLint config for the frontend, scenes, Node scripts and the Worker API.
 *
 * worker/ is TypeScript and its rules read types, so its packages must be
 * installed. The root has its own TypeScript for that: typescript-eslint does
 * not support version 7, which the Worker compiles with, yet.
 *
 * Rules are grouped by the failure they prevent:
 *  - correctness: code that runs but does not do what it says
 *  - boundaries: imports that would couple layers or bloat the entry bundle
 *  - conventions: the file header that CLAUDE.md asks for
 *  - size: complexity and length, as warnings capped by --max-warnings
 *
 * The rules are a ratchet. Violations that predate them are counted per file
 * and per rule in eslint-suppressions.json, so existing files pass and new
 * violations fail. After fixing one, run `npm run lint:prune` to lower the
 * count. Never add to that file to make new code pass.
 *
 * no-restricted-imports does not merge between config blocks: the last block
 * that matches a file replaces the others. Each block below therefore lists
 * every ban that applies to its files. The rule reads static imports only, so
 * dynamic import() is allowed and indirect imports are not detected.
 */
import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import { defineConfig, globalIgnores } from 'eslint/config';
import tseslint from 'typescript-eslint';
import fileHeader from './eslint-rules/file-header.js';

const BAN_SRC = {
  regex: '^(\\.\\.?/)+src(/|$)',
  message: 'Scenes must not depend on the React app. Pass values in through Experience options.',
};
const BAN_REACT = {
  regex: '^(react|react-dom|react-router|react-router-dom|react-hook-form)(/|$)',
  message: 'Scenes are plain Three.js. React belongs in src/, behind useWorld.',
};
const BAN_WORKER = {
  regex: '^(\\.\\.?/)+worker(/|$)',
  message: 'The frontend talks to the Worker over HTTP only. See CONTEXT-MAP.md.',
};
const BAN_WEBGPU = {
  regex: '^three/(webgpu|tsl)$|^three/addons/(tsl|inspector)/',
  message: 'Shared code loads on every page, so this would add WebGPU to the entry bundle. Import it from a lazy-loaded scene.',
};
const BAN_TSL_WORLD = {
  regex: '^(\\.\\.?/)+tslWorld(/|$)',
  message: 'tslWorld pulls in three/webgpu. Load it with a dynamic import(), as experienceConfig.js does.',
};

const restrictImports = (...patterns) => ({
  'no-restricted-imports': ['error', { patterns }],
});

export default defineConfig([
  // .claude holds agent worktrees: full copies of the repo that would be linted too
  globalIgnores(['dist', 'server', 'public', '**/.wrangler', '.claude']),
  {
    files: ['**/*.{js,jsx,mjs}'],
    extends: [
      js.configs.recommended,
      reactHooks.configs['recommended-latest'],
      reactRefresh.configs.vite,
    ],
    plugins: { local: { rules: { 'file-header': fileHeader } } },
    linterOptions: { reportUnusedDisableDirectives: 'error' },
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: globals.browser,
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    rules: {
      'no-unused-vars': ['error', { varsIgnorePattern: '^[A-Z_]' }],
      'react-hooks/exhaustive-deps': 'error',
      eqeqeq: ['error', 'always', { null: 'ignore' }],
      'no-var': 'error',
      'prefer-const': 'error',
      'no-console': ['error', { allow: ['warn', 'error'] }],
      'no-duplicate-imports': 'error',
      'no-shadow': 'error',
      'no-self-compare': 'error',
      'no-unreachable-loop': 'error',
      'no-unused-expressions': 'error',
      'no-constructor-return': 'error',
      'no-promise-executor-return': 'error',
      'array-callback-return': 'error',
      'no-template-curly-in-string': 'error',
      'no-eval': 'error',
      'no-implied-eval': 'error',

      'local/file-header': 'error',

      complexity: ['warn', 15],
      'max-lines': ['warn', { max: 300, skipBlankLines: true, skipComments: true }],
    },
  },
  {
    files: ['src/**/*.{js,jsx}'],
    rules: restrictImports(BAN_WORKER, BAN_WEBGPU, BAN_TSL_WORLD),
  },
  {
    files: ['world/**/*.js', 'tslWorld/**/*.js', 'utils/**/*.js'],
    rules: restrictImports(BAN_SRC, BAN_REACT, BAN_WORKER),
  },
  {
    files: [
      'world/*.js',
      'world/objects/**/*.js',
      'world/utils/**/*.js',
      'world/sources/**/*.js',
      'world/appShaders/**/*.js',
      'utils/**/*.js',
    ],
    rules: restrictImports(BAN_SRC, BAN_REACT, BAN_WORKER, BAN_WEBGPU, BAN_TSL_WORLD),
  },
  {
    files: ['*.config.js', 'scripts/**/*.js', 'eslint-rules/**/*.js'],
    languageOptions: { globals: globals.node },
  },
  {
    files: ['scripts/**/*.js'],
    rules: { 'no-console': 'off' },
  },
  {
    files: ['worker/**/*.ts'],
    ignores: ['worker/**/*.d.ts'],
    extends: [js.configs.recommended, tseslint.configs.recommendedTypeChecked],
    plugins: { local: { rules: { 'file-header': fileHeader } } },
    linterOptions: { reportUnusedDisableDirectives: 'error' },
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    rules: {
      eqeqeq: ['error', 'always', { null: 'ignore' }],
      'no-console': ['error', { allow: ['warn', 'error'] }],
      'no-duplicate-imports': 'error',
      'no-shadow': 'error',
      'local/file-header': 'error',
    },
  },
  {
    files: ['worker/**/*.test.ts', 'worker/__tests__/**/*.ts'],
    rules: {
      // Response bodies and caught errors are untyped, and the assertions check them
      '@typescript-eslint/no-unsafe-assignment': 'off',
      '@typescript-eslint/no-unsafe-member-access': 'off',
      '@typescript-eslint/no-unsafe-return': 'off',
      '@typescript-eslint/prefer-promise-reject-errors': 'off',
      '@typescript-eslint/require-await': 'off',
    },
  },
]);
