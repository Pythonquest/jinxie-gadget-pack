"""
Build Jinxie (The Gadget Pack, Chapter 1 look) in Blender, rig him, animate him,
export app/models/jinxie.glb and render preview images.

Run (Windows):
  "C:\\Program Files\\Blender Foundation\\Blender 5.2\\blender.exe" -b -P build_jinxie.py
Options after "--":
  --no-render   skip preview renders
  --save        also save JinxieBot/blender/jinxie.blend for hand editing

Proportions follow the comics (about 6.5 heads tall), not chibi.
Blender axes: Z up, character faces -Y. Character's right side is -X.
"""
import bpy, bmesh, math, os, sys
from mathutils import Vector, Matrix, Quaternion, Euler

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
OUT_GLB = os.path.join(ROOT, "app", "models", "jinxie.glb")
OUT_RENDERS = os.path.join(ROOT, "renders")
ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []

# ---------------------------------------------------------------- scene reset
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.fps = 30

# ---------------------------------------------------------------- materials
def make_mat(name, color, rough=0.55, metal=0.0, emit=None, emit_strength=0.0, alpha=1.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes.get("Principled BSDF")
    b.inputs["Base Color"].default_value = (*color, 1.0)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    if emit is not None:
        b.inputs["Emission Color"].default_value = (*emit, 1.0)
        b.inputs["Emission Strength"].default_value = emit_strength
    if alpha < 1.0:
        b.inputs["Alpha"].default_value = alpha
    return m

def srgb(h):
    """hex -> linear rgb tuple"""
    c = [((h >> s) & 255) / 255 for s in (16, 8, 0)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)

M = {
    "fur": make_mat("Fur", srgb(0x3a3a44), 0.7),
    "furDark": make_mat("FurDark", srgb(0x24242b), 0.7),
    "earInner": make_mat("EarInner", srgb(0x55555f), 0.7),
    "mask": make_mat("Mask", srgb(0xf2f2f2), 0.5),
    "hair": make_mat("Hair", srgb(0xffa3d2), 0.6),
    "hairTip": make_mat("HairTip", srgb(0xff4fa8), 0.6),
    "jacket": make_mat("Jacket", srgb(0x131318), 0.45),
    "pants": make_mat("Pants", srgb(0x0e0e12), 0.6),
    "boot": make_mat("Boot", srgb(0x1b1b22), 0.4, 0.2),
    "metal": make_mat("Metal", srgb(0x9aa0ad), 0.3, 0.85),
    "black": make_mat("Black", srgb(0x050505), 0.3, 0.4),
    "pupil": make_mat("Pupil", srgb(0x120812), 0.2),
    "trim": make_mat("NeonPink", srgb(0xff2fd0), 0.3, 0, srgb(0xff2fd0), 4.0),
    "cyan": make_mat("NeonCyan", srgb(0x3cf0ff), 0.3, 0, srgb(0x3cf0ff), 4.0),
    "core": make_mat("CoreGlow", srgb(0xff2d55), 0.2, 0, srgb(0xff2d55), 6.0),
    "eye": make_mat("EyeGlow", srgb(0xff3fd2), 0.2, 0, srgb(0xff3fd2), 3.0),
    "white": make_mat("Sparkle", (1, 1, 1), 0.2, 0, (1, 1, 1), 5.0),
    "mouth": make_mat("Mouth", srgb(0x2a0614), 0.6),
    "tongue": make_mat("TongueStud", srgb(0x3cc8ff), 0.2, 0.5, srgb(0x3cc8ff), 1.0),
}

# ---------------------------------------------------------------- mesh helpers
PARTS = []  # (object, bone name)

def finish(obj, mat, bone, smooth=True, subsurf=0, name=None):
    if name:
        obj.name = name
        obj.data.name = name
    obj.data.materials.clear()
    obj.data.materials.append(mat)
    if smooth:
        for p in obj.data.polygons:
            p.use_smooth = True
    if subsurf:
        mod = obj.modifiers.new("Subsurf", "SUBSURF")
        mod.levels = subsurf
        mod.render_levels = subsurf
    PARTS.append((obj, bone))
    return obj

def sphere(loc, scale, mat, bone, seg=24, rings=16, subsurf=0, name=None, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=rings, radius=1, location=loc, rotation=rot)
    o = bpy.context.active_object
    o.scale = scale
    return finish(o, mat, bone, True, subsurf, name)

def cyl(loc, r, depth, mat, bone, rot=(0, 0, 0), verts=20, scale=(1, 1, 1), name=None, smooth=True):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=depth, location=loc, rotation=rot)
    o = bpy.context.active_object
    o.scale = scale
    return finish(o, mat, bone, smooth, 0, name)

