// Equilateral gothic arch in local portal coordinates: u ∈ [-w, w] across, v up from
// the sill. Straight jambs rise to `spring`, then two arcs of radius 2w meet in a point.
fn insideArch(u: f32, v: f32, w: f32, spring: f32) -> bool {
    if (v < 0.0 || abs(u) > w) {
        return false;
    }
    if (v <= spring) {
        return true;
    }
    let left = distance(vec2<f32>(u, v), vec2<f32>(-w, spring));
    let right = distance(vec2<f32>(u, v), vec2<f32>(w, spring));
    return left < 2.0 * w && right < 2.0 * w;
}
