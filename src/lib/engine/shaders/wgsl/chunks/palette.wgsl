// Dystopia palette shared across the scene.
const CRIMSON = vec3<f32>(1.0, 0.04, 0.07);
const EMBER = vec3<f32>(1.0, 0.32, 0.06);
// Three owners of colour, each its own family (docs/features/rendering.md):
//   OURS    what we make (our ground, ways, paths, portal): the one clean warm white,
//           the brightest light in the city. Nothing else uses it. (`OURS` in effects/turn.ts)
//   WORLD   what the city is: steel, rust, brick and dim lamp-light, never brighter than ours.
//   WATCHER what it grows: crimson, blood and ember (chunks/watcher-skin.wgsl), and bone.
const OUR_LIGHT = vec3<f32>(1.0, 0.82, 0.6);
const LAMP = vec3<f32>(0.78, 0.5, 0.28);
const BONE = vec3<f32>(0.8, 0.66, 0.58);
const STEEL = vec3<f32>(0.5, 0.52, 0.56);
const RUST = vec3<f32>(0.42, 0.16, 0.06);
const BRICK = vec3<f32>(0.3, 0.1, 0.08);
const SODIUM = vec3<f32>(0.95, 0.42, 0.12);
//   ARCADE  the arcade's own neon, indoors only (`visit/arcade/theme.ts` is its twin): cyan, magenta,
//           amber and violet on dark. Never the Watcher's reds, never the street's sodium.
const ARC_CYAN = vec3<f32>(0.2, 0.9, 1.0);
const ARC_PINK = vec3<f32>(1.0, 0.25, 0.65);
const ARC_AMBER = vec3<f32>(1.0, 0.62, 0.15);
const ARC_VIOLET = vec3<f32>(0.75, 0.4, 1.0);

/** Double "lub-dub" heartbeat envelope for phase `t` (one beat per unit). */
fn heartbeat(t: f32) -> f32 {
    let p = fract(t);
    let lubT = (p - 0.05) * 22.0;
    let dubT = (p - 0.22) * 26.0;
    let lub = exp(-lubT * lubT);
    let dub = exp(-dubT * dubT) * 0.65;
    return lub + dub;
}
