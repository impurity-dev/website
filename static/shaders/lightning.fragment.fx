precision highp float;

varying vec3 vWorldPos;

uniform float time;
uniform vec3 cameraPosition;
uniform vec3 boxCentre;
uniform vec4 vFogInfos;
uniform vec3 vFogColor;

#include<fbm>

// ----------------------------------------------------
// STRONG CLOUD SHAPE (this is what was missing)
// ----------------------------------------------------
float density(vec3 p) {

    vec3 q = p * 0.004;

    float n = fbm(q + vec3(0.0, time * 0.03, 0.0));

    // domain breakup (key difference vs “boring clouds”)
    n += fbm(q * 2.0 + 10.0) * 0.5;
    n += fbm(q * 4.0 + 20.0) * 0.25;

    // sharp contrast shaping (THIS is what you were missing)
    n = smoothstep(0.52, 0.68, n);

    return n;
}

// ----------------------------------------------------
// BOX INTERSECTION (keep this stable)
// ----------------------------------------------------
bool hitBox(vec3 ro, vec3 rd, vec3 bmin, vec3 bmax, out float t0, out float t1) {

    vec3 inv = 1.0 / rd;

    vec3 tA = (bmin - ro) * inv;
    vec3 tB = (bmax - ro) * inv;

    vec3 tmin = min(tA, tB);
    vec3 tmax = max(tA, tB);

    t0 = max(max(tmin.x, tmin.y), tmin.z);
    t1 = min(min(tmax.x, tmax.y), tmax.z);

    return t1 > max(t0, 0.0);
}

void main() {

    vec3 ro = cameraPosition;
    vec3 rd = normalize(vWorldPos - cameraPosition);

    vec3 bmin = boxCentre - vec3(250.0);
    vec3 bmax = boxCentre + vec3(250.0);

    float tEnter, tExit;

    if (!hitBox(ro, rd, bmin, bmax, tEnter, tExit)) {
        discard;
    }

    tEnter = max(tEnter, 0.0);

    float steps = 64.0;
    float dt = (tExit - tEnter) / steps;

    float t = tEnter;

    vec3 colAcc = vec3(0.0);
    float trans = 1.0;

    vec3 lightDir = normalize(vec3(0.4, 1.0, 0.3));

    // ----------------------------------------------------
    // RAYMARCH (high contrast version)
    // ----------------------------------------------------
    for (int i = 0; i < 64; i++) {

        if (float(i) >= steps) break;

        vec3 p = ro + rd * t;

        float d = density(p);

        if (d > 0.01) {

            // lighting inside cloud (this is what gives “volume feel”)
            float light = 0.4 + 0.6 * max(dot(lightDir, vec3(0.0, 1.0, 0.0)), 0.0);

            vec3 cloudCol = mix(
                vec3(0.15, 0.18, 0.25),
                vec3(1.0, 0.95, 0.85),
                light
            );

            float a = d * 0.18;

            colAcc += trans * cloudCol * a;
            trans *= (1.0 - a);
        }

        t += dt;
    }

    float alpha = 1.0 - trans;

    vec3 finalCol = colAcc / max(alpha, 0.001);

    // fog (kept light so clouds pop)
    float dist = length(vWorldPos - cameraPosition);
    float fog = exp2(-vFogInfos.w * vFogInfos.w * dist * dist * 1.4427);

    finalCol = mix(vFogColor, finalCol, fog);

    gl_FragColor = vec4(finalCol, alpha);
}