def cone(loc, r1, r2, depth, mat, bone, rot=(0, 0, 0), verts=8, scale=(1, 1, 1), name=None):
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r1, radius2=r2, depth=depth, location=loc, rotation=rot)
    o = bpy.context.active_object
    o.scale = scale
    return finish(o, mat, bone, True, 0, name)

def box(loc, size, mat, bone, rot=(0, 0, 0), bevel=0.0, name=None):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot)
    o = bpy.context.active_object
    o.scale = size
    if bevel:
        mod = o.modifiers.new("Bevel", "BEVEL")
        mod.width = bevel
        mod.segments = 3
    return finish(o, mat, bone, False, 0, name)

def torus(loc, R, r, mat, bone, rot=(0, 0, 0), scale=(1, 1, 1), name=None):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, major_segments=28, minor_segments=8, location=loc, rotation=rot)
    o = bpy.context.active_object
    o.scale = scale
    return finish(o, mat, bone, True, 0, name)

def capsule(p1, p2, r, mat, bone, subsurf=1, name=None, squash=(1, 1)):
    """Rounded limb segment between two points."""
    p1, p2 = Vector(p1), Vector(p2)
    d = p2 - p1
    mid = (p1 + p2) / 2
    bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=12, radius=1, location=mid)
    o = bpy.context.active_object
    o.scale = (r * squash[0], r * squash[1], d.length / 2 + r * 0.6)
    o.rotation_mode = "QUATERNION"
    o.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(d.normalized())
    return finish(o, mat, bone, True, subsurf, name)

# ---------------------------------------------------------------- skeleton
# Key heights (meters). Total ~1.95; head ~0.30 tall -> about 6.5 heads.
H = dict(foot=0.0, ankle=0.08, knee=0.50, hip=0.90, waist=1.02, chest=1.30, shoulder=1.44, neck=1.54, head=1.74, top=1.92)
SH_X = 0.215   # shoulder half width
HIP_X = 0.095

arm_data = bpy.data.armatures.new("JinxieRig")
rig = bpy.data.objects.new("JinxieRig", arm_data)
scene.collection.objects.link(rig)
bpy.context.view_layer.objects.active = rig
bpy.ops.object.mode_set(mode="EDIT")
eb = arm_data.edit_bones

def bone(name, head, tail, parent=None, roll=0.0):
    b = eb.new(name)
    b.head, b.tail, b.roll = Vector(head), Vector(tail), roll
    if parent:
        b.parent = eb[parent]
        b.use_connect = False
    return b

