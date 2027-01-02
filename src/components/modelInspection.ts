import * as THREE from "three";

export type ModelMode = "render" | "clay" | "baseColor" | "normal";

type InspectionMaterial = THREE.Material & { wireframe: boolean };
type Variants = Partial<Record<ModelMode, InspectionMaterial>>;

function makeVariant(source: THREE.Material, mode: ModelMode): InspectionMaterial {
  // The solid render always uses the original. Only the wire version needs a clone.
  if (mode === "render") return Object.assign(source.clone(), { wireframe: true });

  const common = {
    side: source.side,
    opacity: source.opacity,
    transparent: source.transparent,
    depthWrite: source.depthWrite,
  };
  if (mode === "baseColor") {
    const colorSource = source as Partial<THREE.MeshBasicMaterial>;
    return new THREE.MeshBasicMaterial({
      ...common,
      color: colorSource.color ?? 0xffffff,
      map: colorSource.map ?? null,
      vertexColors: source.vertexColors,
      alphaMap: colorSource.alphaMap ?? null,
      alphaTest: source.alphaTest,
      toneMapped: false,
      fog: false,
    });
  }

  const surface = source as Partial<THREE.MeshStandardMaterial>;
  const detail = {
    ...common,
    normalMap: surface.normalMap ?? null,
    normalMapType: surface.normalMapType ?? THREE.TangentSpaceNormalMap,
    normalScale: surface.normalScale?.clone() ?? new THREE.Vector2(1, 1),
    flatShading: surface.flatShading ?? false,
  };
  if (mode === "normal") return new THREE.MeshNormalMaterial(detail);
  return new THREE.MeshStandardMaterial({
    ...detail,
    color: 0xa09991,
    roughness: 0.79,
    metalness: 0,
  });
}

/** Inspect the loaded glTF subtree, before adding any viewer helpers or ground planes. */
export function createModelInspection(root: THREE.Object3D) {
  const originals = new Map<THREE.Mesh, THREE.Material | THREE.Material[]>();
  const variants = new Map<THREE.Material, Variants>();
  const geometries = new Set<THREE.BufferGeometry>();
  const textures = new Set<THREE.Texture>();
  let triangles = 0;

  root.traverse((mesh) => {
    if (!(mesh instanceof THREE.Mesh)) return;
    originals.set(mesh, mesh.material);
    const geometry = mesh.geometry;
    if (!geometries.has(geometry)) {
      geometries.add(geometry);
      triangles += Math.floor((geometry.index?.count ?? geometry.attributes.position?.count ?? 0) / 3);
    }
    for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
      if (variants.has(material)) continue;
      variants.set(material, {});
      // In glTF, roughnessMap and metalnessMap often refer to one packed texture.
      for (const value of Object.values(material)) {
        if (value instanceof THREE.Texture) textures.add(value);
      }
    }
  });

  return {
    stats: { triangles, materials: variants.size, textures: textures.size },
    apply(mode: ModelMode, wire: boolean) {
      const select = (source: THREE.Material) => {
        const cache = variants.get(source)!;
        const material = (cache[mode] ??= makeVariant(source, mode));
        material.wireframe = wire;
        return material;
      };
      for (const [mesh, original] of originals) {
        mesh.material = mode === "render" && !wire
          ? original
          : Array.isArray(original) ? original.map(select) : select(original);
      }
    },
    dispose() {
      for (const [mesh, original] of originals) mesh.material = original;
      for (const cache of variants.values()) {
        for (const material of Object.values(cache)) material.dispose();
      }
      originals.clear();
      variants.clear();
    },
  };
}
