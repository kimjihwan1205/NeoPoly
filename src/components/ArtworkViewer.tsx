import { useEffect, useRef, useState } from "react";
import {
  Box,
  Expand,
  Minimize,
  Rotate3d,
  Pause,
  ZoomIn,
  ZoomOut,
  LoaderCircle,
} from "lucide-react";
import { studioCharacter, isStudioId, type StudioId } from "../studioCharacters";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { createModelInspection, type ModelMode } from "./modelInspection";
import { fitModelOrbit, fitModelView } from "./modelFraming";
import { playFirstLight, symbolPath } from "./firstLight";
import { MODEL_GENERATION_DURATION_MS } from "../workflowState";

type ModelProfile = {
  file: string;
  aiGenerated?: boolean;
  direction: [number, number, number];
  exposure: number;
  fov?: number;
  height?: number;
  landscape?: boolean;
  airborne?: boolean;
};
const orc: ModelProfile = { file: "/models/orc/preview.glb", direction: [0.23, 0.075, 0.97], exposure: 1.08 };
const models: Partial<Record<number, ModelProfile>> = {
  1: { file: "/models/elf/archer.glb", aiGenerated: true, direction: [0.64, 0.043, 0.77], exposure: 0.95, height: 2.86 },
  2: orc,
  3: { file: "/models/wyvern/dragon.glb", aiGenerated: true, direction: [-0.719, -0.123, 0.695], exposure: 1.02, fov: 16, landscape: true, airborne: true },
  4: { file: "/models/dinosaur/caravan.glb", aiGenerated: true, direction: [0.79, 0.093, 0.615], exposure: 0.96, fov: 24, landscape: true },
  5: { file: "/models/street/athlete.glb", aiGenerated: true, direction: [-0.36, 0.102, 0.93], exposure: 1.03, fov: 23, height: 2.83 },
  6: { file: "/models/rhino/warrior.glb", aiGenerated: true, direction: [0.58, 0.104, 0.81], exposure: 0.87, height: 2.82 },
  10002: orc,
};

export function previewFile(id: number) {
  return models[id]?.file;
}

export function modelBadge(id: number) {
  const profile = models[id];
  if (!profile) return null;
  return profile.aiGenerated ? "AI 생성 3D" : "3D";
}

function release(group: THREE.Object3D) {
  const maps = new Set<THREE.Texture>();
  group.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return;
    child.geometry.dispose();
    for (const material of [child.material].flat()) {
      Object.values(material).forEach((value) => {
        if (value instanceof THREE.Texture) maps.add(value);
      });
      material.dispose();
    }
  });
  maps.forEach((map) => {
    map.dispose();
    if (typeof ImageBitmap !== "undefined" && map.image instanceof ImageBitmap) map.image.close();
  });
}

function ModelOrigin({ id }: { id: number }) {
  if (!models[id]?.aiGenerated) return null;
  return <span className="np-model-origin"><Box size={14} aria-hidden />{modelBadge(id)}</span>;
}

export function ModelPoster({ id, failed, onClick }: {
  id: number;
  failed: boolean;
  onClick: () => void;
}) {
  const image = <img src={previewFile(id)?.replace(/[^/]+$/, "poster.webp")}
    alt="" draggable={false} loading="lazy" />;
  if (!failed) return <div className="np-model-poster np-dark-media">{image}<ModelOrigin id={id} /></div>;
  return (
    <button type="button" className="np-model-poster np-dark-media" onClick={onClick}
      aria-label="다시 시도">
      {image}
      <ModelOrigin id={id} />
      <span className="np-view-toggle"><Box size={18} />다시 시도</span>
      <span role="alert" className="np-view-failure">3D 모델을 열 수 없습니다.</span>
    </button>
  );
}

type DisplayOption = ModelMode | "wire";
export const VIEWER_MODES: Record<DisplayOption, string> = {
  render: "기본 렌더",
  clay: "클레이",
  baseColor: "기본색",
  normal: "노멀",
  wire: "와이어프레임",
};

function ModeSample({ option }: { option: DisplayOption }) {
  if (option !== "wire") return <span className={`np-mode-sample is-${option}`} aria-hidden />;
  return (
    <svg className="np-mode-sample" aria-hidden viewBox="0 0 16 16" fill="none" stroke="currentColor">
      <circle cx="8" cy="8" r="7.4" />
      <ellipse cx="8" cy="8" rx="3.6" ry="7.4" />
      <path d="M.6 8h14.8M2 3.7q6 2.4 12 0M2 12.3q6-2.4 12 0" />
    </svg>
  );
}

