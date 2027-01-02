export const PROJECT_FOLDERS_KEY = "neopoly_project_folders_v1";

export type ProjectFolder = { id: string; name: string };
export type FolderFilter = "all" | "unfiled" | string;
type FolderProject = { id: number; folderId?: string };

function cleanName(name: string) {
  return name.normalize("NFC").replace(/\u200B/g, "").trim().replace(/\s+/g, " ");
}

export function validateFolderName(
  name: string,
  folders: readonly ProjectFolder[],
  exceptId?: string,
): { ok: true; name: string } | { ok: false; reason: "empty" | "duplicate" } {
  const cleaned = cleanName(name);
  if (!cleaned) return { ok: false, reason: "empty" };
  const key = cleaned.toLowerCase();
  if (folders.some(folder => folder.id !== exceptId && cleanName(folder.name).toLowerCase() === key)) {
    return { ok: false, reason: "duplicate" };
  }
  return { ok: true, name: cleaned };
}

function isFolderId(id: string) {
  return !!id.trim() && id !== "all" && id !== "unfiled";
}

export function filterProjectsByFolder<T extends FolderProject>(
  projects: readonly T[],
  filter: FolderFilter,
  folders: readonly ProjectFolder[],
): T[] {
  if (filter === "all") return projects.slice();
  // The two lists are persisted separately. Stale links must remain discoverable.
  if (filter === "unfiled") {
    const ids = new Set(folders.map(folder => folder.id).filter(isFolderId));
    return projects.filter(project => !project.folderId || !ids.has(project.folderId));
  }
  if (!isFolderId(filter) || !folders.some(folder => folder.id === filter)) return [];
  return projects.filter(project => project.folderId === filter);
}

function unfile<T extends FolderProject>(project: T): T {
  const copy = { ...project };
  delete copy.folderId;
  return copy;
}

export function moveProjects<T extends FolderProject>(
  projects: readonly T[],
  ids: readonly number[] | ReadonlySet<number>,
  folderId?: string,
): T[] {
  if (folderId === "all") return projects.slice();
  const selected = new Set(ids);
  const target = folderId && isFolderId(folderId) ? folderId : undefined;
  return projects.map(project => {
    if (!selected.has(project.id) || project.folderId === target) return project;
    return target ? { ...project, folderId: target } : unfile(project);
  });
}

export function deleteProjectFolder<T extends FolderProject>(
  folders: readonly ProjectFolder[],
  projects: readonly T[],
  folderId: string,
): { folders: ProjectFolder[]; projects: T[] } {
  if (!isFolderId(folderId) || !folders.some(folder => folder.id === folderId)) {
    return { folders: folders.slice(), projects: projects.slice() };
  }
  return {
    folders: folders.filter(folder => folder.id !== folderId),
    projects: projects.map(project => project.folderId === folderId ? unfile(project) : project),
  };
}

// Assign the sample works only when a library first gains folder support.
// Local workflow saves have their own IDs and keep their current location.
export const STARTER_FOLDERS: ProjectFolder[] = [
  { id: "fantasy", name: "판타지" },
  { id: "my-posco", name: "MY 포스코" },
];

export function initialFolderLayout<T extends FolderProject>(projects: readonly T[]): T[] {
  return projects.map(project => {
    if (project.folderId) return project;
    if ([1, 2, 3, 6].includes(project.id)) return { ...project, folderId: "fantasy" };
    if ([7, 8].includes(project.id)) return { ...project, folderId: "my-posco" };
    return project;
  });
}
