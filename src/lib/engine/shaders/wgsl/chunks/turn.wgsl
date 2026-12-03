// The world turning (see `engine/effects/turn.ts`): behind a front spreading from the origin the
// world is angry, ahead of it calm. Needs `turnUniforms()`.
const TURN_BAND = 260.0;

/** 0 where the world is still calm, 1 where it has turned. */
fn angerAt(p: vec3<f32>) -> f32 {
    let d = length(p.xz - shaderUniforms.turnOrigin.xz);
    return 1.0 - smoothstep(shaderUniforms.turnFront - TURN_BAND, shaderUniforms.turnFront, d);
}

/** The band where the change is passing: brightest at the front itself. */
fn turnEdge(p: vec3<f32>) -> f32 {
    let d = length(p.xz - shaderUniforms.turnOrigin.xz);
    let x = (d - (shaderUniforms.turnFront - TURN_BAND * 0.5)) / (TURN_BAND * 0.5);
    return max(0.0, 1.0 - x * x);
}
