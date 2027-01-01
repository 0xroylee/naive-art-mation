"""Original humanoid geometry and rig. Export a self-contained glTF 2.0 binary."""
import json
import math
import struct
from pathlib import Path

PI = math.pi
blob = bytearray()
gltf = {
    "asset": {"version": "2.0", "generator": "Web Game Lab Postal Inspector authoring fixture"},
    "scene": 0, "scenes": [{"nodes": [0]}], "nodes": [{"name": "Inspector", "children": []}],
    "meshes": [], "materials": [], "skins": [], "accessors": [], "bufferViews": [], "buffers": [],
}
joints = []
binds = {}


def output_accessor(rows, code, kind, extrema=False):
    blob.extend(bytes(-len(blob) % 4))
    offset = len(blob)
    flat = [value for row in rows for value in row]
    blob.extend(struct.pack(f"<{len(flat)}{code}", *flat))
    view = len(gltf["bufferViews"])
    accessor = {"bufferView": view, "componentType": {"f": 5126, "H": 5123}[code],
                "count": len(rows), "type": kind}
    if extrema:
        accessor.update(min=list(map(min, zip(*rows))), max=list(map(max, zip(*rows))))
    gltf["bufferViews"].append({"buffer": 0, "byteOffset": offset, "byteLength": len(blob) - offset})
    gltf["accessors"].append(accessor)
    return len(gltf["accessors"]) - 1


def linear(matrix, point):
    return tuple(sum(a * b for a, b in zip(row, point)) for row in matrix)


def add(a, b):
    return tuple(x + y for x, y in zip(a, b))


def bone(name, parent, translation, axis="y", angle=0):
    node = len(gltf["nodes"])
    values = [0., 0., 0., math.cos(angle / 2)]
    values["xyz".index(axis)] = math.sin(angle / 2)
    gltf["nodes"].append({"name": name, "translation": translation, "rotation": values, "children": []})
    gltf["nodes"][parent]["children"].append(node)
    x, y, z, w = values
    rotation = (
        (1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)),
        (2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)),
        (2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)),
    )
    if parent in binds:
        parent_matrix, parent_position = binds[parent]
        rotation = tuple(zip(*(linear(parent_matrix, col) for col in zip(*rotation))))
        translation = add(parent_position, linear(parent_matrix, translation))
    binds[node] = (rotation, translation)
    joints.append(node)
    return node


hips = bone("pelvis", 0, (0, .93, 0))
spine = bone("thorax", hips, (0, .31, 0), "y", -.065)
neck = bone("collar", spine, (0, .27, 0.005))
head = bone("cranium", neck, (0, .125, 0), "y", .065)
eye_left = bone("oculus.L", head, (.073, .105, .169))
eye_right = bone("oculus.R", head, (-.073, .105, .169))
shoulder = bone("humerus.L", spine, (.228, .184, 0))
elbow = bone("ulna.L", shoulder, (.085, -.17, .044), "z", -.13)
hand = bone("carpus.L", elbow, (.066, -.147, .063), "z", .13)
other_shoulder = bone("humerus.R", spine, (-.226, .18, .002))
other_elbow = bone("ulna.R", other_shoulder, (-.077, -.17, .052))
other_hand = bone("carpus.R", other_elbow, (-.053, -.147, .07))
for label, sign in (("L", 1), ("R", -1)):
    thigh = bone(f"femur.{label}", hips, (.122 * sign, 0, 0))
    shin = bone(f"tibia.{label}", thigh, (0, -.40, 0))
    bone(f"pedal.{label}", shin, (0, -.46, 0))


def material(name, color, roughness=.77):
    gltf["materials"].append({"name": name, "pbrMetallicRoughness": {
        "baseColorFactor": [*color, 1], "metallicFactor": 0, "roughnessFactor": roughness}})
    return len(gltf["materials"]) - 1


skin = material("Peach ceramic", (.76, .395, .27))
shadow = material("Warm shadows", (.55, .228, .17))
hair = material("Aubergine felt", (.12, .065, .096))
jacket = material("Mulberry twill", (.265, .116, .24))
lapel = material("Folded mulberry twill", (.405, .197, .337))
trouser = material("Charcoal", (.135, .151, .178))
white = material("Ecru", (.88, .80, .66))
ink = material("Oxide black", (.043, .031, .045))
brass = material("Old brass", (.77, .49, .162))


