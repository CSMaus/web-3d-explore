import * as THREE from "three";

/**
 * the values the shader of the solid reads, made and set in one place: the experiment under the story (`components/Bulb.tsx`) and the picture of the story
 * (`gl/bulbFrame.ts`) both draw the solid with the shader of `gl/bulb.glsl.ts` through these, so there is one way to draw it
 */

export const STEPS_FIXED = 110;

/** what a picture of the solid depends on */
export type BulbLook = {
  power: number;
  inner: number;
  zoom: number;
  pulse: number;
  keyLight: number;
  fill: number;
  shine: number;
  glow: number;
  haze: number;
  elevation: number;
  /** the turn of the solid round its axis, in radians */
  spin: number;
  /** where the loop stands, from 0 to 1 */
  phase: number;
  contour: number;
  light: string;
  ramp: string[];
  back: string;
};

export type BulbUniforms = ReturnType<typeof makeBulbUniforms>;

/** the uniforms of the shader at the values of `start` */
export function makeBulbUniforms(start: { power: number; inner: number; zoom: number; pulse: number; elevation: number; keyLight: number; fill: number; shine: number; glow: number; haze: number }) {
  return {
    uSize: { value: new THREE.Vector2(1, 1) },
    uPhase: { value: 0 },
    uSteps: { value: STEPS_FIXED },
    uRamp: { value: [0, 0, 0, 0, 0].map(() => new THREE.Vector3()) },
    uBack: { value: new THREE.Vector3() },
    uPower: { value: start.power },
    uInner: { value: start.inner },
    uZoom: { value: start.zoom },
    uPulse: { value: start.pulse },
    uSpin: { value: 0 },
    uElev: { value: start.elevation },
    uKey: { value: start.keyLight },
    uFill: { value: start.fill },
    uShine: { value: start.shine },
    uGlow: { value: start.glow },
    uHaze: { value: start.haze },
    uContour: { value: 0 },
    uLight: { value: new THREE.Vector3(1, 1, 1) },
  };
}

function toVec(hex: string) {
  const c = new THREE.Color(hex);
  return new THREE.Vector3(c.r, c.g, c.b);
}

/** the uniforms set to a look */
export function setBulbUniforms(uniforms: BulbUniforms, p: BulbLook): void {
  uniforms.uPhase.value = p.phase;
  uniforms.uSpin.value = p.spin;
  uniforms.uElev.value = p.elevation;
  uniforms.uPower.value = p.power;
  uniforms.uInner.value = p.inner;
  uniforms.uZoom.value = p.zoom;
  uniforms.uPulse.value = p.pulse;
  uniforms.uKey.value = p.keyLight;
  uniforms.uFill.value = p.fill;
  uniforms.uShine.value = p.shine;
  uniforms.uGlow.value = p.glow;
  uniforms.uHaze.value = p.haze;
  uniforms.uContour.value = p.contour;
  uniforms.uLight.value.copy(toVec(p.light));
  p.ramp.slice(0, 5).forEach((hex, i) => uniforms.uRamp.value[i].copy(toVec(hex)));
  uniforms.uBack.value.copy(toVec(p.back));
}
