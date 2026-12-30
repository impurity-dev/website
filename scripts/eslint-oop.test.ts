import { RuleTester } from 'eslint';
import ts from 'typescript-eslint';
import { describe, expect, it } from 'vitest';
import oop from './eslint-oop.mjs';

const tester = new RuleTester({ languageOptions: { parser: ts.parser } });

describe('eslint-oop', () => {
    it('constructor-props: nothing, or one `props: <Class>Props`', () => {
        tester.run('constructor-props', oop.rules['constructor-props'], {
            valid: ['class A { constructor() {} }', 'class A { constructor(props: AProps) {} }', 'class A { constructor(private readonly props: AProps) {} }'],
            invalid: [
                { code: 'class A { constructor(a: number) {} }', errors: 1 },
                { code: 'class A { constructor(props: BProps) {} }', errors: 1 },
                { code: 'class A { constructor(props: { x: number }) {} }', errors: 1 },
                { code: 'class A { constructor(private readonly props: AProps, x: number) {} }', errors: 1 },
                { code: 'class A { constructor(private readonly other: AProps) {} }', errors: 1 }
            ]
        });
        expect(true).toBe(true);
    });

    it('no-object-of-functions: an exported function returning an object of functions', () => {
        tester.run('no-object-of-functions', oop.rules['no-object-of-functions'], {
            valid: [
                'export function a() { return { x: 1 }; }',
                'function a() { return { play() {} }; }',
                'export const a = () => ({ x: 1, y: [] });',
                'export function a() { return { root: 1, hook: () => 1 }; }',
                'export function a() { const f = () => ({ play() {} }); return 1; }',
                'export const a = (): Record<string, () => number> => ({ x: () => 1 });'
            ],
            invalid: [
                { code: 'export function a() { return { play() {}, stop() {} }; }', errors: 1 },
                { code: 'export const a = () => ({ play: () => 1, stop: () => 2 });', errors: 1 },
                { code: 'export function a() { const stop = () => {}; return { stop, stop2: stop }; }', errors: 1 },
                { code: 'export function a() { function stop() {} return { stop, x: stop } as const; }', errors: 1 }
            ]
        });
        expect(true).toBe(true);
    });

    it('no-closure-props: a *Props function member must return void', () => {
        tester.run('no-closure-props', oop.rules['no-closure-props'], {
            valid: [
                'interface AProps { onLap: () => void }',
                'interface AProps { n: number; onLap?: (n: number) => void }',
                'interface Other { read: () => number }',
                'type AProps = { onLap(): void }'
            ],
            invalid: [
                { code: 'interface AProps { read: () => number }', errors: 1 },
                { code: 'interface AProps { read?: (() => number) | undefined }', errors: 1 },
                { code: 'type AProps = { read: () => string }', errors: 1 },
                { code: 'interface AProps { read(): number }', errors: 1 }
            ]
        });
        expect(true).toBe(true);
    });
});
