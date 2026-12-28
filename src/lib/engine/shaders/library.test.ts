import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { MAW } from '#lib/engine/voxels/figures/maw';
import { SHADERS, ShaderLibrary } from './library';

/** A number as WGSL source has it here: always with a point. */
const wgslFloat = (v: number) => (Number.isInteger(v) ? v.toFixed(1) : String(v));

/** Module-scope declarations a composed WGSL source introduces. */
const declarations = (source: string) => [...source.matchAll(/^\s*(?:fn|struct|const)\s+(\w+)/gm)].map((m) => m[1]);

/**
 * A subset of WGSL's reserved words that read like ordinary variable names. Node can't
 * compile WGSL, and one bad module invalidates the whole frame (black screen).
 */
const RESERVED =
    /\b(?:let|var(?:<\w+>)?|const|fn|struct)\s+(?:active|attribute|common|filter|from|handle|layout|match|meta|mod|module|move|new|partition|patch|precision|ref|resource|self|set|shared|smooth|target|type|use|varying)\b/;

describe('ShaderLibrary (bundled WGSL)', () => {
    const manager = new ShaderLibrary();

    describe.each(SHADERS)('%s', (name) => {
        const { vertexSource, fragmentSource } = manager.get(name);

        it('has fully resolved includes', () => {
            expect(vertexSource).not.toContain('#include');
            expect(fragmentSource).not.toContain('#include');
        });

        it('defines the entry points Lite expects', () => {
            expect(vertexSource).toMatch(/@vertex\s+fn mainVertex\(input: VertexInput\)/);
            expect(fragmentSource).toMatch(/@fragment\s+fn mainFragment\(input: VertexOutput\)/);
        });

        it.each(['vertex', 'fragment'] as const)('%s stage has no duplicate declarations', (stage) => {
            const names = declarations(stage === 'vertex' ? vertexSource : fragmentSource);
            expect(names.length).toBeGreaterThan(0);
            expect(new Set(names).size).toBe(names.length);
        });

        it('only reads varyings that VertexOutput declares', () => {
            const struct = vertexSource.match(/struct VertexOutput \{([^}]*)\}/)![1];
            const fields = new Set([...struct.matchAll(/(\w+)\s*:/g)].map((m) => m[1]));
            const main = fragmentSource.slice(fragmentSource.indexOf('fn mainFragment'));
            const read = [...main.matchAll(/\binput\.(\w+)/g)].map((m) => m[1]);
            expect(read.filter((name) => !fields.has(name))).toEqual([]);
        });

        it('declares no reserved words as identifiers', () => {
            for (const source of [vertexSource, fragmentSource]) {
                expect(source).not.toMatch(RESERVED);
            }
        });

        it('does not declare anything Lite generates in its prelude', () => {
            for (const source of [vertexSource, fragmentSource]) {
                expect(source).not.toMatch(/struct\s+(VertexInput|ShaderUniforms|ShaderSystemUniforms)\b/);
                expect(source).not.toMatch(/@group\(/);
                expect(source).not.toMatch(/\bvar<uniform>/);
            }
        });

        it('contains no GLSL leftovers', () => {
            for (const source of [vertexSource, fragmentSource]) {
                expect(source).not.toMatch(/\b(gl_Position|gl_FragColor|attribute|varying|uniform|precision)\b|\bvec[234]\(|void main/);
            }
        });

        it('declares the same VertexOutput struct in both stages', () => {
            const struct = (source: string) => source.match(/struct VertexOutput \{[^}]*\}/)?.[0];
            expect(struct(vertexSource)).toBeDefined();
            expect(struct(vertexSource)).toBe(struct(fragmentSource));
        });
    });

    it('caches composed sources', () => {
        expect(manager.get('ocean')).toBe(manager.get('ocean'));
    });

    it('composes injected sources', () => {
        const custom = new ShaderLibrary({
            stages: {
                './wgsl/ocean.vertex.wgsl': '#include<common>\nV',
                './wgsl/ocean.fragment.wgsl': '#include<common>\nF'
            },
            chunks: { './wgsl/chunks/common.wgsl': 'C' }
        });
        expect(custom.get('ocean')).toEqual({ vertexSource: 'C\nV', fragmentSource: 'C\nF' });
    });

    it('throws a clear error when a stage is missing', () => {
        const custom = new ShaderLibrary({ stages: { './wgsl/sky.vertex.wgsl': 'V' }, chunks: {} });
        expect(() => custom.get('sky')).toThrow('Missing fragment shader for "sky"');
    });
});

