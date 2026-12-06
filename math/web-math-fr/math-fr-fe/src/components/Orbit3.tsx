import { useEffect, useRef } from "react";
import * as THREE from "three";
import type { Path } from "@/systems/flow";

export type OrbitProps = {
  /** the trajectory to draw, and optionally a second one beside it */
  paths: Path[];
  colours: string[];
  back: string;
  className?: string;
  /** turning on its own, or aimed by hand */
  turning: boolean;
  azimuth: number;
  elevation: number;
  zoom: number;
  /** seconds for one turn when it is turning on its own */
  period: number;
  /** how much of each path to show, 0 to 1 */
  reveal?: number;
  /** where the shown part of each path starts, 0 to 1, for a trail that starts later than the path */
  from?: number;
  /** a dot at the revealed end of each path: the state now */
  heads?: boolean;
  /** the picture was dragged: the page switches to aiming by hand and takes the new aim */
  onAim?: (azimuth: number, elevation: number) => void;
  /** the wheel was turned over the picture */
  onZoom?: (zoom: number) => void;
  /** a page whose paths change in place bumps this so the lines are rebuilt */
  version?: number;
  /** how strongly each path's line is drawn, 0 to 1, for a picture that fades a path in or out */
  lineAlpha?: number[];
  /** how strongly each path's dot is drawn, 0 to 1 */
  headAlpha?: number[];
  /** the camera stands far enough that the sphere around every path stays in view at every angle */
  fit?: boolean;
  /** the part of the box the drawing goes in, as shares of it: left, top, width, height; the rest shows the back colour */
  port?: [number, number, number, number];
  /** for each path, where its shown part starts and ends, as shares of it; in place of from and reveal for that path */
  ranges?: ([number, number] | null)[];
};

/**
 * a trajectory in three dimensions, as a line. one draw call a path, with the
 * whole buffer uploaded once and only the draw range changed as the reveal
 * moves, so scrubbing costs nothing.
 */
