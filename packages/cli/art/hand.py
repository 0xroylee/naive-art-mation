"""Export the right hand and forearm from the same MPFB game rig as the cast."""

from pathlib import Path
import bmesh, bpy, sys
from bl_ext.user_default.mpfb.services import (
    HumanService as Human,
    TargetService,
    LocationService,
)

bpy.ops.wm.read_factory_settings(use_empty=True)
props = TargetService.get_default_macro_info_dict()
props.update(
    age=0.5,
    gender=1.0,
    muscle=0.5,
    weight=0.48,
    race={"asian": 0.9, "caucasian": 0.1, "african": 0.0},
)
body = Human.create_human(macro_detail_dict=props, scale=0.1)
skin = (
    Path(LocationService.get_user_data())
    / "skins/young_asian_male/young_asian_male.mhmat"
)
Human.set_character_skin(str(skin), body, skin_type="GAMEENGINE")
rig = Human.add_builtin_rig(body, "game_engine")
bpy.context.view_layer.update()
body.shape_key_add(name="rest", from_mix=True)
verts = [v.co.copy() for v in body.data.shape_keys.key_blocks["rest"].data]
body.shape_key_clear()
for v, co in zip(body.data.vertices, verts):
    v.co = co
for m in list(body.modifiers):
    if m.type != "ARMATURE":
        body.modifiers.remove(m)
bones = rig.data.bones["lowerarm_r"]
use = {b.name for b in [bones] + list(bones.children_recursive)}
delete = []
for v in body.data.vertices:
    names = {body.vertex_groups[g.group].name for g in v.groups if g.weight > 0.1}
    if "body" not in names or not names & use:
        delete.append(v.index)
bm = bmesh.new()
bm.from_mesh(body.data)
bm.verts.ensure_lookup_table()
bmesh.ops.delete(bm, geom=[bm.verts[i] for i in delete], context="VERTS")
bmesh.ops.subdivide_edges(
    bm, edges=list(bm.edges), cuts=1, use_grid_fill=True, smooth=0.52
)
bm.to_mesh(body.data)
bm.free()
for f in body.data.polygons:
    f.use_smooth = True
bs = next(
    n for n in body.data.materials[0].node_tree.nodes if n.type == "BSDF_PRINCIPLED"
)
for attr in ["Normal", "Roughness", "Alpha"]:
    for link in list(bs.inputs[attr].links):
        body.data.materials[0].node_tree.links.remove(link)
im = bs.inputs["Base Color"].links[0].from_node.image
im.scale(1024, 1024)
im.pack()
out = Path(sys.argv[-1])
bpy.ops.export_scene.gltf(
    filepath=str(out),
    export_format="GLB",
    export_image_format="JPEG",
    export_jpeg_quality=88,
    export_animations=False,
)