bone("Root", (0, 0, 0), (0, 0, 0.25))
bone("Hips", (0, 0, H["hip"]), (0, 0, H["waist"]), "Root")
bone("Spine", (0, 0, H["waist"]), (0, 0, H["chest"]), "Hips")
bone("Chest", (0, 0, H["chest"]), (0, 0, H["neck"]), "Spine")
bone("Neck", (0, 0, H["neck"]), (0, 0, H["head"] - 0.12), "Chest")
bone("Head", (0, 0, H["head"] - 0.12), (0, 0, H["top"]), "Neck")
for s, side in ((-1, "R"), (1, "L")):
    x = s * SH_X
    bone(f"Shoulder.{side}", (s * 0.06, 0, H["shoulder"]), (x, 0, H["shoulder"]), "Chest")
    bone(f"UpperArm.{side}", (x, 0, H["shoulder"]), (x + s * 0.03, 0, H["shoulder"] - 0.30), f"Shoulder.{side}")
    bone(f"ForeArm.{side}", (x + s * 0.03, 0, H["shoulder"] - 0.30), (x + s * 0.045, -0.01, H["shoulder"] - 0.56), f"UpperArm.{side}")
    bone(f"Hand.{side}", (x + s * 0.045, -0.01, H["shoulder"] - 0.56), (x + s * 0.05, -0.015, H["shoulder"] - 0.66), f"ForeArm.{side}")
    bone(f"Thigh.{side}", (s * HIP_X, 0, H["hip"]), (s * HIP_X, 0, H["knee"]), "Hips")
    bone(f"Shin.{side}", (s * HIP_X, 0, H["knee"]), (s * HIP_X, 0, H["ankle"]), f"Thigh.{side}")
    bone(f"Foot.{side}", (s * HIP_X, 0, H["ankle"]), (s * HIP_X, -0.14, 0.02), f"Shin.{side}")
    bone(f"Ear.{side}", (s * 0.075, 0.0, H["head"] + 0.12), (s * 0.13, 0.03, H["head"] + 0.50), "Head")
bpy.ops.object.mode_set(mode="OBJECT")

# ---------------------------------------------------------------- body parts
hx = H["head"]
# Head: dark skull, white face mask, nose, mouth
sphere((0, 0, hx), (0.165, 0.155, 0.17), M["fur"], "Head", subsurf=1, name="HeadSkull")
sphere((0, -0.085, hx - 0.05), (0.125, 0.085, 0.10), M["mask"], "Head", subsurf=1, name="FaceMask")
sphere((-0.075, -0.1, hx + 0.02), (0.06, 0.05, 0.075), M["mask"], "Head", name="CheekMask.R")
sphere((0.075, -0.1, hx + 0.02), (0.06, 0.05, 0.075), M["mask"], "Head", name="CheekMask.L")
sphere((0, -0.172, hx - 0.025), (0.022, 0.015, 0.015), M["black"], "Head", name="Nose")
box((0, -0.163, hx - 0.085), (0.075, 0.012, 0.016), M["mouth"], "Head", bevel=0.004, name="Mouth")
sphere((0.012, -0.168, hx - 0.09), (0.008, 0.008, 0.008), M["tongue"], "Head", name="TongueStud")
for s, side in ((-1, "R"), (1, "L")):
    ex = s * 0.062
    sphere((ex, -0.128, hx + 0.02), (0.045, 0.02, 0.052), M["pupil"], "Head", name=f"EyeSocket.{side}")
    sphere((ex, -0.142, hx + 0.02), (0.032, 0.012, 0.04), M["eye"], "Head", name=f"Eye.{side}")
    sphere((ex - s * 0.008, -0.152, hx + 0.035), (0.009, 0.005, 0.009), M["white"], "Head", name=f"EyeShine.{side}")
    # brows of the mask (dark band over the eyes, like the comics)
    box((ex, -0.13, hx + 0.075), (0.06, 0.02, 0.012), M["furDark"], "Head", rot=(0, s * 0.25, 0), bevel=0.004, name=f"Brow.{side}")

# Goggles pushed up on the forehead
box((0, -0.06, hx + 0.13), (0.30, 0.09, 0.075), M["black"], "Head", rot=(math.radians(-25), 0, 0), bevel=0.015, name="Goggles")
for s in (-1, 1):
    cyl((s * 0.07, -0.105, hx + 0.12), 0.03, 0.02, M["trim"], "Head", rot=(math.radians(65), 0, 0), name="GoggleLens")
