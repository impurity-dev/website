precision highp float;

attribute vec3 position;

uniform mat4 worldViewProjection;
uniform mat4 world;

varying vec3 vWorldPos;

void main() {
    vec4 wp = world * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = worldViewProjection * vec4(position, 1.0);
}