function GenerationProgress({ id }: { id: StudioId }) {
  const [stage, setStage] = useState(0);
  useEffect(() => {
    const timers = [.30, .56, .78].map((start, index) =>
      window.setTimeout(() => setStage(index + 1), MODEL_GENERATION_DURATION_MS * start),
    );
    return () => timers.forEach(timer => window.clearTimeout(timer));
  }, []);

  return (
    <div className="np-model-generating">
      <p key={stage}>{studioCharacter(id).stages[stage]}</p>
      <div aria-hidden>
        <span style={{ animationDuration: `${MODEL_GENERATION_DURATION_MS}ms` }} />
      </div>
    </div>
  );
}

function ModelLoading({ generating, id }: { generating: boolean; id: number }) {
  // A new Studio generation is already a long operation. The GLB can load
  // in parallel, without starting a second burst when generation finishes.
  const [phase, setPhase] = useState<"skeleton" | "burst" | "waiting" | "static">(
    generating ? "burst" : "skeleton",
  );
  const canvas = useRef<HTMLCanvasElement>(null);
  const skeleton = phase === "skeleton";
  const animate = phase === "burst" || phase === "waiting";
  const showMark = phase === "waiting" || phase === "static";
  useEffect(() => {
    if (skeleton) {
      const timer = window.setTimeout(() => setPhase("burst"), 1000);
      return () => window.clearTimeout(timer);
    }
    if (animate && canvas.current) return playFirstLight(canvas.current, setPhase);
  }, [skeleton, animate]);

  return (
    <div className="np-view-loading" role="status" data-phase={phase}>
      {skeleton && (
        <div className="np-model-skeleton" aria-hidden>
          <div className="np-view-modes">{Array.from({ length: 5 }, (_, i) => <i key={i} />)}</div>
          <div className="np-view-tools">{Array.from({ length: 4 }, (_, i) => <i key={i} />)}</div>
        </div>
      )}
      {animate && <canvas ref={canvas} aria-hidden />}
      {showMark && (
        <svg aria-hidden width="42" height="24" viewBox="-21 -12 42 24">
          <path fill="#fffdfa" d={symbolPath} />
        </svg>
      )}
      {generating ? (
        <GenerationProgress id={isStudioId(id) ? id : 2} />
      ) : (
        <span className={showMark ? "np-model-wait" : "sr-only"}>3D 모델 불러오는 중</span>
      )}
    </div>
  );
}

