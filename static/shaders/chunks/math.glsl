float saturate(float x) {
    return clamp(x, 0.0, 1.0);
}

vec3 saturate(vec3 x) {
    return clamp(x, 0.0, 1.0);
}

float remap(float v, float minA, float maxA, float minB, float maxB) {
    return mix(minB, maxB, (v - minA) / (maxA - minA));
}