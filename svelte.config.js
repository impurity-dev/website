import { mdsvex } from 'mdsvex';
import adapter from '@sveltejs/adapter-static';

/** @type {import('@sveltejs/kit').Config} */
const config = {
	compilerOptions: {
		// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
		runes: ({ filename }) => (filename.split(/[/\\]/).includes('node_modules') ? undefined : true)
	},
	kit: {
		// Plain files, so any static host can serve the site. Both pages are drawn at build
		// time; the terminal version then runs entirely in the browser.
		adapter: adapter({ fallback: '404.html' }),
		// GitHub Pages serves a project site from /<repo>; the deploy workflow sets this
		paths: { base: process.env.BASE_PATH ?? '' }
	},
	preprocess: [mdsvex({ extensions: ['.svx', '.md'] })],
	extensions: ['.svelte', '.svx', '.md']
};

export default config;