export function Orbit3(props: OrbitProps) {
  const host = useRef<HTMLDivElement | null>(null);
  const latest = useRef(props);

  useEffect(() => {
    latest.current = props;
  });

  useEffect(() => {
    const node = host.current;
    if (!node) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    } catch {
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    node.appendChild(renderer.domElement);
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    renderer.domElement.style.display = "block";

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, 1, 0.01, 4000);
    const holder = new THREE.Group();
    scene.add(holder);

    let lines: THREE.Line[] = [];
    let heads: THREE.Mesh[] = [];
    let centre = new THREE.Vector3();
    let reach = 1;
    let ball = 1;
    let shape = "";
    // the geometry of each path, kept from one build to the next while the path is still drawn, so a set of
    // paths that changes in one place uploads only what is new; a path drawn twice has a geometry for each use
    type Made = { geo: THREE.BufferGeometry; xs: ArrayLike<number>; lo: number[]; hi: number[]; far: { at: string; d: number } };
    let made = new Map<Path, Made[]>();
    let sphere: { r: number; geo: THREE.SphereGeometry } | null = null;

    const shapeOf = (p: Path): Made => {
      const pos = new Float32Array(p.count * 3);
      const lo = [Infinity, Infinity, Infinity];
      const hi = [-Infinity, -Infinity, -Infinity];
      for (let k = 0; k < p.count; k++) {
        const x = p.xs[k * p.dim];
        const y = p.xs[k * p.dim + 1];
        const z = p.dim > 2 ? p.xs[k * p.dim + 2] : 0;
        pos[k * 3] = x;
        pos[k * 3 + 1] = y;
        pos[k * 3 + 2] = z;
        lo[0] = Math.min(lo[0], x);
        lo[1] = Math.min(lo[1], y);
        lo[2] = Math.min(lo[2], z);
        hi[0] = Math.max(hi[0], x);
        hi[1] = Math.max(hi[1], y);
        hi[2] = Math.max(hi[2], z);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      return { geo, xs: p.xs, lo, hi, far: { at: "", d: 0 } };
    };

    const build = () => {
      for (const l of lines) {
        holder.remove(l);
        (l.material as THREE.Material).dispose();
      }
      lines = [];
      for (const m of heads) {
        holder.remove(m);
        (m.material as THREE.Material).dispose();
      }
      heads = [];

      const { paths, colours } = latest.current;
      const lo = new THREE.Vector3(Infinity, Infinity, Infinity);
      const hi = new THREE.Vector3(-Infinity, -Infinity, -Infinity);
      const next = new Map<Path, Made[]>();
      const shapes = paths.map((p) => {
        const uses = next.get(p) ?? [];
        next.set(p, uses);
        const kept = made.get(p)?.[uses.length];
        const m = kept && kept.xs === p.xs && kept.geo.getAttribute("position").count === p.count ? kept : shapeOf(p);
        uses.push(m);
        lo.min(new THREE.Vector3(m.lo[0], m.lo[1], m.lo[2]));
        hi.max(new THREE.Vector3(m.hi[0], m.hi[1], m.hi[2]));
        return m;
      });
      const used = new Set(shapes);
      made.forEach((list) => list.forEach((m) => used.has(m) || m.geo.dispose()));
      made = next;
      paths.forEach((_, i) => {
        // lines that fade are see-through, so a faint one never hides the line behind it; they are drawn in the order given
        const fading = !!latest.current.lineAlpha;
        const mat = new THREE.LineBasicMaterial({
          color: new THREE.Color(colours[i % colours.length]),
          transparent: true,
          opacity: paths.length > 1 ? 0.85 : 0.95,
          depthWrite: !fading,
        });
        const line = new THREE.Line(shapes[i].geo, mat);
        line.frustumCulled = false;
        if (fading) line.renderOrder = i;
        holder.add(line);
        lines.push(line);
      });

      centre = lo.clone().add(hi).multiplyScalar(0.5);
      reach = Math.max(hi.x - lo.x, hi.y - lo.y, hi.z - lo.z, 1e-6);
      holder.position.copy(centre).multiplyScalar(-1);
      ball = 1e-6;
      const at = `${centre.x} ${centre.y} ${centre.z}`;
      if (latest.current.fit) paths.forEach((p, i) => {
        const far = shapes[i].far;
        if (far.at !== at) {
          far.at = at;
          far.d = 0;
          for (let k = 0; k < p.count; k++) {
            const z = p.dim > 2 ? p.xs[k * p.dim + 2] : 0;
            far.d = Math.max(far.d, Math.hypot(p.xs[k * p.dim] - centre.x, p.xs[k * p.dim + 1] - centre.y, z - centre.z));
          }
        }
        ball = Math.max(ball, far.d);
      });

      const r = reach * 0.012;
      if (!sphere || sphere.r !== r) {
        sphere?.geo.dispose();
        sphere = { r, geo: new THREE.SphereGeometry(r, 12, 12) };
      }
      const ballGeo = sphere.geo;
      paths.forEach((_, i) => {
        const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(colours[i % colours.length]), transparent: !!latest.current.headAlpha });
        const head = new THREE.Mesh(ballGeo, mat);
        head.visible = false;
        if (latest.current.lineAlpha) head.renderOrder = paths.length + i;
        holder.add(head);
        heads.push(head);
      });
    };

    const signature = () =>
      latest.current.paths.map((p) => `${p.count}:${p.dim}:${p.xs[0]}`).join("|") +
      "#" +
      latest.current.colours.join(",") +
      "@" +
      (latest.current.version ?? 0);

    let frame = 0;
    let started = 0;
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      const p = latest.current;
      if (!started) started = now;

      const sig = signature();
      if (sig !== shape) {
        shape = sig;
        build();
      }

      const rect = node.getBoundingClientRect();
      const w = Math.max(1, Math.round(rect.width));
      const h = Math.max(1, Math.round(rect.height));
      if (renderer.domElement.width !== w || renderer.domElement.height !== h) {
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
      }
      const port = p.port;
      const view = port ? { x: w * port[0], y: h * (1 - port[1] - port[3]), w: Math.max(1, w * port[2]), h: Math.max(1, h * port[3]) } : null;
      if (view && camera.aspect !== view.w / view.h) {
        camera.aspect = view.w / view.h;
        camera.updateProjectionMatrix();
      }

      const spin = p.turning ? ((now - started) / (p.period * 1000)) * Math.PI * 2 : p.azimuth;
      const lift = p.turning ? 0.42 : p.elevation;
      const tall = THREE.MathUtils.degToRad(camera.fov / 2);
      const narrow = Math.min(tall, Math.atan(Math.tan(tall) * camera.aspect));
      const away = (p.fit ? ball / Math.sin(narrow) : reach * 1.55) / Math.max(0.2, p.zoom);
      camera.position.set(
        Math.cos(spin) * Math.cos(lift) * away,
        Math.sin(lift) * away,
        Math.sin(spin) * Math.cos(lift) * away,
      );
      // the up vector follows the elevation so the view stays defined straight above and below
      camera.up.set(-Math.cos(spin) * Math.sin(lift), Math.cos(lift), -Math.sin(spin) * Math.sin(lift));
      camera.lookAt(0, 0, 0);

      const show = Math.max(0.001, Math.min(1, p.reveal ?? 1));
      for (let i = 0; i < lines.length; i++) {
        const path = latest.current.paths[i];
        const count = path?.count ?? 0;
        const own = p.ranges?.[i];
        const upTo = Math.max(2, Math.floor(count * (own ? Math.max(0.001, Math.min(1, own[1])) : show)));
        const start = Math.min(Math.floor(count * (own ? own[0] : (p.from ?? 0))), upTo - 2);
        lines[i].geometry.setDrawRange(start, upTo - start);
        if (p.lineAlpha) {
          const a = p.lineAlpha[i] ?? 1;
          (lines[i].material as THREE.LineBasicMaterial).opacity = (latest.current.paths.length > 1 ? 0.85 : 0.95) * a;
          lines[i].visible = a > 0.01;
        }
        const head = heads[i];
        if (head && path) {
          const a = p.headAlpha?.[i] ?? 1;
          if (p.headAlpha) (head.material as THREE.MeshBasicMaterial).opacity = a;
          head.visible = !!p.heads && a > 0.01;
          const k = Math.min(count - 1, upTo - 1);
          head.position.set(path.xs[k * path.dim], path.xs[k * path.dim + 1], path.dim > 2 ? path.xs[k * path.dim + 2] : 0);
        }
      }

      renderer.setClearColor(new THREE.Color(p.back), 1);
      if (view) {
        renderer.setScissorTest(false);
        renderer.setViewport(0, 0, w, h);
        renderer.clear();
        renderer.setViewport(view.x, view.y, view.w, view.h);
        renderer.setScissor(view.x, view.y, view.w, view.h);
        renderer.setScissorTest(true);
      }
      renderer.render(scene, camera);
    };
    frame = requestAnimationFrame(tick);

    // aiming by hand: a drag turns the picture and the wheel brings it closer.
    // the page owns the numbers; this only reports what the gesture asked for.
    let grab: { x: number; y: number; azimuth: number; elevation: number } | null = null;
    const el = renderer.domElement;
    el.style.touchAction = "none";
    el.style.cursor = "grab";
    const down = (e: PointerEvent) => {
      const p = latest.current;
      // a drag in auto mode reads the current spin so the picture does not jump
      const spinNow = p.turning ? (((performance.now() - started) / (p.period * 1000)) * Math.PI * 2) % (Math.PI * 2) : p.azimuth;
      grab = { x: e.clientX, y: e.clientY, azimuth: spinNow, elevation: p.turning ? 0.42 : p.elevation };
      el.setPointerCapture(e.pointerId);
      el.style.cursor = "grabbing";
    };
    const move = (e: PointerEvent) => {
      if (!grab) return;
      const az = grab.azimuth - (e.clientX - grab.x) * 0.006;
      const elv = Math.min(Math.PI / 2, Math.max(-Math.PI / 2, grab.elevation + (e.clientY - grab.y) * 0.006));
      latest.current.onAim?.(az, elv);
    };
    const up = () => {
      grab = null;
      el.style.cursor = "grab";
    };
    const wheel = (e: WheelEvent) => {
      if (!latest.current.onZoom) return;
      e.preventDefault();
      const z = latest.current.zoom * Math.exp(-e.deltaY * 0.0015);
      latest.current.onZoom(Math.min(4, Math.max(0.3, z)));
    };
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    el.addEventListener("wheel", wheel, { passive: false });

    return () => {
      cancelAnimationFrame(frame);
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
      el.removeEventListener("wheel", wheel);
      for (const m of heads) (m.material as THREE.Material).dispose();
      for (const l of lines) (l.material as THREE.Material).dispose();
      made.forEach((list) => list.forEach((m) => m.geo.dispose()));
      sphere?.geo.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === node) node.removeChild(renderer.domElement);
    };
  }, []);

  return <div ref={host} className={props.className} />;
}