def mesh(name, color, vertices, triangles, weights, targets):
    points = [vertex[0] for vertex in vertices]
    primitive = {
        "attributes": {
            "POSITION": output_accessor(points, "f", "VEC3", True),
            "NORMAL": output_accessor([vertex[1] for vertex in vertices], "f", "VEC3"),
            "JOINTS_0": output_accessor([row[0] for row in weights], "H", "VEC4"),
            "WEIGHTS_0": output_accessor([row[1] for row in weights], "f", "VEC4"),
        },
        "indices": output_accessor([(index,) for triangle in triangles for index in triangle], "H", "SCALAR"),
        "material": color,
    }
    record = {"primitives": [primitive]}
    if targets:
        primitive["targets"] = [{"POSITION": output_accessor(deltas, "f", "VEC3", True)}
                                for deltas in targets.values()]
        record.update(weights=[0.] * len(targets), extras={"targetNames": list(targets)})
    gltf["nodes"][0]["children"].append(len(gltf["nodes"]))
    gltf["nodes"].append({"name": name, "mesh": len(gltf["meshes"]), "skin": 0})
    gltf["meshes"].append(record)


def ellipsoid(name, joint, color, center, size, tilt=0, secondary=None, expression=None):
    width, height, depth = size
    cos, sin = math.cos(tilt), math.sin(tilt)
    twist = ((cos, -sin, 0), (sin, cos, 0), (0, 0, 1))
    rotation, offset = binds[joint]
    vertices, weights, triangles = [], [], []
    targets = {key: [] for key in expression or {}}
    rings, segments = 14, 24
    for ring in range(rings + 1):
        polar = PI * ring / rings
        for seg in range(segments + 1):
            azimuth = 2 * PI * seg / segments
            x, y, z = math.sin(polar) * math.cos(azimuth), math.cos(polar), math.sin(polar) * math.sin(azimuth)
            local = (width * x, height * y, depth * z)
            norm = (x / width, y / height, z / depth)
            normal = linear(rotation, linear(twist, norm))
            length = math.sqrt(sum(value * value for value in normal))
            position = add(offset, linear(rotation, add(center, linear(twist, local))))
            vertices.append((position, tuple(value / length for value in normal)))
            blend = secondary[1](local[1] + center[1]) if secondary else 0.
            index = (joints.index(joint), joints.index(secondary[0]) if secondary else 0, 0, 0)
            weights.append((index, (1 - blend, blend, 0., 0.)))
            for key, transform in (expression or {}).items():
                delta = transform(local)
                targets[key].append(linear(rotation, linear(twist, delta)))
            if ring < rings and seg < segments:
                a = ring * (segments + 1) + seg
                b = a + segments + 1
                if ring:
                    triangles.append((a, a + 1, b))
                if ring < rings - 1:
                    triangles.append((a + 1, b + 1, b))
    mesh(name, color, vertices, triangles, weights, targets)


ellipsoid("Uniform", spine, jacket, (0, .045, 0), (.291, .268, .139), secondary=(
    hips, lambda y: max(0, min(.85, (.08 - y) * 3))))
ellipsoid("Neck", neck, skin, (0, .045, .014), (.085, .11, .085), secondary=(
    head, lambda y: max(0, min(.65, (y - .045) * 7))))
ellipsoid("CollarL", spine, lapel, (.063, .235, .118), (.054, .073, .032), -.48)
ellipsoid("CollarR", spine, lapel, (-.062, .235, .118), (.055, .075, .032), .47)
ellipsoid("CollarInsert", spine, white, (0, .218, .123), (.043, .053, .018))
ellipsoid("PostalBadge", spine, brass, (-.126, .133, .132), (.050, .037, .016), -.16)
ellipsoid("BadgeInset", spine, hair, (-.126, .134, .148), (.028, .004, .004), -.16)
ellipsoid("BadgeInsetLower", spine, hair, (-.127, .124, .149), (.024, .003, .004), -.16)
for i in range(3):
    ellipsoid(f"Button{i}", spine, brass, (0, .128 - .059 * i, .14), (.01, .01, .004))
