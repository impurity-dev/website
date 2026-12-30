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
import oop from './scripts/eslint-oop.mjs';
import globals from 'globals';
import ts from 'typescript-eslint';

const SOURCE = ['src/**/*.{ts,svelte}'];
const TOOLING = ['**/*.test.ts', '**/*.stories.svelte', '**/*.exhibits.ts', 'src/lib/_test/**', 'src/lib/_storybook/**', 'e2e/**'];

/** How the code is written (docs/CODEQUALITY.md); each says what to do instead. */
const syntax = (selector, message) => ({ selector, message });
const WRITTEN = [
    syntax(
        `ExportNamedDeclaration > VariableDeclaration > VariableDeclarator[init.type='NewExpression'][init.callee.name=/^[A-Z]/]:not([init.callee.name=/^(Set|Map|WeakMap|WeakSet|RegExp)$/])`,
        'A service is built by its scope (app/services.ts), never exported as an instance.'
    ),
    syntax("NewExpression[callee.name='DisposableManager']", 'Teardown goes through Lifecycle (core/lifecycle.ts).'),
    syntax(
        'MemberExpression[object.name=/^(window|globalThis)$/][property.name=/^(addEventListener|removeEventListener|devicePixelRatio|innerWidth|innerHeight|matchMedia|open|print|location)$/]',
        'Speak to the page through the BrowserService (core/runtime/browser-service.ts).'
    ),
    syntax(
        'MemberExpression[property.name=/^(getItem|setItem|removeItem)$/], Identifier[name=/^(localStorage|sessionStorage)$/]',
        'Anything kept between visits lives in a repository class (core/repository.ts).'
    )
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
        plugins: { oop },
        rules: {
            // the object-oriented rules (scripts/eslint-oop.mjs); old breaks are the baseline in eslint-suppressions.json
            'oop/constructor-props': 'error',
            'oop/no-object-of-functions': 'error',
            'oop/no-closure-props': 'error',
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
