import assert from "node:assert/strict";
import { test } from "node:test";
import {
  PROJECT_FOLDERS_KEY,
  STARTER_FOLDERS,
  initialFolderLayout,
  deleteProjectFolder,
  filterProjectsByFolder,
  moveProjects,
  validateFolderName,
  type ProjectFolder,
} from "./projectFolders";

const folders: readonly ProjectFolder[] = [
  { id: "a", name: "숲의 전설" },
  { id: "b", name: "Arena EX" },
  { id: "c", name: "신규 게임" },
];
const projects = [
  { id: 1, name: "엘프", folderId: "a", pinned: true },
  { id: 2, name: "오크", folderId: "b" },
  { id: 3, name: "와이번", folderId: "a", viewerImages: ["dragon.png"] },
  { id: 4, name: "공룡" },
  { id: 5, name: "전사", folderId: "missing" },
];

test("folder names reject blanks and normalize spacing, case and Hangul when checking duplicates", () => {
  assert.equal(PROJECT_FOLDERS_KEY, "neopoly_project_folders_v1");
  assert.deepEqual(validateFolderName(" \t\u3000\u200B ", folders), { ok: false, reason: "empty" });
  assert.deepEqual(validateFolderName("  원정대   2  ", folders), { ok: true, name: "원정대 2" });
  for (const name of [" ARENA  ex  ", "숲의 전설".normalize("NFD")]) {
    assert.deepEqual(validateFolderName(name, folders), { ok: false, reason: "duplicate" });
  }
});

test("renaming only allows the current folder to keep its own name", () => {
  assert.deepEqual(validateFolderName(" 숲의 전설 ", folders, "a"), { ok: true, name: "숲의 전설" });
  assert.deepEqual(validateFolderName("Arena EX", folders, "a"), { ok: false, reason: "duplicate" });
});

test("filters keep project order and include stale links in unfiled", () => {
  const ids = (filter: string) => filterProjectsByFolder(projects, filter, folders).map(p => p.id);
  assert.deepEqual(ids("all"), [1, 2, 3, 4, 5]);
  assert.deepEqual(ids("a"), [1, 3]);
  assert.deepEqual(ids("unfiled"), [4, 5]);
  assert.deepEqual(ids("c"), []);
  assert.deepEqual(ids("missing"), []);
  assert.deepEqual(filterProjectsByFolder(projects, "unfiled", []), projects);
});

test("batch movement accepts selections across folders and preserves project metadata", () => {
  const moved = moveProjects(projects, [1, 2, 4, 4, 99], "b");
  assert.deepEqual(moved.map(p => p.folderId), ["b", "b", "a", "b", "missing"]);
  assert.equal(moved[0].pinned, true);
  assert.equal(moved[1], projects[1]);
  assert.equal(moved[2], projects[2]);
  assert.equal(projects[0].folderId, "a");
  assert.ok(!("folderId" in projects[3]));
  assert.deepEqual(moveProjects(projects, [], "c"), projects);
  assert.deepEqual(moveProjects(projects, [1], "all"), projects);
});

test("removing selections clears the link without deleting projects or writing reserved IDs", () => {
  const selected = new Set([1, 3, 5]);
  const removed = moveProjects(projects, selected, "unfiled");
  assert.deepEqual(removed, moveProjects(projects, selected));
  assert.deepEqual(removed.map(p => p.id), [1, 2, 3, 4, 5]);
  assert.equal(removed[1], projects[1]);
  for (const project of removed.filter(p => selected.has(p.id))) assert.ok(!("folderId" in project));
});

test("deleting a folder removes only its links, including projects outside the current selection", () => {
  const result = deleteProjectFolder(folders, projects, "a");
  assert.deepEqual(result.folders, folders.slice(1));
  assert.deepEqual(result.projects, moveProjects(projects, [1, 3]));
  assert.equal(result.projects[2].viewerImages, projects[2].viewerImages);
  assert.equal(result.projects[4], projects[4]);
  assert.equal(folders.length, 3);
  assert.equal(projects[2].folderId, "a");
  assert.deepEqual(deleteProjectFolder(folders, projects, "c").projects, projects);
  for (const id of ["missing", "all", "unfiled"]) {
    assert.deepEqual(deleteProjectFolder(folders, projects, id), { folders, projects });
  }
});

test("the starter layout includes the wyvern and keeps local projects separate from the demo works", () => {
  const saves = [1,2,3,4,5,6,7,8,1798000000000].map(id => ({ id, name: String(id) }));
  const sorted = initialFolderLayout(saves);
  const ids = (id: string) => filterProjectsByFolder(sorted, id, STARTER_FOLDERS).map(p => p.id);
  assert.deepEqual(STARTER_FOLDERS.map(folder => folder.name), ["판타지", "MY 포스코"]);
  assert.deepEqual(ids("fantasy"), [1,2,3,6]);
  assert.deepEqual(ids("my-posco"), [7,8]);
  assert.deepEqual(ids("unfiled"), [4,5,1798000000000]);
  assert.deepEqual(initialFolderLayout([{ id: 1, folderId: "mine" }]), [{ id: 1, folderId: "mine" }]);
});
