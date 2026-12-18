import prettier from 'eslint-config-prettier';
import path from 'node:path';
import { includeIgnoreFile } from '@eslint/compat';
import js from '@eslint/js';
import svelte from 'eslint-plugin-svelte';
import { defineConfig } from 'eslint/config';
import globals from 'globals';
import ts from 'typescript-eslint';

const gitignorePath = path.resolve(import.meta.dirname, '.gitignore');

export default defineConfig(
	includeIgnoreFile(gitignorePath),
	// `.storybook` is outside the tsconfig, which the typed Svelte rules need
	{ ignores: ['.claude/**', '.storybook/**/*.svelte'] },
	js.configs.recommended,
	ts.configs.recommended,
	svelte.configs.recommended,
	prettier,
	svelte.configs.prettier,
	{
		// a disable comment that hides nothing is an error (`architecture.test.ts` forbids them all)
		linterOptions: { reportUnusedDisableDirectives: 'error' },
		languageOptions: { globals: { ...globals.browser, ...globals.node } },
		rules: {
			// typescript-eslint strongly recommend that you do not use the no-undef lint rule on TypeScript projects.
			// see: https://typescript-eslint.io/troubleshooting/faqs/eslint/#i-get-errors-from-the-no-undef-rule-about-global-variables-not-being-defined-even-though-there-are-no-typescript-errors
			'no-undef': 'off',
			// reads types with the project's TypeScript (7.1), whose API it does not know yet; typescript-eslint
			// runs on its own TypeScript 6 (`.pnpmfile.cjs`). Turn on again when eslint-plugin-svelte supports 7.1.
			'svelte/no-unused-props': 'off',
			'svelte/no-navigation-without-resolve': 'off'
		}
	},
	{
		files: ['**/*.svelte', '**/*.svelte.ts', '**/*.svelte.js'],
		languageOptions: {
			parserOptions: {
				projectService: true,
				extraFileExtensions: ['.svelte'],
				parser: ts.parser
			}
		}
	},
	{
		// one import style: `#lib/...`, relative only inside one folder (`./x`)
		files: ['src/lib/**/*.{ts,svelte}'],
		ignores: ['**/*.test.ts', '**/*.stories.svelte', '**/*.exhibits.ts', 'src/lib/test/**'],
		rules: {
			'no-restricted-imports': [
				'error',
				{
					patterns: [
						{ group: ['../*'], message: 'Import from #lib/... (relative only as ./x).' }
					]
				}
			]
		}
	},
	{
		// Override or add rule settings here, such as:
		// 'svelte/button-has-type': 'error'
		rules: {}
	}
);
