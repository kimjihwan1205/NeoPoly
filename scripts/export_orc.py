"""Run with blender -b --factory-startup --python-exit-code 1 -P scripts/export_orc.py [-- --output FILE].
The leather pass uses the project's Node.js runtime and sharp dependency.
"""
import argparse
import subprocess
import sys
from tempfile import TemporaryDirectory
from pathlib import Path
import bpy
import numpy as np

folder = Path(__file__).resolve().parents[1] / "public/models/orc"
parser = argparse.ArgumentParser()
parser.add_argument("--output", type=Path, default=folder / "preview.glb")
args = parser.parse_args(sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else [])
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.wm.fbx_import(filepath=str(folder / "orc_20260603.fbx"))
materials = {}


def texture(tree, prefix, channel):
    # The body albedo alone has an extra "orc_" in the original asset name.
    if prefix == "orc_body" and channel == "BaseColor":
        prefix = "orc_orc_body"
    path = folder / "orc_texture" / f"{prefix}_{channel}.1001.tga"
    node = tree.nodes.new("ShaderNodeTexImage")
    node.image = bpy.data.images.load(str(path), check_existing=False)
    if channel != "BaseColor":
        node.image.colorspace_settings.name = "Non-Color"
    if channel == "Normal":
        # The supplied TGA normals are Y-down (DirectX). glTF expects Y-up.
        # Work on the in-memory copy, leaving all original textures untouched.
        rgba = np.empty(len(node.image.pixels), dtype=np.float32)
        node.image.pixels.foreach_get(rgba)
        rgba[1::4] = 1.0 - rgba[1::4]
        node.image.pixels.foreach_set(rgba)
        node.image.update()
    if channel in ("Metallic", "Roughness"):
        # Keep fine surface detail on the normal maps. Lower-frequency material
        # channels take a quarter of the texture memory at 1024 x 1024.
        node.image.scale(1024, 1024)
    return node.outputs["Color"]


for key, prefix, normal_strength in [
    ("skin", "orc_body", .55),
    ("equipment", "orc_02 - Default", .8),
]:
    mat = bpy.data.materials.new(key)
    if not mat.node_tree:
        mat.use_nodes = True
    tree = mat.node_tree
    shader = tree.nodes.get("Principled BSDF")
    tree.links.new(texture(tree, prefix, "BaseColor"), shader.inputs["Base Color"])
    normal = tree.nodes.new("ShaderNodeNormalMap")
    normal.inputs["Strength"].default_value = normal_strength
    tree.links.new(texture(tree, prefix, "Normal"), normal.inputs["Color"])
    tree.links.new(normal.outputs["Normal"], shader.inputs["Normal"])
    # Blender packs these grayscale maps into glTF's shared G/B channels.
    for channel in ("Roughness", "Metallic"):
        tree.links.new(texture(tree, prefix, channel), shader.inputs[channel])
    materials[key] = mat

for obj in bpy.context.scene.objects:
    if obj.type != "MESH":
        continue
    for slot in obj.material_slots:
        body = any(n in (obj.name + slot.name).lower() for n in ("01 - default", "orc_body", "오크몸", "오크_06-15"))
        slot.material = materials["skin" if body else "equipment"]
    print(obj.name, obj.active_material.name if obj.active_material else "missing")
# Three.js derives the tangent frame from the UVs; exporting split tangents
# for this FBX more than doubles the size of the mesh buffers.
# Keep the shared equipment atlas intact. Only publish the finished preview
# once the two trouser UV islands have their own maps and cuff correction.
with TemporaryDirectory(prefix="neopoly-orc-") as workspace:
    base = Path(workspace) / "equipment.glb"
    bpy.ops.export_scene.gltf(filepath=str(base), export_format="GLB",
        export_image_format="JPEG", export_jpeg_quality=89, export_animations=False, export_tangents=False,
        export_cameras=False, export_lights=False, export_skins=False)
    leather = Path(__file__).resolve().parent / "orc" / "leather.mjs"
    subprocess.run(["node", str(leather), str(base), str(args.output.resolve())], check=True)
