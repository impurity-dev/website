#include<noise>

fn fbm(pIn: vec3<f32>) -> f32 {
    var p = pIn;
    var value = 0.0;
    var amp = 0.5;

    for (var i = 0; i < 5; i++) {
        value += noise3(p) * amp;
        p *= 2.0;
        amp *= 0.5;
    }

    return value;
}
