"""Run in Blender with -- assembly.json puppet.glb STYLE. All distances in metres."""

import json
import sys
from math import cos, sin, tau
from pathlib import Path
from random import Random

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector

# The exporter performs the inverse conversion. Conjugate every local frame,
# including mount points, so children can still rotate about the original axes.
Z_UP = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
ROUGHNESS = {"carved-wood": .72, "clay": .89, "felt": 1., "vintage-toy": .29}


def pigment(style):
    """One repeatable tile per puppet. No external image files or runtime shaders."""
    size = 256
    rng = np.random.default_rng(340)
    v, u = np.indices((size, size)) * (tau / size)
    speck = rng.standard_normal(u.shape)
    if style == "carved-wood":
        rings = 15*u + 2.5*np.sin(v + 2*np.sin(u)) + .61*np.sin(3*v + 4*u)
        pores = np.maximum(0, np.cos(rings))**6
        tone = .956 - .075*pores + .024*np.sin(3*rings) + .027*speck
    elif style == "clay":
        whorl = np.cos(18*np.sin(u) + 28*np.cos(v + .2*np.sin(2*u)))
        tone = .95 + .018*whorl + .029*speck + .032*np.sin(2*u+v)
    elif style == "felt":
        # Short crossed fibres with a loose nap.
        nap = sum(np.roll(speck, (i, i//2), axis=(0, 1)) for i in range(5))
        tone = .91 + .028*nap + .024*nap.T + .039*speck
    else:
        tone = .98 + .02*speck - .32*(speck > 2.45)
    image = bpy.data.images.new(style, size, size)
    rgba = np.ones((size, size, 4), dtype=np.float32)
    rgba[:, :, :3] = np.clip(tone, .25, 1.)[:, :, None]
    image.pixels.foreach_set(rgba.ravel())
    image.pack()
    return image


def material(guide, style, tile):
    name = guide["material"]
    mat = bpy.data.materials.new(name)
    tree = mat.node_tree
    shader = tree.nodes.get("Principled BSDF")
    shader.inputs["Roughness"].default_value = min(1., ROUGHNESS[style] + .3*(guide["roughness"]-.85))
    texture = tree.nodes.new("ShaderNodeTexImage")
    texture.image = tile
    tree.links.new(texture.outputs["Color"], shader.inputs["Base Color"])
    return mat


def shape(bm, style, name, depth):
    # A thin decal, a resting sole or a tiny feature needs its original contacts.
    if depth < .025 or name.startswith(("tread", "sole", "toe", "white", "iris")):
        return
    if style == "vintage-toy":
        rims = [e for e in bm.edges if e.calc_face_angle(0.) > .62]
        if rims:
            bmesh.ops.bevel(bm, geom=rims, offset=.0016, segments=2, clamp_overlap=True)
        return

    # Cut large spans before displacing. Welding first keeps both sides of
    # Sculta's split normal seams attached through the new cuts.
    spans = [e for e in bm.edges if e.calc_length() > .036]
    if spans:
        bmesh.ops.subdivide_edges(bm, edges=spans, cuts=1, use_grid_fill=True)
    bm.normal_update()
    moves = []
    for vertex in bm.verts:
        x, y, z = vertex.co
        if style == "carved-wood":
            cut = sin(127*x + 86*y + 9*z) * sin(66*y - 17*z)
            delta = .0015*cut - .00045
        elif style == "clay":
            presses = sin(47*x + 32*y)*sin(53*z - 19*x) + .3*sin(101*y - 92*z)
            delta = .0019*presses
        else:
            delta = .0015 + .00095*sin(480*x + 115*y)*sin(377*z + 440*y)
        move = vertex.normal * delta
        if style != "carved-wood" and vertex.link_edges:
            neighbours = [e.other_vert(vertex).co for e in vertex.link_edges]
            rounding = sum(neighbours, Vector()) / len(neighbours) - vertex.co
            move += rounding.normalized() * min(rounding.length*.32, .0018)
        moves.append((vertex, move))
    for vertex, move in moves:
        vertex.co += move


def finish(bm, colors, style, name):
    bm.normal_update()
    uv = bm.loops.layers.uv.new()
    random = Random(name)
    angle = random.uniform(-.41, .41)
    span = random.uniform(.13, .21)
    detail = name.startswith(("white", "iris", "glint", "mouth", "lip", "arch"))
    for face in bm.faces:
        face.smooth = detail or style != "carved-wood"
        # Local box projection follows the part through poses. Use the same
        # projection for every corner of each triangle, including end grain.
        axis = max(range(3), key=lambda i: abs(face.normal[i]))
        for loop in face.loops:
            x, y, z = loop.vert.co
            s, t = ((y, z), (x, z), (x, y))[axis]
            if detail:
                loop[uv].uv = (.5, .5)
            else:
                loop[uv].uv = ((s*cos(angle) - t*sin(angle))/span, (t*cos(angle) + s*sin(angle))/span)
    for edge in bm.edges:
        edge.smooth = edge.calc_face_angle(0.) < .91

    for vertex in bm.verts:
        x, y, z = vertex.co
        wash = sin(45*x + 27*z)*sin(36*y - 16*z)
        color = Vector(vertex[colors][:3])
        if style == "carved-wood":
            color *= 1.09 + .14*wash
            color.y *= .93
            color.z *= .82
        elif style == "clay":
            color = color.lerp(Vector((.77, .41, .27)), .065 + .029*wash)
        elif style == "felt":
            color *= 1.14 + .17*wash
            color += Vector((.021, .019, .018))
        else:
            # Warm undercoat showing through along worn enamel edges.
            rim = max((e.calc_face_angle(0.) for e in vertex.link_edges), default=0.)
            color = (color*1.08).lerp(Vector((.84, .54, .27)), max(0, rim-.32)*(.11 + .09*wash))
        vertex[colors] = (*color, 1.)


def triples(values):
    return zip(values[::3], values[1::3], values[2::3])


def hem(bm, name):
    """Find the first inset ring of a tailored Sculta loft before rounding."""
    if not name.startswith(("courierCoat", "coat", "cuff", "lid", "shoe", "shin")):
        return []
    levels = sorted({round(v.co.z, 5) for v in bm.verts})
    if len(levels) < 3:
        return []
    return [tuple(v.index for v in e.verts) for e in bm.edges
            if all(round(v.co.z, 5) == levels[1] for v in e.verts)]


def stitch(bm, colors, edges):
    # Follow the rounded edge with raised, tapered lengths of cream thread.
    vertices = list(bm.verts)
    for left, right in edges:
        a, b = vertices[left], vertices[right]
        count = max(1, round((a.co - b.co).length / .012))
        lift = (a.normal + b.normal).normalized()
        across = lift.cross(b.co - a.co).normalized() * .00145
        for i in range(count):
            start = a.co.lerp(b.co, (i+.16)/count)
            end = a.co.lerp(b.co, (i+.84)/count)
            mid = (start + end)*.5 + lift*.0013
            points = [start, mid-across, end, mid+across, mid+lift*.001]
            thread = [bm.verts.new(p) for p in points]
            for v in thread:
                v[colors] = (.94, .72, .43, 1.)
            for j in range(4):
                bm.faces.new((thread[j], thread[(j+1)%4], thread[4]))


def sculpt(name, guide, style, mat):
    mesh = bpy.data.meshes.new(name)
    points = [(x, -z, y) for x, y, z in triples(guide["positions"])]
    mesh.from_pydata(points, [], list(triples(guide["indices"])))
    bm = bmesh.new()
    bm.from_mesh(mesh)
    colors = bm.verts.layers.float_color.new("Paint")
    for vertex, color in zip(bm.verts, triples(guide["colors"]), strict=True):
        vertex[colors] = (*color, 1.)
    bmesh.ops.remove_doubles(bm, verts=list(bm.verts), dist=.000001)
    bm.verts.index_update()
    depth = min(max(axis)-min(axis) for axis in zip(*points))
    edges = hem(bm, name) if style == "felt" else []
    shape(bm, style, name, depth)
    finish(bm, colors, style, name)
    stitch(bm, colors, edges)
    bm.to_mesh(mesh)
    bm.free()
    mesh.materials.append(mat)
    return mesh


def build(source, output, style):
    assembly = json.loads(Path(source).read_text())
    bpy.ops.wm.read_factory_settings(use_empty=True)
    tile = pigment(style)
    objects = []
    materials = {}
    for node in assembly["nodes"]:
        mesh = None
        if guide := node.get("mesh"):
            key = (guide["material"], guide["roughness"])
            if key not in materials:
                materials[key] = material(guide, style, tile)
            mesh = sculpt(node["name"], guide, style, materials[key])
        obj = bpy.data.objects.new(node["name"], mesh)
        bpy.context.scene.collection.objects.link(obj)
        if node["parent"] >= 0:
            obj.parent = objects[node["parent"]]
        obj.rotation_mode = "QUATERNION"
        columns = [node["matrix"][i:i+4] for i in range(0, 16, 4)]
        obj.matrix_basis = Z_UP @ Matrix(columns).transposed() @ Z_UP.transposed()
        objects.append(obj)
    bpy.ops.export_scene.gltf(
        filepath=output, export_format="GLB", export_yup=True,
        export_vertex_color="NAME", export_vertex_color_name="Paint",
        export_animations=False,
    )


if __name__ == "__main__":
    build(*sys.argv[sys.argv.index("--") + 1:])
