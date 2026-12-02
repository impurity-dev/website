// The world coming undone, and being made again: one smooth field that carries every cell
// round a focus and draws it in, swelling as it goes and giving out to nothing at the end.
// Neighbours move together (there is no per-cell noise), so a street of cells is flung as
// a street. It starts at the focus and runs outward, so what is nearest goes first.
struct Undone {
    pos: vec3<f32>,
    scale: f32,
};

fn undoneOf(p: vec3<f32>, focus: vec3<f32>, amount: f32, push: f32, time: f32, phase: f32) -> Undone {
    var out: Undone;
    out.pos = p;
    out.scale = 1.0;
    if (amount <= 0.0) {
        return out;
    }
    let rel = p - focus;
    let dist = length(rel.xz);
    let local = smoothstep(0.0, 1.0, clamp(amount * 1.7 - dist * 0.0016 - phase * 0.12, 0.0, 1.0));
    if (local <= 0.0) {
        return out;
    }
    // a spiral round the vertical axis through the focus, tighter the nearer, and twisting with height
    let turn = local * (2.6 + 5.0 / (1.0 + dist * 0.02)) + sin(rel.y * 0.015 + time * 0.6) * 0.4 * local;
    let c = cos(turn);
    let s = sin(turn);
    // drawn in to the focus, or (push) thrown away from it: the world breaking apart away from us
    let pull = mix(1.0 - 0.8 * local * local, 1.0 + 3.2 * local * local, push);
    let swirled = vec2<f32>(rel.x * c - rel.z * s, rel.x * s + rel.z * c) * pull;
    // flung up and down as it goes, the way a wave lifts and drops what it carries
    let lift = local * (30.0 + 60.0 * sin(dist * 0.03 + phase * 6.2831));
    out.pos = focus + vec3<f32>(swirled.x, rel.y * (1.0 - 0.5 * local * local) + lift, swirled.y);
    // at the very end a trace of every cell is left, so the world is dust, not nothing
    out.scale = (1.0 + 2.2 * local) * (1.0 - 0.9 * smoothstep(0.82, 1.0, local));
    return out;
}