describe('light swelling through the lattice', () => {
    const manager = new ShaderLibrary();
    const SKINS = ['lattice', 'place', 'pods'] as const;
    const call = (source: string) => {
        const from = source.indexOf('let swell = swellLight(');
        return source.slice(from, source.indexOf(';', from));
    };

    it.each(SKINS)('%s carries a swell of light, and moves no cube for it', (name) => {
        const { vertexSource, fragmentSource } = manager.get(name);
        expect(call(fragmentSource)).toContain('time');
        expect(vertexSource).not.toContain('swellLight');
        expect(vertexSource).not.toMatch(/cellPhase|structureRipple/);
    });

    it('runs along each structure from its root, each in its own time', () => {
        expect(call(manager.get('lattice').fragmentSource)).toContain('swellLight(input.vAlong, input.vWorldPos, input.vSeed, time)');
        const { fragmentSource } = manager.get('lattice');
        const chunk = fragmentSource.slice(fragmentSource.indexOf('fn swellLight'));
        const body = chunk.slice(0, chunk.indexOf('fn mainFragment'));
        expect(body).toMatch(/pace = [^;]*seed/);
        expect(body).toMatch(/own \* 6\.2831/);
        // travelling: the crests move along the run as time passes
        expect(body).toMatch(/bent \* 18\.8496 - time/);
        expect(manager.get('place').fragmentSource).toContain('fract(input.vSeed * 0.6180339');
    });

    it('brightens a tendril as the hunt closes, in light only, and does nothing at patrol', () => {
        const { vertexSource, fragmentSource } = manager.get('lattice');
        const from = fragmentSource.indexOf('if (tendril) {');
        const block = fragmentSource.slice(from, fragmentSource.indexOf('// a door', from));
        // every term of it is scaled by the hunt, so 0 leaves the colour as it was
        for (const line of block.split('\n').filter((l) => l.includes('col +='))) {
            expect(line).toContain('shaderUniforms.menace');
        }
        // it runs along the tendril and in time, and never moves a cube
        expect(block).toMatch(/vAlong \* 9\.0 - time/);
        expect(vertexSource).not.toContain('menace');
    });
});

describe('the Watcher’s maw on the tower', () => {
    const { fragmentSource } = new ShaderLibrary().get('monolith');

    it('mirrors the rings and numbers of the shared face', () => {
        MAW.rings.forEach((ring, i) => {
            const row = `vec3<f32>(${[ring.out, ring.in, ring.teeth].map(wgslFloat).join(', ')})`;
            expect(fragmentSource, `ring ${i}`).toContain(row);
        });
        expect(fragmentSource).toContain(`MAW_WIDE: f32 = ${wgslFloat(MAW.wide)}`);
        expect(fragmentSource).toContain(`MAW_THROAT: f32 = ${wgslFloat(MAW.throat)}`);
        expect(fragmentSource).toContain(`MAW_IRIS: f32 = ${wgslFloat(MAW.iris)}`);
        // the same jaw as `jaw()`: a stare gapes, half an open lid parts them
        expect(fragmentSource).toMatch(/shut = 1\.0 - clamp\(max\(stare, lid \* 0\.5\), 0\.0, 1\.0\)/);
    });

    it('is drawn in the Watcher’s skin', () => {
        expect(fragmentSource).toContain('fn fangTip(');
        const face = fragmentSource.slice(fragmentSource.indexOf('fn opticalArray('), fragmentSource.indexOf('@fragment'));
        // drawn in the skin, with embers in the teeth and a smouldering throat: no outline-on-black
        expect(face).toContain('emberOf(');
        expect(face).toContain('smoulder');
        expect(face).not.toMatch(/Stone lids|segMask/);
        // derivatives are not allowed where it is called from (a branch)
        expect(face).not.toMatch(/fwidth|dpdx|dpdy/);
    });
});