torus((0, 0.0, hx + 0.08), 0.165, 0.008, M["black"], "Head", rot=(math.radians(-20), 0, 0), name="GoggleStrap")

# Ears: tall, pointed, flattened; parented to the ear bones so they can wiggle
for s, side in ((-1, "R"), (1, "L")):
    base = Vector((s * 0.075, 0.0, hx + 0.12))
    tip = Vector((s * 0.13, 0.03, hx + 0.50))
    d = tip - base
    mid = base + d * 0.5
    rot = Vector((0, 0, 1)).rotation_difference(d.normalized()).to_euler()
    o = cone(mid, 0.075, 0.004, d.length, M["furDark"], f"Ear.{side}", rot=rot, verts=10, name=f"Ear.{side}")
    o.scale = (1, 0.42, 1)
    o2 = cone(mid + Vector((0, -0.018, 0.0)), 0.045, 0.003, d.length * 0.8, M["earInner"], f"Ear.{side}", rot=rot, verts=10, name=f"EarInner.{side}")
    o2.scale = (1, 0.25, 1)

# Spiky pink hair with a long side fringe
hair_spikes = [
    # (x, y, z, rx, ry, rz, length, radius, tip?)
    (0.00, 0.02, 0.15, -10, 0, 0, 0.17, 0.06, 0), (-0.08, -0.02, 0.13, -30, 0, 30, 0.17, 0.055, 1),
    (0.08, -0.02, 0.13, -30, 0, -30, 0.17, 0.055, 0), (-0.12, -0.08, 0.06, -70, 0, 50, 0.16, 0.05, 0),
    (0.13, -0.08, 0.05, -75, 0, -55, 0.16, 0.05, 1), (-0.05, -0.12, 0.09, -120, 0, 20, 0.20, 0.05, 0),
    (0.04, -0.13, 0.08, -125, 0, -15, 0.19, 0.05, 1), (0.10, -0.12, 0.05, -135, 0, -35, 0.24, 0.045, 0),  # long fringe
    (0.00, 0.10, 0.12, 35, 0, 0, 0.17, 0.06, 0), (-0.10, 0.08, 0.10, 30, 0, 40, 0.16, 0.05, 1),
    (0.10, 0.08, 0.10, 30, 0, -40, 0.16, 0.05, 0), (-0.15, 0.02, 0.0, -10, 0, 80, 0.15, 0.05, 0),
    (0.15, 0.02, 0.0, -10, 0, -80, 0.15, 0.05, 1), (0.0, 0.14, 0.02, 80, 0, 0, 0.15, 0.05, 1),
]
sphere((0, 0.01, hx + 0.04), (0.175, 0.17, 0.15), M["hair"], "Head", subsurf=1, name="HairCap")
for i, (x, y, z, rx, ry, rz, ln, r, tipc) in enumerate(hair_spikes):
    rot = Euler((math.radians(rx), math.radians(ry), math.radians(rz)))
    off = Vector((0, 0, ln / 2))
    off.rotate(rot)
    cone(Vector((x, y, hx + z)) + off, r, 0.003, ln, M["hairTip"] if tipc else M["hair"], "Head", rot=rot, verts=6, name=f"Hair.{i:02d}")

# Neck + collar
cyl((0, 0, H["neck"] + 0.03), 0.052, 0.12, M["fur"], "Neck", name="NeckMesh")
torus((0, 0, H["neck"]), 0.06, 0.013, M["black"], "Neck", name="Collar")
for k in range(6):
    a = math.radians(-60 + k * 24)
    sphere((math.sin(a) * 0.072, -math.cos(a) * 0.072, H["neck"]), (0.008, 0.008, 0.008), M["metal"], "Neck", name="CollarStud")

