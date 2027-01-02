// Regenerate responsive catalog assets with node scripts/prepare-images.mjs.
// Originals remain valid reference URLs in saved projects, boards and notes.
import { mkdir, readFile, readdir, stat, writeFile } from "node:fs/promises";
import { extname, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = fileURLToPath(new URL("../", import.meta.url));
const input = join(root, "public/images");
const output = join(root, "public/webp");
const widths = [160, 480, 864];
const recipeTime = (await stat(fileURLToPath(import.meta.url))).mtimeMs;
const manifest = {};
const seen = new Set();
const files = (await readdir(input, {recursive: true})).sort();
const jobs = files.filter(file =>
  /\.(png|jpe?g|webp)$/i.test(file) &&
  // Leave the tiny logo and the source assets of the modeling tools alone.
  !/^(logo\.png|orc[\\/]|orc_3D[\\/])/.test(file)
);

async function render(file) {
  const path = join(input, file);
  const key = "/images/" + relative(input, path).split(sep).map(encodeURIComponent).join("/");
  const id = file.slice(0, -extname(file).length).replace(/[\\/]/g, "-").replaceAll(" ", "");
  if (seen.has(id)) throw new Error("Duplicate image name " + id);
  seen.add(id);
  const changed = Math.max(recipeTime, (await stat(path)).mtimeMs);
  const {width, height} = await sharp(path).metadata();
  const full = Math.min(width, 1920);
  const nativeWebp = file.endsWith(".webp") && width === full;
  const variants = widths.filter(w => w < full);
  if (!nativeWebp) variants.push(full);
  for (const w of variants) {
    const dest = join(output, id + "-" + w + ".webp");
    const cached = await stat(dest).catch(() => null);
    if (cached && cached.size && cached.mtimeMs >= changed) continue;
    const size = w <= 160 ? 76 : w <= 480 ? 81 : w <= 864 ? 84 : 88;
    await sharp(path).resize({width:w, withoutEnlargement:true})
      .webp({quality:size, effort:4, smartSubsample:true})
      .toFile(dest);
  }
  manifest[key] = [id, full, Math.round(height * full / width)];
}

await mkdir(output, { recursive: true });
for (let start=0; start<jobs.length; start+=4) {
  await Promise.all(jobs.slice(start, start+4).map(render));
}
const data = Object.keys(manifest).sort().map(key =>
  "  " + JSON.stringify(key) + ": " + JSON.stringify(manifest[key])
);
const manifestPath = join(root, "src/imageVariants.json");
const json = "{\n" + data.join(",\n") + "\n}\n";
if (await readFile(manifestPath, "utf8").catch(() => "") !== json) {
  await writeFile(manifestPath, json);
}
console.log("Prepared", jobs.length, "responsive images.");
