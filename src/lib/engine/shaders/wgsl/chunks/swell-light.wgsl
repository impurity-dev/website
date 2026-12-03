// Light running through a structure the way a swell runs over the sea: long crests with
// shorter ones riding between, wandering as they go. Nothing moves but the light. Every
// structure has its own pace and its own place in the cycle, from its seed, so no two pulse
// together, while the cubes of one carry the same wave from one to the next.

// `run` is how far along the structure a point is (about 0 root .. 1 far end).
// Returns 0 in the dark between crests .. 1 on a crest.
fn swellLight(run: f32, at: vec3<f32>, seed: f32, time: f32) -> f32 {
    let own = fract(seed * 7.31);
    let pace = 0.55 + 0.6 * fract(seed * 5.13);
    // the sea's trick: bend what the waves run over, so that the crests are never ruled lines
    let bent = run
        + 0.030 * sin(at.y * 0.071 + time * 0.31 + seed * 9.0)
        + 0.022 * sin((at.x + at.z) * 0.093 - time * 0.23 + seed * 4.0);
    let long = 0.5 + 0.5 * sin(bent * 18.8496 - time * 1.35 * pace + own * 6.2831);
    let short = 0.5 + 0.5 * sin(bent * 43.9823 - time * 2.20 * pace + own * 17.0);
    return clamp(pow(long, 5.0) + 0.35 * pow(short, 8.0), 0.0, 1.0);
}