describe('the Watcher’s teeth are not the gum’s colour', () => {
    const manager = new ShaderLibrary();
    const teeth = (name: 'monolith' | 'watcher' | 'town', marker: string) => {
        const { fragmentSource } = manager.get(name);
        const from = fragmentSource.indexOf(marker);
        return fragmentSource.slice(from, from + 900);
    };

    it('watcher lights its teeth rust to bone to ember', () => {
        const body = teeth('watcher', 'let toothLight');
        for (const c of ['RUST', 'BONE', 'EMBER']) expect(body, c).toContain(c);
    });

    it('the tower’s maw has dull bone in veined gum: no outline, no yellow, many teeth', () => {
        const { fragmentSource } = manager.get('monolith');
        const from = fragmentSource.indexOf('fn opticalArray');
        const body = fragmentSource.slice(from, fragmentSource.indexOf('@fragment', from));
        for (const c of ['bone', 'gum', 'veinsOf', 'BLOOD']) expect(body, c).toContain(c);
        for (const c of ['WARM_WHITE', 'EMBER_HOT', 'toothLight']) expect(body, c).not.toContain(c);
        expect(body).not.toMatch(/\bEMBER\b/);
        // the teeth in the shader are the ones `MAW` defines
        for (const { teeth } of MAW.rings) expect(fragmentSource).toContain(`${teeth}.0)`);
        expect(MAW.rings.map((r) => r.teeth)).toEqual([12, 9, 7]);
    });

    it('town makes its teeth pale bone stained at the root, with a blood point, with embers waking in them', () => {
        const body = teeth('town', 'if (isMaterial(kind, TOOTH))');
        for (const c of ['charBody', 'bone', 'BLOOD', 'emberOf']) expect(body, c).toContain(c);
        expect(body).not.toContain('WARM_WHITE');
    });

    it('lights the teeth well above the gum, so they read as teeth', () => {
        const wgsl = readFileSync('src/lib/engine/shaders/wgsl/town.fragment.wgsl', 'utf8');
        const vec = (name: string) =>
            /vec3<f32>\(([^)]*)\)/
                .exec(new RegExp(`const ${name} = vec3<f32>\\([^)]*\\);`).exec(wgsl)![0])![1]
                .split(',')
                .map(Number);
        const luma = ([r, g, b]: number[]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
        const gain = (name: string) => Number(new RegExp(`const ${name}: f32 = ([\\d.]+);`).exec(wgsl)![1]);
        expect(luma(vec('FANG')) * gain('TOOTH_GAIN')).toBeGreaterThan(0.85);
        expect(gain('TOOTH_GAIN') / gain('GUM_GAIN')).toBeGreaterThanOrEqual(2);
    });

    it('runs a code scan over the gum and teeth, still when the jaws are held still', () => {
        const wgsl = readFileSync('src/lib/engine/shaders/wgsl/town.fragment.wgsl', 'utf8');
        const scan = wgsl.slice(wgsl.indexOf('fn codeScan'), wgsl.indexOf('@fragment'));
        expect(scan).toContain('shaderUniforms.gnash');
        expect(teeth('town', 'if (isMaterial(kind, TOOTH))')).toContain('codeScan');
        expect(teeth('town', 'if (isMaterial(kind, GUM))')).toContain('codeScan');
    });

    it('keeps the gum in the Watcher’s skin, not bone', () => {
        const gum = teeth('town', 'if (isMaterial(kind, GUM))').split('if (isMaterial(kind, TOOTH))')[0];
        expect(gum).toContain('skinOf');
        expect(gum).not.toContain('WARM_WHITE');
    });
});

describe('the eyes set on the lattice', () => {
    const manager = new ShaderLibrary();

    it('burn as the hunt closes, blink, and turn their slit toward you in the vertex shader', () => {
        const { fragmentSource, vertexSource } = manager.get('lattice');
        const from = fragmentSource.indexOf('if (input.vKind > 15.5)');
        const block = fragmentSource.slice(from, fragmentSource.indexOf('// the front of the change', from));
        expect(block).toContain('shaderUniforms.menace');
        expect(block).toContain('blink');
        expect(vertexSource).toMatch(/kind > 15\.5 && kind < 16\.5 && along > 0\.5/);
        expect(vertexSource).toContain('shaderSystem.cameraPosition');
    });

    it('are not the visitor: the avatar branch stops short of them', () => {
        const { fragmentSource } = manager.get('lattice');
        expect(fragmentSource).toContain('input.vKind > 13.5 && input.vKind < 15.5');
    });
});

