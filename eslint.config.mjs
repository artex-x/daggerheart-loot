import js from '@eslint/js';
import ts from 'typescript-eslint';
import svelte from 'eslint-plugin-svelte';
import prettier from 'eslint-config-prettier';
import globals from 'globals';
import svelteConfig from './app/svelte.config.mjs';

const SUPABASE_ONLY_IN_PORT = {
  group: ['@supabase/*'],
  message: 'only ports/supabase.ts talks to Supabase'
};

export default ts.config(
  {
    ignores: [
      'dist/**',
      'dist-test/**',
      'coverage/**',
      'node_modules/**',
      /* Generated data, not authored - reformatting or linting a
         machine-written file is noise for no behavior change. */
      'data.js',
      'i/**',
      /* Untracked artwork scratch, gitignored for the same reason (.gitignore). */
      'work/**',
      /* A task's throwaway mock pages; the task's closeout deletes them. */
      'issues/*/mocks/**',
      /* wrangler's local state of the preview host. */
      'preview/.wrangler/**',
      /* Everything under .claude/ except the hooks themselves: agent
         wiring (settings, prompts, skills) that is not JS, plus
         `.claude/worktrees/`, a dispatched agent's own isolated checkout
         (host infrastructure that can land nested here unpredictably -
         `.prettierignore`'s own comment explains the same hazard). The
         hooks are real node scripts and are linted below. */
      '.claude/*',
      '!.claude/hooks'
    ]
  },
  js.configs.recommended,
  ...ts.configs.strictTypeChecked,
  ...svelte.configs.recommended,
  prettier,
  ...svelte.configs.prettier,
  {
    languageOptions: {
      globals: { ...globals.browser },
      parserOptions: { projectService: true, extraFileExtensions: ['.svelte'] }
    },
    rules: {
      /* `any` is an error, not a warning: the plan asks for exactly that */
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/explicit-module-boundary-types': 'error',
      '@typescript-eslint/consistent-type-imports': 'error',
      /* The components use `void x;` to make an effect depend on a value. */
      '@typescript-eslint/no-meaningless-void-operator': 'off',
      eqeqeq: ['error', 'always', { null: 'ignore' }],
      'no-console': ['error', { allow: ['warn', 'error'] }]
    }
  },
  {
    /* .svelte has a parser of its own, and the type-aware rules only work if it
       forwards the parse on to @typescript-eslint. Without `parser` here the
       whole strictTypeChecked set falls over on the first component. */
    files: ['**/*.svelte', '**/*.svelte.ts', '**/*.svelte.js'],
    languageOptions: {
      parserOptions: {
        parser: ts.parser,
        projectService: true,
        extraFileExtensions: ['.svelte'],
        svelteConfig
      }
    }
    /* `@typescript-eslint/no-confusing-void-expression`'s
       `ignoreVoidReturningFunctions` option does not clear the
       eslint-disable comments in ListPage.svelte/PrintCard.svelte that
       suppress it for `{@render}` tags, and turning it on exposes many other
       pre-existing violations through PrintCard's file-wide disable - not
       worth it for zero gain, so the disables stay as they are. */
  },
  {
    /* ---------- the layer boundary ----------
       `src/lib` is pure logic. It has to work without a browser: unit tests run
       it, and one day a build script will call it too. A single
       `document.querySelector` slipping in turns the module into a piece of the
       view, and the only sign of it would be a test failing in an environment
       with no DOM. Cheaper to forbid. */
    files: ['app/src/lib/**/*.ts'],
    languageOptions: { globals: {} },
    rules: {
      'no-restricted-globals': [
        'error',
        { name: 'window', message: 'src/lib is pure logic: no DOM' },
        { name: 'document', message: 'src/lib is pure logic: no DOM' },
        { name: 'location', message: 'the address arrives as an argument' },
        { name: 'history', message: 'navigation goes through the router port' },
        { name: 'localStorage', message: 'storage goes through a port' },
        { name: 'navigator', message: 'src/lib is pure logic: no DOM' },
        { name: 'fetch', message: 'there is no network: data arrives as an argument' }
      ],
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['svelte', 'svelte/*', '*.svelte'],
              message: 'src/lib knows nothing about the view'
            },
            {
              group: ['**/ports/*', '../ports/*'],
              message: 'a port is already something outside; lib stays pure'
            },
            SUPABASE_ONLY_IN_PORT
          ]
        }
      ]
    }
  },
  {
    /* The Supabase client is one lazy chunk behind one port
       (docs/DECISIONS.md, "The account client loads after first paint").
       `src/lib` is left out here because a later block's
       `no-restricted-imports` replaces an earlier one's options - the lib
       block above carries the same pattern instead. */
    files: ['app/src/**/*.ts', 'app/src/**/*.svelte'],
    ignores: ['app/src/ports/supabase.ts', 'app/src/lib/**'],
    rules: {
      'no-restricted-imports': ['error', { patterns: [SUPABASE_ONLY_IN_PORT] }]
    }
  },
  {
    /* ---------- everything else in the app ----------
       Ports own the browser. A component may measure the DOM - print fitting
       cannot be done any other way - but it may not reach for storage, the
       network, the address bar or the clipboard directly, because each of those
       has a second implementation and a test needs to supply it.

       Without this rule "app code depends on ports only" is a sentence in a
       document; with it, it is a build failure. */
    files: ['app/src/**/*.ts', 'app/src/**/*.svelte'],
    ignores: ['app/src/ports/**'],
    rules: {
      'no-restricted-globals': [
        'error',
        { name: 'localStorage', message: 'use the storage port' },
        { name: 'sessionStorage', message: 'use the storage port' },
        { name: 'navigator', message: 'use the clipboard or share port' },
        { name: 'fetch', message: 'there is no network in this app' },
        { name: 'location', message: 'use the router port' },
        { name: 'history', message: 'use the router port' }
      ]
    }
  },
  {
    /* Root config files sit outside tsconfig, so type-aware rules cannot apply:
       the project service simply does not see them. */
    files: ['*.config.mjs', 'app/*.config.mjs'],
    extends: [ts.configs.disableTypeChecked],
    languageOptions: { globals: { ...globals.node } }
  },
  {
    /* The service workers are plain JS outside the TypeScript project: the
       `webworker` lib clashes with `dom` in one tsconfig, so the type-aware
       rules have no project to resolve them against. `old-host/sw.js` is the
       old host's worker that unregisters itself. */
    files: ['app/public/**/*.js', 'old-host/**/*.js'],
    extends: [ts.configs.disableTypeChecked],
    languageOptions: { globals: { ...globals.serviceworker } }
  },
  {
    /* tests/** and tools/**: standalone node scripts that sit outside every
       tsconfig, so the type-aware rules have no project to resolve them
       against - same treatment as the root config files above.
       `.claude/hooks/**` joins them for the same reason: these ran outside
       both lint and format on a rationale - "an older style" - that only
       ever described the fourteen legacy suites now deleted, not this code.

       Every rule turned off below reflects a real, structural fact about
       this code, not a diff-size budget: `no-console` is these suites'
       entire reporting mechanism, the same way it is for any node CLI tool,
       not the browser-app policy the rule exists to enforce; `no-require-
       imports` (narrowed to `*.js` below) is correct CommonJS in these
       files, not a TypeScript-era holdover to migrate off;
       `explicit-module-boundary-types` has no annotation to write over
       untyped JS, and no type to infer one from either. A rule that instead
       caught a real, fixable pattern - `no-regex-spaces`,
       `no-extraneous-class`, `no-useless-assignment` - was fixed at each of
       its sites rather than turned off directory-wide; `preserve-caught-
       error` likewise stays on here, with an
       inline disable at each of its three pre-existing sites, so a *new*
       catch/rethrow in `tests/`/`tools/` is still caught instead of passing
       silently. */
    files: [
      'tests/**/*.js',
      'tests/**/*.mjs',
      'tools/**/*.js',
      'tools/**/*.mjs',
      'preview/**/*.mjs',
      'preview/**/*.js',
      '.claude/hooks/**/*.mjs'
    ],
    extends: [ts.configs.disableTypeChecked],
    languageOptions: { globals: { ...globals.node } },
    rules: {
      'no-console': 'off',
      /* Untyped JS: there is no annotation to write, and no type to infer
         one from either. */
      '@typescript-eslint/explicit-module-boundary-types': 'off',
      /* `{ 'index.html': _dropped, ...rest }` (check-site.test.mjs) is the
         destructure-to-drop-a-key idiom - the `^_` prefix this rule already
         supports for exactly that case, not a blanket off. */
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrorsIgnorePattern: '^_' }
      ]
    }
  },
  {
    /* The image review page is a browser module that lives under tools/. */
    files: ['tools/artwork/review/**/*.mjs'],
    languageOptions: { globals: { ...globals.browser } }
  },
  {
    /* Narrower than the block above: every `no-require-imports` finding is
       in a `.js` CommonJS file (60 sites, measured), never a `.mjs` one, so
       scoping the turn-off to `*.js` still catches a future `.mjs` tool that
       reaches for `require` by mistake. */
    files: ['tests/**/*.js', 'tools/**/*.js'],
    rules: {
      '@typescript-eslint/no-require-imports': 'off'
    }
  },
  {
    files: ['**/*.test.ts'],
    languageOptions: { globals: { ...globals.node } },
    rules: { '@typescript-eslint/no-non-null-assertion': 'off' }
  }
);