# Torso (fur) and chest panel
sphere((0, 0, (H["waist"] + H["shoulder"]) / 2), (0.165, 0.11, 0.25), M["fur"], "Spine", subsurf=1, name="Torso")
sphere((0, 0, H["hip"] + 0.02), (0.15, 0.1, 0.11), M["pants"], "Hips", subsurf=1, name="Pelvis")
box((0, -0.095, H["chest"] - 0.06), (0.15, 0.03, 0.38), M["mask"], "Chest", bevel=0.02, name="ChestPlate")
for i in range(3):
    box((0, -0.112, H["chest"] - 0.12 - i * 0.075), (0.14, 0.02, 0.04), M["cyan"], "Chest", bevel=0.008, name=f"CyanBar.{i}")
sphere((0, -0.118, H["chest"] + 0.04), (0.048, 0.03, 0.048), M["core"], "Chest", name="Core")
torus((0, -0.112, H["chest"] + 0.04), 0.055, 0.008, M["metal"], "Chest", rot=(math.radians(90), 0, 0), name="CoreRing")
# Open jacket: two lapel panels with neon pink piping, shoulders, back
for s, side in ((-1, "R"), (1, "L")):
    box((s * 0.125, -0.07, H["chest"] - 0.03), (0.1, 0.05, 0.5), M["jacket"], "Chest", rot=(0, s * 0.06, 0), bevel=0.012, name=f"Lapel.{side}")
    box((s * 0.077, -0.1, H["chest"] - 0.03), (0.012, 0.012, 0.48), M["trim"], "Chest", rot=(0, s * 0.06, 0), name=f"Piping.{side}")
    sphere((s * 0.19, 0, H["shoulder"] - 0.01), (0.085, 0.09, 0.07), M["jacket"], "Chest", subsurf=1, name=f"ShoulderPad.{side}")
    for k in range(4):
        sphere((s * (0.16 + k * 0.022), -0.04, H["shoulder"] + 0.04 - k * 0.006), (0.007, 0.007, 0.007), M["metal"], "Chest", name="Stud")
box((0, 0.07, H["chest"] - 0.03), (0.32, 0.06, 0.5), M["jacket"], "Chest", bevel=0.02, name="JacketBack")
box((0, -0.02, H["waist"] - 0.03), (0.3, 0.2, 0.05), M["black"], "Hips", bevel=0.01, name="Belt")
box((0, -0.12, H["waist"] - 0.03), (0.04, 0.01, 0.035), M["metal"], "Hips", name="Buckle")

# Arms. The right forearm and hand are robotic, as in the comics.
for s, side in ((-1, "R"), (1, "L")):
    x = s * SH_X
    sh = Vector((x, 0, H["shoulder"]))
    el = Vector((x + s * 0.03, 0, H["shoulder"] - 0.30))
    wr = Vector((x + s * 0.045, -0.01, H["shoulder"] - 0.56))
    capsule(sh, el, 0.055, M["jacket"], f"UpperArm.{side}", name=f"UpperArmMesh.{side}")
    torus(el + Vector((0, 0, 0.08)), 0.058, 0.009, M["cyan"], f"UpperArm.{side}", name=f"ArmBand.{side}")
    robot = side == "R"
    capsule(el, wr, 0.045, M["metal"] if robot else M["jacket"], f"ForeArm.{side}", name=f"ForeArmMesh.{side}")
    cyl(wr + Vector((0, 0, 0.06)), 0.052, 0.05, M["black"], f"ForeArm.{side}", name=f"Wristband.{side}")
    for k in range(8):
        a = k * math.pi / 4
        sphere(wr + Vector((math.cos(a) * 0.053, math.sin(a) * 0.053, 0.06)), (0.007, 0.007, 0.007), M["metal"], f"ForeArm.{side}", name="BandStud")
    # hand: palm + 4 fingers + thumb
    hand_mat = M["metal"] if robot else M["fur"]
    sphere(wr + Vector((0, 0, -0.045)), (0.042, 0.022, 0.05), hand_mat, f"Hand.{side}", name=f"Palm.{side}")
    for f in range(4):
        fx = (f - 1.5) * 0.019
        capsule(wr + Vector((fx, -0.003, -0.09)), wr + Vector((fx * 1.1, -0.01, -0.14)), 0.009, hand_mat, f"Hand.{side}", subsurf=0, name=f"Finger.{side}")
    capsule(wr + Vector((-s * -0.035, -0.02, -0.04)), wr + Vector((-s * -0.055, -0.04, -0.08)), 0.01, hand_mat, f"Hand.{side}", subsurf=0, name=f"Thumb.{side}")

