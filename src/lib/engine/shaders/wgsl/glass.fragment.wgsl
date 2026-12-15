#include<voxel-varyings>
#include<palette>
#include<fog>
#include<hash>

// Window glass, seen through: a faint cool tint, a thin metal edge, the lamps' reflection
// lying across it (more the more it is seen aslant), and the rain running down it.
@fragment
fn mainFragment(input: VertexOutput) -> @location(0) vec4<f32> {
    let time = shaderUniforms.time;
    let size = input.vData.xy;
    // where on the pane, in world units from its middle
    let p = input.vLocalPos.xy * size;
    let view = normalize(shaderSystem.cameraPosition - input.vWorldPos);
    let fresnel = pow(1.0 - abs(dot(normalize(input.vNormal), view)), 3.0);

    var col = STEEL * 0.28;
    var alpha = 0.07 + fresnel * 0.3;

    // two soft bars of reflected light lying aslant, drifting as you move your head
    let lie = (p.x + p.y * 1.4) * 0.28 + (view.x - view.z) * 2.2;
    let bar = pow(0.5 + 0.5 * sin(lie), 18.0) + 0.5 * pow(0.5 + 0.5 * sin(lie * 2.3 + 1.7), 30.0);
    // a calm pane is the arcade's: its bars are cyan and magenta, not the street's amber
    let bars = select(LAMP, mix(ARC_CYAN, ARC_PINK, 0.5 + 0.5 * sin(lie * 0.5)), shaderUniforms.calm > 0.5);
    col = mix(col, bars, min(bar, 1.0));
    alpha += bar * 0.07;

    // rain: drops in a loose grid, most caught where they are, some running down with a tail
    let fine = vec2<f32>(p.x * 8.0, p.y * 5.0);
    let cell = floor(fine);
    let h = hash2(cell + vec2<f32>(7.3, 1.9));
    if (h > 0.8 && shaderUniforms.calm < 0.5) {
        let run = select(0.0, time * (0.5 + h), h > 0.93);
        let at = fract(fine + vec2<f32>(0.0, run)) - vec2<f32>(0.25 + 0.5 * hash2(cell), 0.4);
        let tail = select(1.0, 0.28, h > 0.93 && at.y > 0.0);
        let drop = smoothstep(0.13, 0.04, length(at * vec2<f32>(1.0, 0.65 * tail)));
        col = mix(col, LAMP, drop);
        alpha += drop * 0.28;
    }

    // the rubber and steel round it
    let edge = max(abs(p.x) - (size.x * 0.5 - 0.04), abs(p.y) - (size.y * 0.5 - 0.04));
    if (edge > 0.0) {
        col = vec3<f32>(0.2, 0.23, 0.26);
        alpha = 0.95;
    }
    col *= shaderUniforms.lit;
    // a calm pane is indoors: no fog, no banks
    col = applyFog(col, input.vFogDistance * (1.0 - 0.95 * shaderUniforms.calm));
    if (shaderUniforms.calm < 0.5) {
        col = applyBanks(col, input.vWorldPos, input.position.xy);
    }
    return vec4<f32>(col, clamp(alpha, 0.0, 1.0));
}
