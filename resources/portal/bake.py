"""
Bakes resources/portal/portal.blend into the GLB the Portal scene loads.

Everything in the "Portal scene" collection that does not glow is joined into
one mesh, unwrapped into a single atlas and lit by Cycles, so the browser draws
it in one call with no lights. The glowing surfaces are exported as they are:
the site gives them their own materials. Mesh names are the contract with
world/portalWorld/actors/createPortalModel.js.

Run from the repo root after editing the .blend, which is left unchanged:

    blender -b resources/portal/portal.blend -P resources/portal/bake.py -- [size] [samples]
"""
import math
import os
import sys
import tempfile

import bpy

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "../.."))
OUTPUT = os.path.join(ROOT, "public/static/models/portal/portalScene.glb")

args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
SIZE = int(args[0]) if len(args) > 0 else 2048
SAMPLES = int(args[1]) if len(args) > 1 else 256
MARGIN = 6
BURIED_ISLAND_SCALE = 0.05

scene = bpy.context.scene
objects = list(bpy.data.collections["Portal scene"].objects)


def glows(obj):
    return any(m.name.endswith("Glow") for m in obj.data.materials)


def join(group, name):
    bpy.ops.object.select_all(action="DESELECT")
    for obj in group:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = group[0]
    bpy.ops.object.join()
    joined = bpy.context.view_layer.objects.active
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    joined.name = joined.data.name = name
    return joined


def unwrap(obj):
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    while obj.data.uv_layers:
        obj.data.uv_layers.remove(obj.data.uv_layers[0])
    obj.data.uv_layers.new(name="UVMap")
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(
        angle_limit=math.radians(50), island_margin=0, area_weight=0, scale_to_bounds=False
    )
    bpy.ops.uv.average_islands_scale()
    bpy.ops.object.mode_set(mode="OBJECT")

    # Faces nobody can see keep a token texel or two, not a share of the atlas
    uvs = obj.data.uv_layers.active.data
    for face in obj.data.polygons:
        if face.normal.z < -0.9 and face.center.z < -0.01:
            for loop in face.loop_indices:
                uvs[loop].uv = uvs[loop].uv * BURIED_ISLAND_SCALE

    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.select_all(action="SELECT")
    bpy.ops.uv.pack_islands(
        rotate=True, margin_method="FRACTION", margin=MARGIN / SIZE, shape_method="CONCAVE"
    )
    bpy.ops.object.mode_set(mode="OBJECT")


def bake(obj):
    image = bpy.data.images.new("bake", SIZE, SIZE, float_buffer=True)
    for material in obj.data.materials:
        nodes = material.node_tree.nodes
        target = nodes.new("ShaderNodeTexImage")
        target.image = image
        nodes.active = target

    scene.render.engine = "CYCLES"
    scene.cycles.samples = SAMPLES
    scene.cycles.use_denoising = True
    scene.cycles.sample_clamp_indirect = 4
    bpy.ops.object.bake(type="COMBINED", margin=MARGIN, margin_type="EXTEND", use_clear=True)

    # save_render applies the scene's view transform, which the site then shows as is
    scene.render.image_settings.file_format = "JPEG"
    scene.render.image_settings.quality = 88
    path = os.path.join(tempfile.mkdtemp(), "portalBake.jpg")
    image.save_render(path, scene=scene)
    return path


def use_texture(obj, path):
    material = bpy.data.materials.new("Baked")
    material.use_nodes = True
    nodes = material.node_tree.nodes
    texture = nodes.new("ShaderNodeTexImage")
    texture.image = bpy.data.images.load(path)
    material.node_tree.links.new(
        texture.outputs["Color"], nodes["Principled BSDF"].inputs["Base Color"]
    )
    obj.data.materials.clear()
    obj.data.materials.append(material)
    for name in [a.name for a in obj.data.attributes if a.name in ("grain", "cut", "tint")]:
        obj.data.attributes.remove(obj.data.attributes[name])


solid = join([o for o in objects if not glows(o)], "baked")
portal = bpy.data.objects["Portal surface"]
lamps = join([o for o in bpy.data.collections["Portal scene"].objects if glows(o) and o != portal], "lampGlass")
portal.name = portal.data.name = "portalSurface"

unwrap(solid)
use_texture(solid, bake(solid))

bpy.ops.object.select_all(action="DESELECT")
for obj in (solid, portal, lamps):
    obj.select_set(True)
bpy.ops.export_scene.gltf(
    filepath=OUTPUT,
    export_format="GLB",
    use_selection=True,
    export_normals=False,
    export_image_format="AUTO",
    export_vertex_color="NONE",
)
print("wrote", OUTPUT, os.path.getsize(OUTPUT), "bytes")
