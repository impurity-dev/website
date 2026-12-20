import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BUILD } from '#lib/engine/effects/build';
import { FORM, FORM_GREEN, FORM_JITTER, formedAt, formSeconds, LAMP_TAKES, litAt, powerAt } from './form';

const shader = (name: string) => readFileSync(`src/lib/engine/shaders/wgsl/${name}`, 'utf8');

describe('your arms built in', () => {
    it('builds elbow to fingertips, the first time whole, after a trip quick', () => {
        expect(formedAt(0, FORM.full.build)).toBeLessThan(formedAt(0.5, FORM.full.build));
        expect(formedAt(0.5, FORM.full.build)).toBeLessThan(formedAt(1, FORM.full.build));
        expect(formSeconds(FORM.quick.build)).toBeLessThan(formSeconds(FORM.full.build));
        // a moment, not a wait
        expect(formSeconds(FORM.full.build) + FORM.full.boot).toBeLessThan(3);
        expect(formSeconds(FORM.full.build)).toBeGreaterThanOrEqual(formedAt(1, FORM.full.build) + BUILD.pop);
    });

    it('powers the deck on up the arm, every lamp lit by the end', () => {
        expect(powerAt(0, FORM.full.boot)).toBe(0);
        expect(litAt(0.2, powerAt(FORM.full.boot * 0.1, FORM.full.boot))).toBe(false);
        expect(litAt(0.2, powerAt(FORM.full.boot * 0.5, FORM.full.boot))).toBe(true);
        expect(litAt(1, powerAt(FORM.full.boot, FORM.full.boot))).toBe(true);
        expect(litAt(1, powerAt(FORM.full.boot * 0.9, FORM.full.boot))).toBe(false);
    });

    it('is worked out the same way by the shaders, in the deck green', () => {
        const vertex = shader('arms.vertex.wgsl');
        const fragment = shader('arms.fragment.wgsl');
        expect(vertex).toMatch(new RegExp(`const FORM_JITTER = ${FORM_JITTER};`));
        expect(vertex).toContain('along * shaderUniforms.formLength + FORM_JITTER');
        expect(vertex).toContain('#include<come-in>');
        expect(vertex).toContain('shaderUniforms.formed < 1000.0');
        expect(fragment).toContain(`const FORM_GREEN = vec3<f32>(${FORM_GREEN.join(', ')});`);
        expect(fragment).toContain(`const LAMP_TAKES = ${LAMP_TAKES};`);
        expect(fragment).toContain('power >= along + LAMP_TAKES');
        // not the world's cyan
        expect(FORM_GREEN[1]).toBeGreaterThan(FORM_GREEN[2]);
    });
});
