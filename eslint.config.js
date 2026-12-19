/**
 * One configuration, applied the same everywhere. Four kinds of file, each held to one set of
 * rules: source (TypeScript and Svelte), tests and tooling (tests, stories, exhibits, e2e), and
 * scripts. There are no exceptions listed here by file: a line or block that truly must break a
 * rule says so where it is, with the reason (`// eslint-disable-next-line <rule> -- <why>`), and
 * the config fails a disable that has no reason or hides nothing. The layout of the code is
 * `scripts/dependency-cruiser.mjs`; this holds how the code is written.
 */
import comments from '@eslint-community/eslint-plugin-eslint-comments/configs';
import vitest from '@vitest/eslint-plugin';
import prettier from 'eslint-config-prettier';
import sonarjs from 'eslint-plugin-sonarjs';
import svelte from 'eslint-plugin-svelte';
import path from 'node:path';
import { includeIgnoreFile } from '@eslint/compat';
import js from '@eslint/js';
import { defineConfig } from 'eslint/config';
import globals from 'globals';
import ts from 'typescript-eslint';

const SOURCE = ['src/**/*.{ts,svelte}'];
const TOOLING = ['**/*.test.ts', '**/*.stories.svelte', '**/*.exhibits.ts', 'src/lib/_test/**', 'src/lib/_storybook/**', 'e2e/**'];

/** Built-ins and plain values: made with `new` anywhere. Anything else is made through `make`. */
const VALUES =
    'Set|Map|WeakMap|WeakSet|Float32Array|Float64Array|Uint8Array|Uint16Array|Uint32Array|Int8Array|Int16Array|Int32Array|Uint8ClampedArray|Error|RegExp|Date|Promise|URL|Array|ArrayBuffer|Tally|Spring|Ramp|DisposableManager|InvalidTransition|ShaderIncludeError|Intl|TextEncoder|Image|AudioContext|Worker|Proxy|AbortController|Event|CustomEvent|MutationObserver|ResizeObserver|PerformanceObserver|Blob|File|OffscreenCanvas|ImageData|TypeError|RangeError|Blocks|Cells|CellGrid|Memo|Registry|StateMachine|EventBus|CommandBus|Scope|MessageChannel|MemoryStore|PixelGrid|Path2D|FontFace|ContentError|CellGrid3|Builder|RollingStats|DissolvePlan|Calls';

/** How the code is written (docs/CODEQUALITY.md); each says what to do instead. */
const syntax = (selector, message) => ({ selector, message });
const WRITTEN = [
    // an `XMachine` and its `XState`s are the nodes of the graph: made with `new`, where the machine is built
    syntax(
        `NewExpression[callee.name=/^[A-Z]/]:not([callee.name=/^(${VALUES})$/]):not([callee.name=/(Machine|State)$/])`,
        'Make a part through `make(Class, props)` (core/make.ts), or take it as a prop.'
    ),
    syntax(
        `ExportNamedDeclaration > VariableDeclaration > VariableDeclarator[init.type='NewExpression'][init.callee.name=/^[A-Z]/]:not([init.callee.name=/^(${VALUES})$/])`,
        'A service is built by its scope (app/services.ts), never exported as an instance.'
    ),
    syntax("NewExpression[callee.name='DisposableManager']", 'Teardown goes through Lifecycle (core/lifecycle.ts).'),
    syntax(
        'MemberExpression[object.name=/^(window|globalThis)$/][property.name=/^(addEventListener|removeEventListener|devicePixelRatio|innerWidth|innerHeight|matchMedia|open|print|location)$/]',
        'Speak to the page through the WindowService (core/window-service.ts).'
    ),
    syntax(
        'MemberExpression[property.name=/^(getItem|setItem|removeItem)$/], Identifier[name=/^(localStorage|sessionStorage)$/]',
        'Anything kept between visits lives in a repository class (core/repository.ts).'
    ),
    syntax("MethodDefinition[kind='constructor'] > FunctionExpression[params.length>1]", 'A constructor takes nothing, or one `props: <Class>Props`.')
];

export default defineConfig(
    includeIgnoreFile(path.resolve(import.meta.dirname, '.gitignore')),
    { ignores: ['.claude/**', '.storybook/**/*.svelte'] },

    // every file
    js.configs.recommended,
    ts.configs.recommended,
    svelte.configs.recommended,
    prettier,
    svelte.configs.prettier,
    comments.recommended,
    {
        linterOptions: { reportUnusedDisableDirectives: 'error' },
        languageOptions: { globals: { ...globals.browser, ...globals.node } },
        plugins: { sonarjs },
        rules: {
            // TypeScript checks names; typescript-eslint advises against `no-undef` on it
            'no-undef': 'off',
            // a rule is switched off at the line, for a reason, and only what it names
            '@eslint-community/eslint-comments/require-description': 'error',
            '@eslint-community/eslint-comments/no-unlimited-disable': 'error',
            // a disable at the head of a file covers the whole file, and says why
            '@eslint-community/eslint-comments/disable-enable-pair': ['error', { allowWholeFile: true }],
            '@typescript-eslint/ban-ts-comment': ['error', { 'ts-expect-error': 'allow-with-description', 'ts-ignore': true, 'ts-nocheck': true }],
            // the SonarJS rules that find real mistakes, not style
            'sonarjs/no-duplicated-branches': 'error',
            'sonarjs/no-all-duplicated-branches': 'error',
            'sonarjs/no-identical-functions': 'error',
            'sonarjs/no-unused-collection': 'error'
        }
    },

    // Svelte reads types through the project's TypeScript
    {
        files: ['**/*.svelte', '**/*.svelte.ts', '**/*.svelte.js'],
        languageOptions: {
            parserOptions: { projectService: true, extraFileExtensions: ['.svelte'], parser: ts.parser }
        },
        rules: {
            // reads types with TypeScript 7.1, whose API typescript-eslint does not know yet
            'svelte/no-unused-props': 'off',
            'svelte/no-navigation-without-resolve': 'off'
        }
    },

    // typed rules: what the project's own types say, for every file the tsconfig holds
    {
        files: ['src/**/*.{ts,svelte}', 'e2e/**/*.ts'],
        languageOptions: { parserOptions: { projectService: true, extraFileExtensions: ['.svelte'] } },
        rules: { '@typescript-eslint/no-deprecated': 'error' }
    },

    // source: how the code is written
    {
        files: SOURCE,
        ignores: TOOLING,
        rules: {
            'no-restricted-syntax': ['error', ...WRITTEN],
            // a file that grows past this is two files (owner, 2026-12-19)
            'max-lines': ['error', { max: 500, skipBlankLines: true, skipComments: true }],
            'no-restricted-imports': ['error', { patterns: [{ group: ['../*'], message: 'Import from #lib/... (relative only as ./x).' }] }],
            '@typescript-eslint/naming-convention': [
                'error',
                { selector: 'class', format: null, custom: { regex: '^(?!DisposableManager$).*(Manager|Helper|Util|Handler)$', match: false } }
            ]
        }
    },

    // tests and tooling: no focused or disabled test, no two with one name
    {
        files: TOOLING,
        plugins: { vitest },
        rules: {
            'vitest/no-focused-tests': 'error',
            'vitest/no-disabled-tests': 'error',
            'vitest/no-identical-title': 'error'
        }
    }
);