# Legs: black pants with pink stripes and the X strap, boots
for s, side in ((-1, "R"), (1, "L")):
    x = s * HIP_X
    capsule((x, 0, H["hip"]), (x, 0, H["knee"]), 0.075, M["pants"], f"Thigh.{side}", name=f"ThighMesh.{side}")
    capsule((x, 0, H["knee"]), (x, 0, H["ankle"] + 0.03), 0.062, M["pants"], f"Shin.{side}", name=f"ShinMesh.{side}")
    box((x + s * 0.068, 0, (H["hip"] + H["knee"]) / 2), (0.012, 0.03, 0.38), M["trim"], f"Thigh.{side}", name=f"Stripe.{side}")
    for k, a in enumerate((35, -35)):
        box((x, -0.072, H["knee"] + 0.02), (0.012, 0.01, 0.16), M["trim"], f"Thigh.{side}", rot=(0, math.radians(a), 0), name=f"XStrap.{side}.{k}")
    torus((x, 0, H["ankle"] + 0.15), 0.064, 0.008, M["trim"], f"Shin.{side}", name=f"AnkleBand.{side}")
    box((x, -0.04, 0.045), (0.11, 0.24, 0.09), M["boot"], f"Foot.{side}", bevel=0.03, name=f"Boot.{side}")
    box((x, -0.04, 0.008), (0.115, 0.25, 0.016), M["black"], f"Foot.{side}", name=f"Sole.{side}")

# ---------------------------------------------------------------- parent parts to bones
bpy.context.view_layer.update()
for obj, bname in PARTS:
    mw = obj.matrix_world.copy()
    obj.parent = rig
    obj.parent_type = "BONE"
    obj.parent_bone = bname
    bpy.context.view_layer.update()
    obj.matrix_world = mw

# ---------------------------------------------------------------- animation helpers
pb = rig.pose.bones
for p in pb:
    p.rotation_mode = "QUATERNION"

def rest_rot(name):
    return rig.data.bones[name].matrix_local.to_3x3().to_quaternion()

def world_rot(name, axis, deg):
    """Local quaternion that rotates the bone by `deg` around a world (armature) axis."""
    r = rest_rot(name)
    qw = Quaternion(Vector(axis), math.radians(deg))
    return r.inverted() @ qw @ r

def combine(name, *rots):
    q = Quaternion()
    for axis, deg in rots:
        q = world_rot(name, axis, deg) @ q
    return q

def world_loc(name, vec):
    return rest_rot(name).inverted() @ Vector(vec)

X, Y, Z = (1, 0, 0), (0, 1, 0), (0, 0, 1)
ARM_DOWN = {"UpperArm.R": [(Y, 8)], "UpperArm.L": [(Y, -8)]}  # relaxed, slightly out

def reset_pose():
    for p in pb:
        p.rotation_quaternion = Quaternion()
        p.location = Vector()

def key(frame, pose):
    """pose: {bone: [(axis, deg), ...] or ('loc', (x,y,z))}"""
    reset_pose()
    base = dict(ARM_DOWN)
    base.update(pose)
    for name, spec in base.items():
        if isinstance(spec, tuple) and spec[0] == "loc":
            pb[name].location = world_loc(name, spec[1])
        else:
            pb[name].rotation_quaternion = combine(name, *spec)
    for p in pb:
        p.keyframe_insert("rotation_quaternion", frame=frame)
        p.keyframe_insert("location", frame=frame)

