/**
 * An "About" panel beside Controls and Code: the story's own documentation (where its code is,
 * what it is, who uses it), so it can be read next to the part, not only on the section's Docs
 * page. The words are `parameters.docs.description.story`, written by `exhibits.test.ts`.
 */
import React from 'react';
import { AddonPanel } from 'storybook/internal/components';
import { addons, types, useParameter } from 'storybook/manager-api';

const h = React.createElement;

/** `code` and **bold** in one line of the words. */
const inline = (text: string) =>
    text.split(/(`[^`]+`|\*\*[^*]+\*\*)/g).map((part, i) =>
        part.startsWith('`')
            ? h(
                  'code',
                  {
                      key: i,
                      style: { background: 'rgba(128,128,128,0.2)', padding: '0 3px' }
                  },
                  part.slice(1, -1)
              )
            : part.startsWith('**')
              ? h('strong', { key: i }, inline(part.slice(2, -2)))
              : part
    );

/** Paragraphs, and "- " lines as a list. */
const blocks = (text: string) =>
    text.split(/\n\n+/).map((block, i) => {
        const lines = block.split('\n');
        return lines.every((l) => l.startsWith('- '))
            ? h(
                  'ul',
                  { key: i, style: { paddingLeft: 18, margin: '8px 0' } },
                  lines.map((l, j) => h('li', { key: j }, inline(l.slice(2))))
              )
            : h(
                  'p',
                  { key: i, style: { margin: '8px 0', lineHeight: 1.5 } },
                  lines.flatMap((l, j) => (j ? [h('br', { key: `b${j}` }), ...inline(l)] : inline(l)))
              );
    });

const About = () => {
    const docs = useParameter<{ description?: { story?: string } }>('docs');
    const text = docs?.description?.story;
    return h('div', { style: { padding: 16, fontSize: 13, maxWidth: 900 } }, text ? blocks(text) : h('p', null, 'Nothing written about this story yet.'));
};

addons.register('website/about', () => {
    addons.add('website/about/panel', {
        type: types.PANEL,
        title: 'About',
        render: ({ active }: { active?: boolean }) => h(AddonPanel, { active: !!active }, h(About)),
        paramKey: 'docs'
    });
});
