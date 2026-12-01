#include<palette>
#include<circuit>

// The one material the world is made of: wet black stone over living circuitry.
// The cathedral, the city and the sea all start from this.

fn livingStone(lp: vec3<f32>, n: vec3<f32>, id: f32, time: f32, traceBase: f32, tracePulse: f32) -> vec3<f32> {
    let sunDir = normalize(vec3<f32>(-0.3, 1.0, -0.2));
    let diff = max(dot(n, sunDir), 0.0) * 0.5 + 0.15;
    let stone = vec3<f32>(0.022, 0.018, 0.024) * (0.7 + id * 0.6) * diff * 2.5;
    let trace = circuit(lp, n, id, time);
    return stone + CRIMSON * trace.x * (traceBase + trace.y * tracePulse);
}