def new_action(name, frames):
    """frames: list of (frame, pose). Returns the action."""
    rig.animation_data_create()
    act = bpy.data.actions.new(name)
    act.use_fake_user = True
    rig.animation_data.action = act
    for f, pose in frames:
        key(f, pose)
    return act

# ---------------------------------------------------------------- animations (30 fps)
def breathe(t):
    return math.sin(t * 2 * math.pi)

idle = []
for f in range(0, 61, 10):
    b = breathe(f / 60)
    idle.append((f, {
        "Chest": [(X, 1.5 * b)],
        "Head": [(Z, 4 * math.sin(f / 60 * 2 * math.pi)), (X, -1.5 * b)],
        "Ear.L": [(Y, -3 * b)], "Ear.R": [(Y, 3 * b)],
        "UpperArm.R": [(Y, 8 + 2 * b)], "UpperArm.L": [(Y, -8 - 2 * b)],
        "Thigh.R": [(X, 4)], "Shin.R": [(X, -8)],  # relaxed floating legs
        "Thigh.L": [(X, -2)], "Shin.L": [(X, -5)],
    }))
new_action("idle", idle)

wave = [(0, {})]
for i, f in enumerate(range(6, 61, 6)):
    swing = 25 if i % 2 == 0 else -15
    wave.append((f, {
        "UpperArm.R": [(Y, 150), (X, -10)],
        "ForeArm.R": [(Y, swing)],
        "Head": [(Y, 8), (Z, -8)],
        "Ear.L": [(X, -10)], "Ear.R": [(X, -10)],
        "Chest": [(Y, 4)],
    }))
wave.append((72, {}))
new_action("wave", wave)

celebrate = [(0, {})]
for i, f in enumerate(range(5, 61, 5)):
    up = i % 2 == 0
    celebrate.append((f, {
        "Root": ("loc", (0, 0, 0.12 if up else 0.0)),
        "Hips": [(Z, (i * 30) % 360 if i < 8 else 0)],
        "UpperArm.R": [(Y, 160)], "UpperArm.L": [(Y, -160)],
        "ForeArm.R": [(Y, 15 if up else -10)], "ForeArm.L": [(Y, -15 if up else 10)],
        "Thigh.R": [(X, 30 if up else 5)], "Shin.R": [(X, -50 if up else -10)],
        "Thigh.L": [(X, 30 if up else 5)], "Shin.L": [(X, -50 if up else -10)],
        "Ear.L": [(Y, -15 if up else 10)], "Ear.R": [(Y, 15 if up else -10)],
        "Head": [(X, -10 if up else 0)],
    }))
celebrate.append((72, {}))
new_action("celebrate", celebrate)

alarmed = [(0, {})]
for i, f in enumerate(range(3, 46, 3)):
    jit = 3 if i % 2 == 0 else -3
    alarmed.append((f, {
        "Root": ("loc", (jit * 0.003, 0, 0.03)),
        "UpperArm.R": [(Y, 55), (X, -35)], "UpperArm.L": [(Y, -55), (X, -35)],
        "ForeArm.R": [(X, -70)], "ForeArm.L": [(X, -70)],
        "Head": [(X, 8), (Z, jit)],
        "Ear.L": [(X, 35), (Y, -20)], "Ear.R": [(X, 35), (Y, 20)],  # ears fold back
        "Chest": [(X, -6)],
    }))
alarmed.append((60, {}))
new_action("alarmed", alarmed)

sleepy = []
for f in range(0, 121, 20):
    b = breathe(f / 120)
    sleepy.append((f, {
        "Head": [(X, 22 + 3 * b), (Y, 14)],
        "Neck": [(X, 8)],
        "Chest": [(X, 6 + 2 * b)],
        "Ear.L": [(X, 45), (Y, -25)], "Ear.R": [(X, 40), (Y, 25)],
        "UpperArm.R": [(Y, 4)], "UpperArm.L": [(Y, -4)],
        "Thigh.R": [(X, 15)], "Shin.R": [(X, -25)], "Thigh.L": [(X, 12)], "Shin.L": [(X, -22)],
    }))
