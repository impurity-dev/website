// What water does to anything it touches, so the sea, the cathedral and the city all
// get wet the same way. Needs `hash`, `palette` and `voxel`.

/** A rippled sheen that mirrors the smog at grazing angles, with a red glint. */
fn wetSheen(col: vec3<f32>, worldPos: vec3<f32>, n: vec3<f32>, viewDir: vec3<f32>, time: f32, amount: f32) -> vec3<f32> {
    let topness = max(0.0, n.y);
    let ripple = vec3<f32>(
        sin(worldPos.x * 0.31 + time * 0.9),
        0.0,
        cos(worldPos.z * 0.27 - time * 0.7)
    ) * 0.28;
    let wet = normalize(n + ripple * topness);
    let grazing = pow(1.0 - max(dot(wet, viewDir), 0.0), 4.0);
    var out = mix(col, scene.vFogColor.rgb * 1.25, grazing * (0.35 + 0.65 * topness) * 0.45 * amount);
    let sunDir = normalize(vec3<f32>(0.45, 0.5, 0.2));
    let glint = pow(max(dot(reflect(-sunDir, wet), viewDir), 0.0), 60.0);
    return out + vec3<f32>(0.55, 0.22, 0.26) * glint * 0.35 * amount;
}

const FOAM = vec3<f32>(0.46, 0.34, 0.38);

/**
 * The mark the sea leaves on solid things: `above` is the height over the water right
 * now. Stone just above it is still dark and streaming; foam rides the line itself.
 */
fn tideline(col: vec3<f32>, worldPos: vec3<f32>, n: vec3<f32>, viewDir: vec3<f32>, above: f32, surf: f32, edge: f32, time: f32) -> vec3<f32> {
    let soaked = 1.0 - smoothstep(0.4, 3.2, above);
    var out = wetSheen(col * (1.0 - 0.45 * soaked), worldPos, n, viewDir, time, soaked);
    // broken, running foam, not a ruled line
    let broken = hash2(floor(worldPos.xz * 1.3) + vec2<f32>(floor(time * 2.5), floor(worldPos.y)));
    let line = (1.0 - smoothstep(0.25, 1.35, abs(above - 0.45))) * step(0.35, broken) * (0.35 + 0.65 * surf);
    out = mix(out, FOAM * (0.7 + 0.3 * broken), line * 0.75);
    return out + CRIMSON * edge * line * 0.35;
}
