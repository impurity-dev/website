import type { StorybookConfig } from '@storybook/sveltekit';

const config: StorybookConfig = {
    stories: ['../src/**/*.stories.svelte'],
    addons: ['@storybook/addon-a11y', '@storybook/addon-docs'],
    staticDirs: ['../static'],
    framework: '@storybook/sveltekit',
    core: { disableTelemetry: true }
};

export default config;
