float hash(vec3 p) {
    return fract(
        sin(dot(p, vec3(12.9898, 78.233, 45.164))) * 43758.5453
    );
}

float noise(vec3 p) {

    vec3 i = floor(p);
    vec3 f = fract(p);

    f = f * f * (3.0 - 2.0 * f);

    float a = hash(i);
    float b = hash(i + vec3(1.0, 0.0, 0.0));
    float c = hash(i + vec3(0.0, 1.0, 0.0));
    float d = hash(i + vec3(1.0, 1.0, 0.0));

    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}