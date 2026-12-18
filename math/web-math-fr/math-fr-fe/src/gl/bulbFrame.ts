import * as THREE from "three";
import { frag, vert } from "@/gl/bulb.glsl";
import { makeBulbUniforms, setBulbUniforms } from "@/gl/bulbUniforms";
import type { BulbLook } from "@/gl/bulbUniforms";

/**
 * one still frame of the solid, drawn by the same shader and through the same uniforms as the experiment under the story (`components/Bulb.tsx`): the frame is
 * drawn once on a canvas of its own and handed over as the bytes of an image, so a picture of the story that does not change costs a copy to the screen and no more.
 * where the browser has no WebGL (a test, an old phone) there is no frame and the picture stays empty
 */

/** set once the browser has refused a context: no frame is tried again */
let noWebgl = false;

/** the look of the solid in a frame of the story: the defaults of the experiment, the turn and the camera as the frame says */
export type FrameLook = Pick<BulbLook, "power" | "ramp" | "back"> & Partial<Pick<BulbLook, "spin" | "elevation" | "zoom">>;

const SHOWN: Omit<BulbLook, "power" | "ramp" | "back" | "spin" | "elevation" | "zoom"> = {
  inner: 9,
  pulse: 0,
  keyLight: 0.26,
  fill: 0.8,
  shine: 0,
  glow: 2.5,
  haze: 1.2,
  phase: 0,
  contour: 0,
  light: "#9fe3ff",
};

/** the bytes of the frame, RGBA, row 0 at the top, `cols` by `rows`; none where there is no WebGL */
export function bulbFrame(cols: number, rows: number, look: FrameLook): Uint8ClampedArray | null {
  if (typeof document === "undefined" || noWebgl) return null;
  const canvas = document.createElement("canvas");
  canvas.width = cols;
  canvas.height = rows;
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: true });
  } catch {
    // a browser that cannot make a context once cannot make one later: the layer stays empty and asks no more (a test page, an old phone)
    noWebgl = true;
    return null;
  }
  try {
    renderer.setClearColor(0x000000, 0);
    renderer.setPixelRatio(1);
    renderer.setSize(cols, rows, false);
    const uniforms = makeBulbUniforms({ ...SHOWN, power: look.power, zoom: look.zoom ?? 1, elevation: look.elevation ?? 0.45 });
    uniforms.uSize.value.set(cols, rows);
    setBulbUniforms(uniforms, { ...SHOWN, ...look, spin: look.spin ?? 0.6, elevation: look.elevation ?? 0.45, zoom: look.zoom ?? 1 });
    const scene = new THREE.Scene();
    const material = new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: frag, uniforms });
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
    scene.add(quad);
    renderer.render(scene, new THREE.Camera());
    const flat = document.createElement("canvas");
    flat.width = cols;
    flat.height = rows;
    const ctx = flat.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(canvas, 0, 0);
    const bytes = ctx.getImageData(0, 0, cols, rows).data;
    quad.geometry.dispose();
    material.dispose();
    return bytes;
  } catch {
    return null;
  } finally {
    // the context is given back at once: a browser holds a handful, and the frames of a story are drawn one after another
    renderer.dispose();
    renderer.forceContextLoss();
  }
}
