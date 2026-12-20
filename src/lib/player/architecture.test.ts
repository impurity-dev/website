import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const LIB = join(process.cwd(), 'src/lib');
const sources = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
        const path = join(dir, entry.name);
        if (entry.isDirectory()) return sources(path);
        return /\.(ts|svelte)$/.test(entry.name) && !/\.test\./.test(entry.name) ? [path] : [];
    });

describe('the player layer', () => {
    it('is imported by nothing below it', () => {
        const below = ['core', 'content', 'engine', 'sims', 'kit', 'visit', 'resume'];
        const importers = below.flatMap((layer) => sources(join(LIB, layer)).filter((file) => /from '#lib\/player[/']/.test(readFileSync(file, 'utf8'))));

        expect(importers).toEqual([]);
    });

    it('reads nothing of the world, a trip or the arrival: it hears the bus', () => {
        const wrong = sources(join(LIB, 'player')).filter((file) => /#lib\/app\/|\bWarp\b|\bIntro\b|\bWorldHost\b/.test(readFileSync(file, 'utf8')));

        expect(wrong).toEqual([]);
    });

    it('hands the world to no part as `this`: each takes the narrow view it needs', () => {
        const wrong = sources(join(LIB, 'player')).filter((file) => /\bworld: this\b/.test(readFileSync(file, 'utf8')));

        expect(wrong).toEqual([]);
    });

    it('has the host reach the visitor only through `player`, never its parts as members of its own', () => {
        const host = readFileSync(join(LIB, 'app/world/host.ts'), 'utf8');

        expect(host).not.toMatch(/^ {4}(?:readonly |private )?(?:camera|viewModel|headLook|characterController|parallax)\s*[:=]/m);
    });
});
