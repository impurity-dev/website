// Dystopia palette shared across the scene.
const CRIMSON = vec3<f32>(1.0, 0.04, 0.07);
const EMBER = vec3<f32>(1.0, 0.32, 0.06);
const SODIUM = vec3<f32>(0.95, 0.42, 0.12);

/** Double "lub-dub" heartbeat envelope for phase `t` (one beat per unit). */
fn heartbeat(t: f32) -> f32 {
    let p = fract(t);
    let lubT = (p - 0.05) * 22.0;
    let dubT = (p - 0.22) * 26.0;
    let lub = exp(-lubT * lubT);
    let dub = exp(-dubT * dubT) * 0.65;
    return lub + dub;
}
