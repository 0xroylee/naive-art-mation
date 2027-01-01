"""Blender 5.3 + MPFB 2.0.18. Adapted from the local SomenRush / Soap Panic character workflow."""

import sys, bpy, bmesh, numpy as np
from pathlib import Path
from mathutils import Vector
from bl_ext.user_default.mpfb.services import (
    HumanService as Human,
    TargetService,
    AssetService,
    LocationService,
)
from bl_ext.user_default.mpfb.services.faceservice import FaceService

hair = "long01"
clothes = "female_casualsuit01"
skin = "onlytheghosts_young_eurasian_female"
race = {"asian": 0.9, "caucasian": 0.1, "african": 0.0}
bpy.ops.wm.read_factory_settings(use_empty=True)
p = TargetService.get_default_macro_info_dict()
p.update(
    age=0.42,
    gender=0.0,
    muscle=0.46,
    weight=0.47,
    race=race,
)
body = Human.create_human(macro_detail_dict=p, scale=0.1)
base = Path(LocationService.get_user_data())
Human.set_character_skin(
    str(base / f"skins/{skin}/{skin}.mhmat"), body, skin_type="GAMEENGINE"
)
rig = Human.add_builtin_rig(body, "game_engine")
for kind, folder, name in [
    ("Clothes", "clothes", clothes),
    ("Eyes", "eyes", "high-poly"),
    ("Eyebrows", "eyebrows", "eyebrow001"),
    ("Teeth", "teeth", "teeth_base"),
    ("Tongue", "tongue", "tongue01"),
    ("Hair", "hair", hair),
]:
    if name:
        src = AssetService.find_asset_absolute_path(
            name + ".mhclo", asset_subdir=folder
        )
        Human.add_mhclo_asset(
            src, body, asset_type=kind, subdiv_levels=0, material_type="GAMEENGINE"
        )
FaceService.load_targets(body, load_microsoft_visemes=False, load_arkit_faceunits=True)
FaceService.interpolate_targets(body)
bpy.context.view_layer.update()
# Collapse the identity morphs once, leaving only the acting controls in the GLB.
keep = (
    "eyeBlinkLeft",
    "eyeBlinkRight",
    "eyeWideLeft",
    "eyeWideRight",
    "mouthSmileLeft",
    "mouthSmileRight",
    "browInnerUp",
    "jawOpen",
    "mouthUpperUpLeft",
    "mouthUpperUpRight",
)
centers = {}
for ob in list(bpy.context.scene.objects):
    if ob.type != "MESH":
        continue
    for m in list(ob.modifiers):
        if m.type != "ARMATURE":
            ob.modifiers.remove(m)
    keys = ob.data.shape_keys
    if keys:
        data = np.empty(len(ob.data.vertices) * 3, dtype="f")
        keys.key_blocks[0].data.foreach_get("co", data)
        delta = np.zeros_like(data)
        for k in list(keys.key_blocks)[1:]:
            if k.name.startswith("$") and k.value:
                v = np.empty_like(data)
                k.data.foreach_get("co", v)
                delta += (v - data) * k.value
            if (
                k.name not in keep
                or ob != body
                and "teeth" not in ob.name
                and "tongue" not in ob.name
            ):
                ob.shape_key_remove(k)
        for k in keys.key_blocks:
            k.data.foreach_get("co", data)
            k.data.foreach_set("co", data + delta)
        keys.key_blocks[0].data.foreach_get("co", data)
        ob.data.vertices.foreach_set("co", data)
        if len(keys.key_blocks) == 1:
            ob.shape_key_clear()
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    garment = clothes in ob.name
    if ob == body or garment:
        bad = set()
        for v in ob.data.vertices:
            if ob == body:
                groups = {
                    ob.vertex_groups[g.group].name for g in v.groups if g.weight > 0.5
                }
                if "body" not in groups or any(
                    g.startswith("Delete.") and clothes in g
                    for g in groups
                ):
                    bad.add(v.index)
            # The shipped waist-up suit starts at 0.87 m.
            if v.co.z < (0.87 if garment else 0.55) and abs(v.co.x) < 0.28:
                bad.add(v.index)
        bmesh.ops.delete(
            bm, geom=[v for v in bm.verts if v.index in bad], context="VERTS"
        )
    if "high-poly" in ob.name:
        uv = bm.loops.layers.uv.active
        bmesh.ops.delete(
            bm,
            geom=[
                f
                for f in bm.faces
                if all(l[uv].uv.x > 0.8 and l[uv].uv.y < 0.2 for l in f.loops)
            ],
            context="FACES",
        )
    bm.to_mesh(ob.data)
    bm.free()
    ob.data.update()
    for f in ob.data.polygons:
        f.use_smooth = True
    if "high-poly" in ob.name:
        for sign, n in [(1, "gaze_l"), (-1, "gaze_r")]:
            ids = [v.index for v in ob.data.vertices if v.co.x * sign > 0]
            vs = np.array([ob.data.vertices[i].co[:] for i in ids])
            centers[n] = Vector((vs.min(axis=0) + vs.max(axis=0)) * 0.5)
            for g in ob.vertex_groups:
                g.remove(ids)
            ob.vertex_groups.new(name=n).add(ids, 1.0, "REPLACE")
    tree = ob.data.materials[0].node_tree
    bs = next(n for n in tree.nodes if n.type == "BSDF_PRINCIPLED")
    for attr in ("Normal", "Alpha", "Roughness", "Metallic"):
        for link in list(bs.inputs[attr].links):
            tree.links.remove(link)
    bs.inputs["Roughness"].default_value = 0.62
    ob.data.materials[0].surface_render_method = "DITHERED"
    if "eyebrow" in ob.name or hair and hair in ob.name:
        for link in list(bs.inputs["Base Color"].links):
            tree.links.remove(link)
        bs.inputs["Base Color"].default_value = (0.009, 0.006, 0.009, 1)
    if bs.inputs["Base Color"].links:
        node = bs.inputs["Base Color"].links[0].from_node
        if node.type == "TEX_IMAGE":
            im = node.image
            size = 1024 if ob == body else 512
            if im.size[0] > size:
                im.scale(size, size)
                im.pack()
    print("EXPORT", ob.name, len(ob.data.vertices))
bpy.context.view_layer.objects.active = rig
bpy.ops.object.mode_set(mode="EDIT")
for n, c in centers.items():
    b = rig.data.edit_bones.new(n)
    b.head = c
    b.tail = c + Vector((0, 0, 0.012))
    b.parent = rig.data.edit_bones["head"]
bpy.ops.object.mode_set(mode="OBJECT")
print("EYES", centers)
out = Path(sys.argv[-1])
bpy.ops.export_scene.gltf(
    filepath=str(out),
    export_format="GLB",
    export_animations=False,
    export_image_format="JPEG",
    export_jpeg_quality=90,
    export_morph_normal=True,
    export_yup=True,
)