describe('the town sway', () => {
    const { vertexSource } = new ShaderLibrary().get('town');

    it('roots what stands at the floor: decks and building feet hold still, tentacles do not', () => {
        expect(vertexSource).toMatch(/rooted = select\(select\(smoothstep\(SWAY_FROM, SWAY_FULL, centre\.y\), 1\.0, tentacle\), 0\.0, cinder\)/);
        expect(vertexSource).toMatch(/reach = [^;]*\* rooted;/);
        // the wards' floor is 5.6: a stand on it is well under where the sway begins
        expect(Number(/SWAY_FROM = ([\d.]+)/.exec(vertexSource)![1])).toBeGreaterThan(5.6 + 4);
    });
});

describe('what the Watcher grows wears one skin', () => {
    const manager = new ShaderLibrary();

    it('dresses a machine in the skin, never white, but for the leader’s crown', () => {
        const { fragmentSource } = manager.get('pods');
        expect(fragmentSource).toContain('fn skinOf(');
        const body = fragmentSource.slice(fragmentSource.indexOf('fn mainFragment'));
        expect(body).toContain('skinOf(');
        // the one warm white left is the crown, the controller
        expect(body.match(/WARM_WHITE/g)).toBeNull();
        expect(body).toContain('vec3<f32>(1.0, 0.92, 0.6)');
    });

    it('lays the pavement dark, cool and matte: stone underfoot takes no warm tint', () => {
        const { fragmentSource } = manager.get('town');
        const line = fragmentSource.split('\n').find((l) => l.includes('if (walked)'))!;
        expect(fragmentSource).toContain('let walked = isMaterial(kind, STONE) && n.y > 0.5');
        const [r, , b] = /vec3<f32>\(([\d.]+), ([\d.]+), ([\d.]+)\)/.exec(line)!.slice(1).map(Number);
        expect(b).toBeGreaterThan(r);
        expect(Math.max(r, b)).toBeLessThan(0.1);
    });

    it('takes the gold out of the lamplight on the pavement and the paved ground, and out of the ground’s pools', () => {
        const { fragmentSource } = manager.get('town');
        expect(fragmentSource).toContain('if (walked || (isMaterial(kind, GROUND) && n.y > 0.5))');
        expect(fragmentSource).toContain('col += shone * fall * fall');
        expect(fragmentSource).toContain('var pool = vec3<f32>(0.5, 0.6, 0.78);');
    });

    it('glitches as a smooth wave climbing up, never as beats, blinks or screen tears', () => {
        const { vertexSource, fragmentSource } = manager.get('town');
        const wave = vertexSource.slice(vertexSource.indexOf('fn waveOf('));
        const body = wave.slice(0, wave.indexOf('\n}\n'));
        // one pulse climbing from the ground, eased: slow while it runs
        expect(body).toContain('up - front');
        expect(body).toContain('smoothstep(0.0, 1.0, run)');
        expect(body).not.toMatch(/round\(|\bstep\(|blink/);
        expect(vertexSource).not.toMatch(/fn tornBy|fn stutterOf|fn glitchOf|fn blinkOf/);
        expect(fragmentSource).toMatch(/red \* /);
    });

    it.each(['lattice', 'town', 'pods', 'monolith', 'watcher', 'throat'] as const)('%s wears it: char, embers and flesh, with no thin outline lines', (name) => {
        const { fragmentSource } = manager.get(name);
        expect(fragmentSource).toContain('fn emberOf(');
        expect(fragmentSource).toContain('fn charBody(');
        expect(fragmentSource).toContain('fn veinsOf(');
    });
});

describe('our structures ripple now and then', () => {
    const manager = new ShaderLibrary();

    it('runs a smooth ring of size across them, on its own clock, for ours only', () => {
        const { vertexSource } = manager.get('lattice');
        expect(vertexSource).toContain('fn rippleOf(');
        // each stretch has its own source and time, from where it stands
        expect(vertexSource).toMatch(/zone = floor\(centre\.xz/);
        expect(Number(/RIPPLE_EVERY = ([\d.]+)/.exec(vertexSource)![1])).toBeGreaterThan(3);
        // a ring with a front that travels, a swell and no jumping: nothing stepped, blinked or flashed
        expect(vertexSource).toMatch(/front = age \* RIPPLE_SPEED/);
        expect(vertexSource).toMatch(/exp\(-band \* band\)/);
        const ripple = vertexSource.slice(vertexSource.indexOf('fn rippleOf('));
        expect(ripple.slice(0, ripple.indexOf('\n}\n'))).not.toMatch(/\bround\(|blink|\bstep\(/);
        expect(vertexSource).toMatch(/swollen = select\(1\.0, ripple\.scale, ours\)/);
        expect(vertexSource).toMatch(/ours = distance\(shaderUniforms\.calmAccent\.rgb, shaderUniforms\.accent\.rgb\)/);
    });

    it('washes the ring through in colour, in the ward palette', () => {
        const { fragmentSource } = manager.get('lattice');
        const from = fragmentSource.indexOf('our light rippling');
        const block = fragmentSource.slice(from, fragmentSource.indexOf('// the front of the change', from));
        expect(block).toContain('input.vGlitch');
        expect(block).toMatch(/time \* 2\.0/);
        expect(block).toContain('SODIUM');
    });

    it('lays the ground we walk on as the old ground was: dark tiles lit along their edges', () => {
        const { fragmentSource } = manager.get('town');
        const from = fragmentSource.indexOf('the ground we walk on');
        const block = fragmentSource.slice(from, fragmentSource.indexOf('// wet roofs', from));
        expect(block).toContain('carried');
        expect(block).toContain('LAMP');
        expect(block).toMatch(/input\.vWorldPos\.y < 8\.0/);
    });

    it('burns the hold of a bay with embers and a wash of heat, in no black and red', () => {
        const { fragmentSource } = manager.get('town');
        const from = fragmentSource.indexOf('if (isMaterial(kind, CINDER)');
        const block = fragmentSource.slice(from, fragmentSource.indexOf('// what comes out of that dark', from));
        expect(block).toContain('emberOf(');
        expect(block).toContain('charBody(');
        // the wash is the skin's own: heat running out along the hold, in time
        const { fragmentSource: all } = manager.get('town');
        expect(all).toContain('fn swellOf(');
        expect(all).toMatch(/along \* 7\.0 - time \* 1\.1/);
    });
});

describe('the Watcher’s skin is dim, fleshy and alive', () => {
    const { fragmentSource } = new ShaderLibrary().get('pods');

    it('is kept under a ceiling, mostly flesh, with a swell, ripples and a faint crackle', () => {
        expect(Number(/DIM = ([\d.]+)/.exec(fragmentSource)![1])).toBeLessThanOrEqual(0.5);
        // mostly flesh: the patch threshold sits low
        expect(Number(/flesh = smoothstep\(([\d.]+),/.exec(fragmentSource)![1])).toBeLessThan(0.4);
        // the sea's way: a long crest with ripples riding on it
        const swell = fragmentSource.slice(fragmentSource.indexOf('fn swellOf('));
        expect(swell.slice(0, swell.indexOf('\n}\n'))).toMatch(/crest[\s\S]*ripple/);
        expect(fragmentSource).toContain('let spark');
    });

    it('burns the leader’s crown dimly: warm, never a white blaze', () => {
        const crown = /var crown = vec3<f32>\(1\.0, 0\.92, 0\.6\) \* \(([\d.]+) \+ ([\d.]+) \* flare\)/.exec(fragmentSource)!;
        expect(Number(crown[1]) + Number(crown[2])).toBeLessThan(1.3);
        // a new leader's crown flashes, and the flash is its own term, gone as the leadership settles
        expect(fragmentSource).toMatch(/crown \+= [^;]*\* flash/);
    });
});

describe('the sky over a falling street', () => {
    const sky = readFileSync('src/lib/engine/shaders/wgsl/sky.fragment.wgsl', 'utf8');

    it('keeps the sky and draws a voxel chasm with lightning and static only below the horizon', () => {
        expect(sky).toContain('fn chasmOf');
        expect(sky).toContain('if (dir.y < 0.0 && shaderUniforms.chasm > 0.001)');
        expect(sky).toContain('shaderUniforms.jitter');
        expect(sky).not.toMatch(/floor\(time \* (?:[4-9]|\d\d)/);
    });

    it('is a canyon: terraces stepping a hundred and fifty metres down to a gorge, with lightning crawling its walls', () => {
        expect(sky).toMatch(/const CANYON_DEEP: f32 = 1[5-9]\d\.0;/);
        expect(sky).toContain('fn canyonLevel');
        expect(sky).toContain('canyonLevel(p.xz)');
        expect(sky).toContain('wallArc(');
        // the arcs step a couple of times a second, never strobe
        expect(sky).toMatch(/let tick = floor\(time \* 2\.0 \* jitter\)/);
    });
});
