// The premonition: the last two seconds before a crumble slice, the blocks that are about to let go
// shiver in place and flush red. It is done inside the block material's shader rather than by
// moving meshes, so the whole doomed band — cliff faces, rim turf and any bridge built out over
// the sky — shakes for free, at no CPU cost and without re-meshing the island.
//
// The island's geometry is baked at the world origin, so a vertex's own xz distance from the isle's
// heart is its radius; the band between the next safe radius and a little past the current one is
// the ground that will fall. The uniforms are driven from main.js every frame.

/** Attach the warning effect to the shared block material and return its controls. */
export function createWarningEffect(material) {
  const uniforms = {
    uWarnTime: { value: 0 },
    uWarnInner: { value: 1e6 },
    uWarnOuter: { value: -1 },
    uWarnGlow: { value: 0 },
  };

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uWarnTime = uniforms.uWarnTime;
    shader.uniforms.uWarnInner = uniforms.uWarnInner;
    shader.uniforms.uWarnOuter = uniforms.uWarnOuter;
    shader.uniforms.uWarnGlow = uniforms.uWarnGlow;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uWarnTime;
        uniform float uWarnInner;
        uniform float uWarnOuter;
        varying float vWarnBand;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float warnRadius = length(transformed.xz);
        float warnBand = step(uWarnInner, warnRadius) * (1.0 - step(uWarnOuter, warnRadius));
        transformed.x += sin(uWarnTime * 55.0 + transformed.x * 9.0 + transformed.z * 7.0 + transformed.y * 5.0) * 0.052 * warnBand;
        transformed.z += sin(uWarnTime * 63.0 + transformed.z * 11.0 - transformed.y * 6.0 + transformed.x * 3.0) * 0.046 * warnBand;
        transformed.y += sin(uWarnTime * 47.0 + transformed.x * 7.0 + transformed.z * 5.0) * 0.036 * warnBand;
        vWarnBand = warnBand;`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uWarnTime;
        uniform float uWarnGlow;
        varying float vWarnBand;`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float warnPulse = 0.62 + 0.38 * sin(uWarnTime * 17.0);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, 0.17, 0.08) * warnPulse, clamp(vWarnBand * uWarnGlow, 0.0, 0.92));`,
      );
  };

  return {
    /**
     * Drive the effect for this frame: `state` is the crumble's warning, with the inner radius that
     * is doomed, the outer edge worth shaking and a strength that fades in over the two seconds.
     */
    update(time, state) {
      uniforms.uWarnTime.value = time;
      if (!state.active) {
        uniforms.uWarnInner.value = 1e6;
        uniforms.uWarnOuter.value = -1;
        uniforms.uWarnGlow.value = 0;
        return;
      }
      uniforms.uWarnInner.value = state.inner;
      uniforms.uWarnOuter.value = state.outer;
      uniforms.uWarnGlow.value = state.strength;
    },
  };
}