new_action("sleepy", sleepy)

talk = []
for f in range(0, 31, 5):
    talk.append((f, {"Head": [(X, (-4 if (f // 5) % 2 else 3))], "Chest": [(X, 1)]}))
new_action("talk", talk)

rig.animation_data.action = bpy.data.actions["idle"]
reset_pose()

# ---------------------------------------------------------------- export glTF
os.makedirs(os.path.dirname(OUT_GLB), exist_ok=True)
bpy.ops.object.select_all(action="SELECT")
export_kwargs = dict(
    filepath=OUT_GLB, export_format="GLB", use_selection=True, export_apply=True,
    export_animations=True, export_animation_mode="ACTIONS", export_force_sampling=True,
    export_yup=True, export_lights=False, export_cameras=False,
)
try:
    bpy.ops.export_scene.gltf(**export_kwargs)
except TypeError as e:
    print("glTF export option not supported, retrying with defaults:", e)
    bpy.ops.export_scene.gltf(filepath=OUT_GLB, export_format="GLB", use_selection=True, export_apply=True)
print("Exported", OUT_GLB)

if "--save" in ARGS:
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, "jinxie.blend"))

# ---------------------------------------------------------------- preview renders
if "--no-render" not in ARGS:
    os.makedirs(OUT_RENDERS, exist_ok=True)
    for eng in ("BLENDER_EEVEE", "BLENDER_EEVEE_NEXT"):
        try:
            scene.render.engine = eng
            break
        except TypeError:
            continue
    scene.render.film_transparent = True
    scene.render.resolution_x = 800
    scene.render.resolution_y = 1000
    try:
        scene.eevee.use_bloom = True  # older EEVEE only; newer versions bloom via compositor
    except AttributeError:
        pass
    world = bpy.data.worlds.new("World")
    scene.world = world
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs["Color"].default_value = (0.05, 0.04, 0.08, 1)
    world.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.6

    def light(name, kind, loc, energy, color=(1, 1, 1)):
        ld = bpy.data.lights.new(name, kind)
        ld.energy = energy
        ld.color = color
        lo = bpy.data.objects.new(name, ld)
        lo.location = loc
        lo.rotation_euler = (Vector((0, 0, 1.0)) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
        scene.collection.objects.link(lo)
    light("Key", "AREA", (1.5, -3, 3), 400)
    light("Rim", "AREA", (-2, 2.5, 2.5), 300, (1, 0.4, 0.85))
    light("Fill", "AREA", (-2.5, -2, 1), 120, (0.4, 0.9, 1))

    cam_data = bpy.data.cameras.new("Cam")
    cam_data.lens = 70
    cam = bpy.data.objects.new("Cam", cam_data)
    scene.collection.objects.link(cam)
    scene.camera = cam
    target = Vector((0, 0, 1.0))

    def shoot(fname, angle_deg, frame=0, action="idle", height=1.15, dist=6.0):
        rig.animation_data.action = bpy.data.actions[action]
        scene.frame_set(frame)
        a = math.radians(angle_deg)
        cam.location = (math.sin(a) * dist, -math.cos(a) * dist, height)
        cam.rotation_euler = (target - cam.location).to_track_quat("-Z", "Y").to_euler()
        scene.render.filepath = os.path.join(OUT_RENDERS, fname)
        bpy.ops.render.render(write_still=True)
        print("Rendered", scene.render.filepath)

    shoot("front.png", 0)
    shoot("three_quarter.png", 35)
    shoot("side.png", 90)
    shoot("back.png", 180)
    shoot("wave.png", 20, frame=18, action="wave")
    shoot("celebrate.png", 15, frame=5, action="celebrate")
    # close-up of the face
    cam_data.lens = 140
    target = Vector((0, 0, 1.78))
    shoot("face.png", 15, height=1.85, dist=5.0)

print("Jinxie build done.")