type Inspection = ReturnType<typeof createModelInspection>;
type Actions = {
  zoom: (factor: number) => void;
  rotate: (active: boolean) => void;
  inspect: (mode: ModelMode, wire: boolean) => void;
  showGrid: (visible: boolean) => void;
};
export default function ArtworkViewer({
  id,
  title,
  onError,
  loading,
  preset = "render",
  grid = false,
}: {
  id: number;
  title: string;
  onError: () => void;
  loading?: "detail" | "studio" | "generating";
  preset?: "render" | "wire";
  grid?: boolean;
}) {
  const profile = models[id];
  const mount = useRef<HTMLDivElement>(null);
  const actions = useRef<Actions | null>(null);
  const [ready, setReady] = useState(false);
  const showModel = ready && loading !== "generating";
  const [rotating, setRotating] = useState(false);
  const [mode, setMode] = useState<ModelMode>("render");
  const [hint, setHint] = useState<DisplayOption | null>(null);
  const [wide, setWide] = useState(false);
  const [wire, setWire] = useState(preset === "wire");
  // Stage changes affect inspection only. Keep the same scene and camera.
  useEffect(() => {
    setWire(preset === "wire");
    setMode("render");
  }, [preset]);
  const error = useRef(onError);
  error.current = onError;
  useEffect(() => {
    if (!hint) return;
    const timer = window.setTimeout(() => setHint(null), 1350);
    return () => window.clearTimeout(timer);
  }, [hint]);
  useEffect(() => {
    actions.current?.inspect(mode, wire);
  }, [mode, wire, ready]);
  useEffect(() => {
    actions.current?.showGrid(grid);
  }, [grid, ready]);
  useEffect(() => {
    if (!wide) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const close = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !e.defaultPrevented) setWide(false);
    };
    // A previous Studio step can stay mounted but hidden after browser back.
    const exitWide = () => setWide(false);
    window.addEventListener("hashchange", exitWide);
    window.addEventListener("keydown", close);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("hashchange", exitWide);
      window.removeEventListener("keydown", close);
    };
  }, [wide]);

  useEffect(() => {
    if (!profile) return;
    const target = mount.current!;
    let disposed = false;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      error.current();
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    const rhino = id === 6;
    renderer.toneMappingExposure = profile.exposure;
    // Only the camera moves in this viewer. Cache the soft shadow map for orbit and zoom.
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;
    const canvas = renderer.domElement;
    canvas.setAttribute("aria-description", "드래그로 회전 · 휠로 확대 · 더블클릭으로 부위 확대");
    target.appendChild(canvas);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(profile.fov ?? 32, 1, 0.03, 500);
    const controls = new OrbitControls(camera, canvas);
    controls.enablePan = true;
    controls.zoomToCursor = true;
    controls.maxPolarAngle = Math.PI - 0.04;
    controls.minPolarAngle = profile.landscape ? 0.001 : 0.04;
    const light = (color: number, power: number, x: number, y: number, z: number) => {
      const source = new THREE.DirectionalLight(color, power);
      source.position.set(x, y, z);
      scene.add(source);
      return source;
    };
    const key = light(0xffedd3, rhino ? 3.05 : 2.5, 4, 6, 3);
    key.castShadow = true;
    const resolution = Math.min(renderer.capabilities.maxTextureSize, target.clientWidth < 768 ? 1024 : 2048);
    key.shadow.mapSize.set(resolution, resolution);
    Object.assign(key.shadow.camera, { left: -2, right: 2, bottom: -2, top: 2, near: 4, far: 12 });
    key.shadow.camera.updateProjectionMatrix();
    key.shadow.bias = -0.00013;
    key.shadow.normalBias = 0.008;
    key.shadow.radius = 3;
    light(0xbad8ff, rhino ? 0.55 : 1.25, -4, 1, 2);
    light(0xffdab0, rhino ? 4.3 : 3, -3, 2, -4);
    light(0xbad4f5, 1.25, 2, 1, -5);
    scene.add(new THREE.HemisphereLight(0xffffff, 0x9296ac, rhino ? 0.33 : 0.64));
    let env: THREE.WebGLRenderTarget | undefined;
    let model: THREE.Group | undefined;
    let inspection: Inspection | undefined;
    let floorGrid: THREE.GridHelper | undefined;
    let width = 1,
      height = 1;
    const render = () => {
      if (disposed || !model) return;
      // Tight depth bounds prevent z-fighting at the garment seams.
      const distance = camera.position.length();
      camera.near = Math.max(0.03, distance - 4);
      camera.far = distance + 4;
      camera.updateProjectionMatrix();
      renderer.render(scene, camera);
    };
    controls.addEventListener("change", render);

    // Orbit around the vertical axis at 20 seconds per revolution. Leave the
    // viewer on its last frame when paused, off screen or in a background tab.
    controls.autoRotateSpeed = 3;
    const fittedTarget = new THREE.Vector3();
    let fittedDistance = 0;
    const rememberFit = () => {
      fittedTarget.copy(controls.target);
      fittedDistance = controls.getDistance();
    };
    // A zoom-in followed by an equal zoom-out restores the overview.
    const atOverview = () => Math.abs(controls.getDistance() - fittedDistance) < 1e-4 &&
      controls.target.distanceToSquared(fittedTarget) < 1e-8;
    let visible = false;
    let frame = 0;
    let previousTime = 0;
    const tick = (time: number) => {
      if (disposed || !controls.autoRotate) return;
      const elapsed = previousTime ? Math.min((time - previousTime) / 1000, 0.25) : 0;
      previousTime = time;
      controls.update(elapsed);
      frame = requestAnimationFrame(tick);
    };
    const syncPlayback = () => {
      cancelAnimationFrame(frame);
      previousTime = 0;
      if (!disposed && controls.autoRotate && visible && !document.hidden) frame = requestAnimationFrame(tick);
    };
    const visibility = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      syncPlayback();
    });
    visibility.observe(target);
    document.addEventListener("visibilitychange", syncPlayback);
    const rotate = (active: boolean) => {
      if (active === controls.autoRotate) return;
      // A wing or tail can clip when rotating away from the opening angle.
      // Fit once for the full orbit, preserving any deliberate user zoom.
      if (active && profile.landscape && model && atOverview()) {
        const distance = fitModelOrbit(model, camera, controls.target);
        controls.maxDistance = Math.max(14, distance * 2);
        controls.update(0);
        rememberFit();
      }
      controls.autoRotate = active;
      setRotating(active);
      syncPlayback();
    };
    const takeControl = () => rotate(false);
    controls.addEventListener("start", takeControl);
    const focusPoint = (event: MouseEvent) => {
      if (!model) return;
      const rect = canvas.getBoundingClientRect();
      const pointer = new THREE.Vector2(
        (event.clientX - rect.left) / rect.width * 2 - 1,
        1 - (event.clientY - rect.top) / rect.height * 2,
      );
      const ray = new THREE.Raycaster();
      ray.setFromCamera(pointer, camera);
      const hit = ray.intersectObject(model, true)[0];
      if (!hit) return;
      const offset = camera.position.clone().sub(controls.target).multiplyScalar(0.55);
      controls.target.copy(hit.point);
      camera.position.copy(hit.point).add(offset);
      controls.update();
    };
    canvas.addEventListener("dblclick", focusPoint);
    const frameModel = () => {
      controls.target.set(0, 0, 0);
      camera.position.fromArray(profile.direction);
      camera.lookAt(controls.target);
      let distance: number;
      if (profile.landscape && model) {
        distance = fitModelView(model, camera, controls.target);
      } else {
        distance = Math.max(1.55, (width * 0.59) / camera.aspect) /
          Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) + 0.42;
        camera.position.setLength(distance);
      }
      controls.minDistance = 0.6;
      controls.maxDistance = Math.max(14, distance * 2);
      controls.update(0);
      rememberFit();
      render();
    };
    const resize = () => {
      const w = target.clientWidth,
        h = target.clientHeight;
      if (!w || !h) return;
      const ratio = w / h;
      const previousRatio = camera.aspect;
      const refit = model && (ratio < 1 || camera.aspect < 1) && Math.abs(ratio - camera.aspect) > 0.12;
      renderer.setSize(w, h, false);
      camera.aspect = ratio;
      camera.updateProjectionMatrix();
      if (model && profile.landscape && Math.abs(ratio - previousRatio) > 0.02 && atOverview()) {
        const fit = controls.autoRotate ? fitModelOrbit : fitModelView;
        const distance = fit(model, camera, controls.target);
        controls.maxDistance = Math.max(14, distance * 2);
        controls.update(0);
        rememberFit();
        render();
      } else if (refit && !controls.autoRotate && atOverview()) frameModel();
      else render();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(target);
    resize();
    const failed = () => {
      if (!disposed) error.current();
    };
    canvas.addEventListener("webglcontextlost", failed);
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 30000);
    const load = async () => {
      // Skip the request if the gallery unmounts this canvas in the same turn.
      await Promise.resolve();
      if (disposed) return;
      const res = await fetch(profile.file, { signal: controller.signal });
      if (!res.ok) throw Error("model");
      const bytes = await res.arrayBuffer();
      if (disposed) return;
      const { scene: object } = await new GLTFLoader().parseAsync(bytes, "");
      if (disposed) {
        release(object);
        return;
      }
      model = object;
      const size = new THREE.Vector3(),
        center = new THREE.Vector3();
      const bounds = new THREE.Box3().setFromObject(model, true);
      bounds.getSize(size);
      bounds.getCenter(center);
      if (!size.y) throw Error("empty");
      // Keep the entire wingspan and tail within the shadow and depth ranges.
      const scale = profile.landscape
        ? 3.8 / Math.max(size.x, size.y, size.z)
        : (profile.height ?? 2.65) / size.y;
      model.scale.multiplyScalar(scale);
      model.position.sub(center.multiplyScalar(scale));
      width = size.x * scale;
      height = size.y * scale;
      model.traverse((child) => {
        if (child instanceof THREE.Mesh) child.castShadow = child.receiveShadow = true;
      });
      if (profile.landscape) {
        const radius = size.length() * scale * 0.51;
        Object.assign(key.shadow.camera, { left: -radius, right: radius, bottom: -radius, top: radius });
        key.shadow.camera.updateProjectionMatrix();
      }
      scene.add(model);
      const generator = new THREE.PMREMGenerator(renderer);
      const studio = new RoomEnvironment();
      env = generator.fromScene(studio, 0.04);
      scene.environment = env.texture;
      scene.environmentIntensity = rhino ? 0.39 : 0.5;
      studio.dispose();
      generator.dispose();
      const shadow = new THREE.Mesh(
        new THREE.PlaneGeometry(4.4, profile.landscape ? 4.4 : 2.5),
        new THREE.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          vertexShader:
            "varying vec2 v; void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
          fragmentShader:
            "varying vec2 v;void main(){float s=1.-smoothstep(.0,.5,distance(v,vec2(.5)));gl_FragColor=vec4(0.,0.,0.,s*.83);}",
        }),
      );
      shadow.rotation.x = -Math.PI / 2;
      shadow.position.y = -height / 2 - 0.01;
      shadow.visible = !profile.airborne;
      scene.add(shadow);
      inspection = createModelInspection(object);
      actions.current = {
        rotate,
        showGrid(visible) {
          if (!floorGrid) {
            if (!visible) return;
            floorGrid = new THREE.GridHelper(5.2, 20, 0x737a85, 0x454952);
            floorGrid.position.y = -height / 2 - 0.005;
            scene.add(floorGrid);
          }
          floorGrid.visible = visible;
          render();
        },
        zoom(factor) {
          camera.position.sub(controls.target).multiplyScalar(factor).add(controls.target);
          controls.update(0);
          render();
        },
        inspect(next, showWire) {
          inspection?.apply(next, showWire);
          shadow.visible = !profile.airborne && (next === "render" || next === "clay");
          render();
        },
      };
      frameModel();
      setReady(true);
    };
    load()
      .catch(failed)
      .finally(() => window.clearTimeout(timeout));
    return () => {
      disposed = true;
      controller.abort();
      window.clearTimeout(timeout);
      actions.current = null;
      observer.disconnect();
      visibility.disconnect();
      document.removeEventListener("visibilitychange", syncPlayback);
      cancelAnimationFrame(frame);
      controls.removeEventListener("start", takeControl);
      controls.removeEventListener("change", render);
      canvas.removeEventListener("dblclick", focusPoint);
      canvas.removeEventListener("webglcontextlost", failed);
      controls.dispose();
      key.shadow.dispose();
      floorGrid?.dispose();
      inspection?.dispose();
      release(scene);
      env?.dispose();
      renderer.dispose();
      canvas.remove();
    };
  }, [id, profile]);
  useEffect(() => {
    mount.current?.querySelector("canvas")?.setAttribute("aria-label", title + " 3D 모델");
  }, [id, title]);
  return (
    <section
      className={"np-art-viewer np-dark-media" + (wide ? " is-wide" : "")}
      aria-label={title + " 3D 감상"}
      data-loaded={showModel}
      data-landscape={profile?.landscape}
    >
      <div className="np-model-surface" ref={mount} inert={!showModel} />
      {!showModel && (loading ? (
        <ModelLoading id={id} generating={loading === "generating"} />
      ) : (
        <div className="np-view-loading" role="status">
          <LoaderCircle className="animate-spin" />
          모델 불러오는 중
        </div>
      ))}
      <ModelOrigin id={id} />
      {showModel && (
        <>
          <div className="np-view-modes" role="group" aria-label="표시 모드">
            {(Object.keys(VIEWER_MODES) as DisplayOption[]).map((key) => (
              <button
                key={key}
                type="button"
                aria-label={VIEWER_MODES[key]}
                aria-pressed={key === "wire" ? wire : mode === key}
                onPointerDown={(event) => {
                  if (event.pointerType === "touch") setHint(key);
                }}
                onClick={() => key === "wire" ? setWire((shown) => !shown) : setMode(key)}
              >
                <ModeSample option={key} />
                <span className="np-mode-label" role="tooltip" data-shown={hint === key}>{VIEWER_MODES[key]}</span>
              </button>
            ))}
          </div>
          <div className="np-view-tools">
            <button title="확대" aria-label="확대" onClick={() => actions.current?.zoom(0.82)}>
              <ZoomIn />
            </button>
            <button title="축소" aria-label="축소" onClick={() => actions.current?.zoom(1 / 0.82)}>
              <ZoomOut />
            </button>
            <button
              type="button"
              title={rotating ? "자동 회전 정지" : "자동 회전"}
              aria-label="자동 회전"
              aria-pressed={rotating}
              onClick={() => actions.current?.rotate(!rotating)}
            >
              {rotating ? <Pause fill="currentColor" size={16} /> : <Rotate3d />}
            </button>
            <button
              title={wide ? "전체 화면 닫기" : "전체 화면"}
              aria-label={wide ? "전체 화면 닫기" : "전체 화면"}
              onClick={() => setWide(!wide)}
            >
              {wide ? <Minimize /> : <Expand />}
            </button>
          </div>
        </>
      )}
    </section>
  );
}
