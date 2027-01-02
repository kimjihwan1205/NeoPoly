import type { StudioId } from "./studioCharacters";
import type { TurnaroundModuleSession } from "./turnaroundModuleSession";

// Metadata of the GLBs used by ArtworkViewer, verified against the files in
// studioModelInfo.test.ts. Reading a project never downloads a second model.
export const studioModelInfo = {
  1: {
    bytes: 21691456, triangles: 647632, vertices: 418549, meshes: 44, uvMeshes: 30,
    materials: 44, images: 22, largest: [2048, 1024], baseColor: 30, normal: 30, metallicRoughness: 0,
  },
  2: {
    bytes: 6976728, triangles: 54596, vertices: 76701, meshes: 46, uvMeshes: 46,
    materials: 3, images: 9, largest: [2048, 2048], baseColor: 3, normal: 3, metallicRoughness: 3,
  },
  3: {
    bytes: 10498404, triangles: 269398, vertices: 205054, meshes: 24, uvMeshes: 16,
    materials: 24, images: 14, largest: [832, 832], baseColor: 16, normal: 16, metallicRoughness: 0,
  },
  4: {
    bytes: 11824004, triangles: 331082, vertices: 209916, meshes: 29, uvMeshes: 25,
    materials: 29, images: 14, largest: [768, 768], baseColor: 25, normal: 25, metallicRoughness: 0,
  },
  5: {
    bytes: 16508776, triangles: 507040, vertices: 309914, meshes: 34, uvMeshes: 23,
    materials: 34, images: 24, largest: [2048, 1024], baseColor: 23, normal: 23, metallicRoughness: 0,
  },
  6: {
    bytes: 7989984, triangles: 122410, vertices: 144070, meshes: 15, uvMeshes: 15,
    materials: 15, images: 14, largest: [2048, 2048], baseColor: 7, normal: 7, metallicRoughness: 0,
  },
} as const satisfies Record<StudioId, object>;

type ProjectInfo = {
  polygonCount?: number;
  tags: string[];
  selectedGridImage?: number;
  moduleSession?: Pick<TurnaroundModuleSession, "studioId" | "selectedGridImage" | "isModuleListConfirmed" | "moduleParts">;
};

export function studioModelRows(id: StudioId, tab: "modeling" | "texture" | "rigging", project: ProjectInfo): string[][] {
  const model = studioModelInfo[id];
  if (tab === "texture") {
    const mapped = (count: number) => count ? `${count} / ${model.materials}개 재질` : "—";
    return [
      ["재질 수", String(model.materials)],
      ["텍스처 이미지", `${model.images}장`],
      ["최대 해상도", model.largest.join(" × ")],
      ["베이스 컬러 맵", mapped(model.baseColor)],
      ["노멀 맵", mapped(model.normal)],
      ["메탈릭·러프니스 맵", mapped(model.metallicRoughness)],
    ];
  }
  // The current preview files contain rigid meshes only.
  if (tab === "rigging") return [
    ["스킨", "미포함"],
    ["본 수", "—"],
    ["모프 타깃", "—"],
    ["애니메이션 클립", "—"],
  ];

  const target = project.polygonCount?.toLocaleString("ko-KR") ??
    project.tags.find(tag => /^#\d+K$/i.test(tag))?.slice(1);
  const parts = project.moduleSession;
  const confirmed = parts?.isModuleListConfirmed && (parts.studioId ?? 2) === id &&
    (parts.selectedGridImage ?? 0) === (project.selectedGridImage ?? 0) && Array.isArray(parts.moduleParts);
  return [
    ...(target ? [["목표 폴리곤 수", target]] : []),
    ["삼각형 수", model.triangles.toLocaleString("ko-KR")],
    ["버텍스 수", model.vertices.toLocaleString("ko-KR")],
    ["메시 수", String(model.meshes)],
    ["UV 매핑", `${model.uvMeshes} / ${model.meshes}개 메시`],
    ["확정 부품", confirmed ? `${parts.moduleParts.length}개` : "—"],
    ["파일", `GLB · ${(model.bytes / 1_000_000).toFixed(2)} MB`],
  ];
}