ellipsoid("Waist", hips, trouser, (0, .033, 0), (.222, .13, .129))
for label, sign in (("L", 1), ("R", -1)):
    upper = shoulder if sign == 1 else other_shoulder
    lower = elbow if sign == 1 else other_elbow
    wrist = hand if sign == 1 else other_hand
    ellipsoid(f"SleeveUpper{label}", upper, jacket, (.035 * sign, -.066, .018), (.090, .142, .091),
              .38 * sign, (lower, lambda y: max(0, min(.67, (-.11 - y) * 8))))
    ellipsoid(f"SleeveLower{label}", lower, jacket, (.025 * sign, -.061, .028), (.071, .12, .071), .32 * sign)
    ellipsoid(f"Cuff{label}", lower, lapel, (.058 * sign, -.122, .052), (.062, .049, .065), .3 * sign)
    ellipsoid(f"Palm{label}", wrist, skin, (.007 * sign, -.025, .012), (.048, .067, .046), -.22 * sign)
    ellipsoid(f"Fingers{label}", wrist, skin, (.029 * sign, -.058, .020), (.034, .035, .042), -.22 * sign)
    ellipsoid(f"Thumb{label}", wrist, shadow, (-.027 * sign, -.027, .039), (.024, .034, .018), -.39 * sign)
    femur, tibia, pedal = [next(i for i in joints if gltf["nodes"][i]["name"] == f"{part}.{label}")
                           for part in ("femur", "tibia", "pedal")]
    ellipsoid(f"Trousers{label}", femur, trouser, (0, -.188, 0), (.105, .295, .108), 0,
              (tibia, lambda y: max(0, min(.65, (-.20 - y) * 3))))
    ellipsoid(f"Leg{label}", tibia, trouser, (0, -.20, 0), (.082, .263, .084))
    ellipsoid(f"Shoe{label}", pedal, ink, (0, -.013, .043), (.094, .053, .167))

ellipsoid("Head", head, skin, (0, .102, 0), (.176, .232, .156))
ellipsoid("LowerFace", head, skin, (0, .006, .045), (.145, .133, .125))
ellipsoid("Nose", head, skin, (0, .073, .169), (.044, .054, .045), -.11)
ellipsoid("Chin", head, skin, (.008, -.071, .106), (.090, .043, .041))
for sign in (-1, 1):
    ellipsoid(f"Ear{sign}", head, skin, (.174 * sign, .066, -.001), (.038, .062, .037), -.13 * sign)
    ellipsoid(f"EarInset{sign}", head, shadow, (.184 * sign, .063, .029), (.020, .037, .009), -.18 * sign)
    ellipsoid(f"EyeSocket{sign}", head, shadow, (.073 * sign, .103, .149), (.060, .038, .026), .08 * sign)
    ellipsoid(f"Brow{sign}", head, hair, (.078 * sign, .152, .145), (.061, .014, .018), .14 * sign,
              expression={"Doubt": lambda p, s=sign: (0, (.019 if s < 0 else -.011) + p[0] * .17, 0)})
for label, eye in (("L", eye_left), ("R", eye_right)):
    blink = {"Blink": lambda p: (0, -.94 * p[1], 0)}
    ellipsoid(f"Eye{label}", eye, white, (0, 0, 0), (.048, .027, .019), expression=blink)
    ellipsoid(f"Pupil{label}", eye, ink, (0, -.001, .017), (.014, .019, .009), expression=blink)
    ellipsoid(f"Glint{label}", eye, white, (-.004, .006, .024), (.0041, .005, .003),
              expression={"Blink": lambda p: (0, -.94 * (p[1] + .006), 0)})
ellipsoid("Mouth", head, shadow, (-.006, -.022, .166), (.056, .008, .009), .035,
          expression={"Doubt": lambda p: (-.004, .04 * p[0] + .002, 0),
                      "Press": lambda p: (-.33 * p[0], -.58 * p[1], .002)})
ellipsoid("HairCap", head, hair, (0, .205, -.035), (.180, .144, .149), -.06)
ellipsoid("SidePart", head, hair, (-.052, .249, .080), (.132, .056, .077), .47)
ellipsoid("SidePartFold", head, hair, (.075, .258, .038), (.112, .048, .095), -.44)
for sign in (-1, 1):
    ellipsoid(f"Temple{sign}", head, hair, (.151 * sign, .143, -.043), (.039, .074, .074), .12 * sign)

inverses = []
for joint in joints:
    rotation, position = binds[joint]
    translation = linear(tuple(zip(*rotation)), tuple(-value for value in position))
    inverses.append(tuple(value for row in rotation for value in (*row, 0.)) + (*translation, 1.))
gltf["skins"].append({"name": "Inspector skin", "skeleton": hips, "joints": joints,
                      "inverseBindMatrices": output_accessor(inverses, "f", "MAT4")})
gltf["buffers"].append({"byteLength": len(blob)})
for node in gltf["nodes"]:
    if node.get("children") == []:
        del node["children"]

document = json.dumps(gltf, separators=(",", ":")).encode()
document += b" " * (-len(document) % 4)
blob.extend(bytes(-len(blob) % 4))
total = 12 + 8 + len(document) + 8 + len(blob)
glb = struct.pack("<4sII", b"glTF", 2, total)
glb += struct.pack("<I4s", len(document), b"JSON") + document
glb += struct.pack("<I4s", len(blob), b"BIN\0") + blob
destination = Path(__file__).parent.parent / "public" / "models" / "inspector.glb"
destination.parent.mkdir(parents=True, exist_ok=True)
destination.write_bytes(glb)
