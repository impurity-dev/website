import type { Preview } from '@storybook/sveltekit';
import '@fontsource/jetbrains-mono/400.css';
import '@fontsource/jetbrains-mono/700.css';
import '../src/routes/layout.css';
import WindowDecorator from './WindowDecorator.svelte';

const preview: Preview = {
    decorators: [() => ({ Component: WindowDecorator })],
    parameters: {
        layout: 'fullscreen',
        backgrounds: {
            options: { game: { name: 'game', value: '#05070a' } }
        },
        controls: { expanded: true }
    },
    initialGlobals: { backgrounds: { value: 'game' } }
};

export default preview;
