# The Simulation Error — look-development still: the protagonist on a city sidewalk.
# Blender (bpy) + Cycles. Environment assets: Poly Haven (CC0). Cars: modelled here.
# usage: python build_street.py -- out.png [preview]
import bpy, bmesh, glob, math, os, sys, json, random
from mathutils import Vector, Matrix, Euler

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = ARGS[0] if ARGS else 'street.png'
PREVIEW = 'preview' in ARGS
HERE = os.path.dirname(os.path.abspath(__file__))
A = os.path.join(HERE, 'assets')
random.seed(842)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
COL = sc.collection

# ----------------------------------------------------------------------------- helpers
LIB = {}
def load_kit(aid):
    """Import a Poly Haven glTF once into a hidden library collection; return {name: object}."""
    if aid in LIB: return LIB[aid]
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=glob.glob(f'{A}/models/{aid}/*.gltf')[0])
    new = [o for o in bpy.data.objects if o not in before]
    lib = bpy.data.collections.get('LIB') or bpy.data.collections.new('LIB')
    if lib.name not in sc.collection.children: sc.collection.children.link(lib); lib.hide_render = True; lib.hide_viewport = True
    d = {}
    for o in new:
        for c in o.users_collection: c.objects.unlink(o)
        lib.objects.link(o); d[o.name] = o
    LIB[aid] = d; return d

def bbox_min(o):
    return Vector([min((o.matrix_world @ Vector(v))[i] for v in o.bound_box) for i in range(3)])

def inst(aid, name, loc, rot_z=0.0, scale=1.0, origin=None, col=None):
    """Linked duplicate of a library object. origin = kit-space point that should land on loc."""
    src = load_kit(aid)[name]
    o = src.copy(); o.data = src.data  # linked mesh
    (col or COL).objects.link(o)
    o.parent = None
    base = src.matrix_world.copy()
    o.matrix_world = base
    if origin is None: origin = src.matrix_world.translation.copy()
    # place: translate so 'origin' goes to loc, then rotate about loc
    R = Matrix.Rotation(rot_z, 4, 'Z'); S = Matrix.Scale(scale, 4)
    o.matrix_world = Matrix.Translation(Vector(loc)) @ R @ S @ Matrix.Translation(-Vector(origin)) @ base
    return o

def tex_img(path, non_color=False):
    img = bpy.data.images.load(path, check_existing=True)
    if non_color: img.colorspace_settings.name = 'Non-Color'
    return img

def pbr_material(name, tex, scale=(1, 1), mapping='world_xy', tint=None, rough_mul=1.0, disp=0.0, hue=None, bump=1.0):
    """Material from a Poly Haven texture set, projected in world space (seamless across separate meshes)."""
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; N = nt.nodes; L = nt.links
    bsdf = N['Principled BSDF']
    geo = N.new('ShaderNodeNewGeometry'); sep = N.new('ShaderNodeSeparateXYZ'); comb = N.new('ShaderNodeCombineXYZ')
    L.new(geo.outputs['Position'], sep.inputs[0])
    mp = N.new('ShaderNodeMapping')
    if mapping == 'box':
        mp.inputs['Scale'].default_value = (1 / scale[0], 1 / scale[0], 1 / scale[0])
        L.new(geo.outputs['Position'], mp.inputs[0])
    else:
        a, b = {'world_xy': ('X', 'Y'), 'world_xz': ('X', 'Z'), 'world_yz': ('Y', 'Z')}[mapping]
        L.new(sep.outputs[a], comb.inputs[0]); L.new(sep.outputs[b], comb.inputs[1])
        mp.inputs['Scale'].default_value = (1 / scale[0], 1 / scale[1], 1)
        L.new(comb.outputs[0], mp.inputs[0])
    d = f'{A}/textures/{tex}/{tex}'
    def T(suffix, nc):
        n = N.new('ShaderNodeTexImage'); n.image = tex_img(f'{d}_{suffix}_2k.jpg', nc); n.interpolation = 'Cubic'
        if mapping == 'box': n.projection = 'BOX'; n.projection_blend = .25
        L.new(mp.outputs[0], n.inputs[0]); return n
    col = T('diff', False); rgh = T('rough', True); nor = T('nor_gl', True)
    c = col.outputs[0]
    if hue:
        hsv = N.new('ShaderNodeHueSaturation'); hsv.inputs['Hue'].default_value = hue[0]; hsv.inputs['Saturation'].default_value = hue[1]; hsv.inputs['Value'].default_value = hue[2]
        L.new(c, hsv.inputs['Color']); c = hsv.outputs[0]
    if tint:
        mx = N.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = 1
        mx.inputs[7].default_value = (*tint, 1); L.new(c, mx.inputs[6]); c = mx.outputs[2]
    L.new(c, bsdf.inputs['Base Color'])
    mr = N.new('ShaderNodeMath'); mr.operation = 'MULTIPLY'; mr.inputs[1].default_value = rough_mul
    L.new(rgh.outputs[0], mr.inputs[0]); L.new(mr.outputs[0], bsdf.inputs['Roughness'])
    nm = N.new('ShaderNodeNormalMap'); nm.inputs['Strength'].default_value = bump
    L.new(nor.outputs[0], nm.inputs['Color']); L.new(nm.outputs[0], bsdf.inputs['Normal'])
    if disp:
        dt = T('disp', True); dn = N.new('ShaderNodeDisplacement'); dn.inputs['Scale'].default_value = disp; dn.inputs['Midlevel'].default_value = .5
        L.new(dt.outputs[0], dn.inputs['Height']); L.new(dn.outputs[0], N['Material Output'].inputs['Displacement'])
        m.displacement_method = 'BOTH'
    return m

def simple_mat(name, color, rough=.5, metal=0.0, emit=None, emit_strength=0.0, coat=0.0, alpha=1.0, transmission=0.0, ior=1.45, spec=0.5):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    b.inputs['Coat Weight'].default_value = coat; b.inputs['Coat Roughness'].default_value = .03
    b.inputs['Transmission Weight'].default_value = transmission; b.inputs['IOR'].default_value = ior
    b.inputs['Specular IOR Level'].default_value = spec
    if emit: b.inputs['Emission Color'].default_value = (*emit, 1); b.inputs['Emission Strength'].default_value = emit_strength
    if alpha < 1: b.inputs['Alpha'].default_value = alpha
    return m

def box(name, mn, mx, mat, bevel=0.0, col=None):
    me = bpy.data.meshes.new(name); bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co = Vector([mn[i] + (v.co[i] + .5) * (mx[i] - mn[i]) for i in range(3)])
    bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); (col or COL).objects.link(o)
    me.materials.append(mat)
    if bevel:
        md = o.modifiers.new('bev', 'BEVEL'); md.width = bevel; md.segments = 3; md.limit_method = 'ANGLE'
        for p in me.polygons: p.use_smooth = True
        o.modifiers.new('wn', 'WEIGHTED_NORMAL')
    return o

def plane(name, pts, mat, col=None, uv_scale=None):
    me = bpy.data.meshes.new(name); me.from_pydata([Vector(p) for p in pts], [], [list(range(len(pts)))])
    o = bpy.data.objects.new(name, me); (col or COL).objects.link(o); me.materials.append(mat); return o

def cyl(name, r, h, loc, mat, verts=32, rot=(0, 0, 0), bevel=0.0):
    me = bpy.data.meshes.new(name); bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=verts, radius1=r, radius2=r, depth=h)
    bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); COL.objects.link(o); me.materials.append(mat)
    o.location = loc; o.rotation_euler = rot
    for p in me.polygons: p.use_smooth = True
    if bevel:
        md = o.modifiers.new('bev', 'BEVEL'); md.width = bevel; md.segments = 3; md.limit_method = 'ANGLE'
    return o

# ----------------------------------------------------------------------------- street layout (metres, z up)
# facade line y = 0 (buildings occupy y > 0); sidewalk y 0 … -4.2; road y -4.2 … -15.0; far sidewalk to -18.6
SW = 0.15                      # kerb height (sidewalk top)
CURB = -4.2; FAR_CURB = -15.0; FAR_FACADE = -18.8
X0, X1 = -30.0, 140.0

mat_sidewalk = pbr_material('sidewalk', 'concrete_pavement', scale=(2.4, 2.4), rough_mul=1.0, bump=.8, hue=(.5, .8, 1.02))
mat_road = pbr_material('road', 'asphalt_02', scale=(4.5, 4.5), tint=(.92, .92, .95), bump=.6)
mat_curb = pbr_material('curb', 'asphalt_04', scale=(1.2, 1.2), mapping='box', tint=(1.05, 1.03, 1.0), bump=.6)
mat_paint = simple_mat('road_paint', (.82, .80, .72), rough=.6)
mat_yellow = simple_mat('road_yellow', (.78, .58, .12), rough=.6)

plane('road', [(X0, CURB, 0), (X1, CURB, 0), (X1, FAR_CURB, 0), (X0, FAR_CURB, 0)], mat_road)
box('sidewalk', (X0, CURB + .25, 0), (X1, 0.0, SW), mat_sidewalk)
box('curb', (X0, CURB, 0), (X1, CURB + .25, SW), mat_curb, bevel=.03)
box('far_sidewalk', (X0, FAR_FACADE, 0), (X1, FAR_CURB - .25, SW), mat_sidewalk)
box('far_curb', (X0, FAR_CURB - .25, 0), (X1, FAR_CURB, SW), mat_curb, bevel=.03)
# gutter strip of darker grime along the kerb
mat_gutter = simple_mat('gutter', (.10, .10, .10), rough=.85)
plane('gutter', [(X0, CURB - .35, .002), (X1, CURB - .35, .002), (X1, CURB, .002), (X0, CURB, .002)], mat_gutter).visible_shadow = False
# lane markings: double yellow centre line, dashed white lane line, parking edge lines
mid = (CURB + FAR_CURB) / 2
for dy in (-.08, .08):
    plane('yellow', [(X0, mid + dy - .05, .003), (X1, mid + dy - .05, .003), (X1, mid + dy + .05, .003), (X0, mid + dy + .05, .003)], mat_yellow)
x = X0
while x < X1:
    for yy in (CURB - 2.4, FAR_CURB + 2.4):
        plane('park_line', [(x, yy - .06, .003), (x + 6.0, yy - .06, .003), (x + 6.0, yy + .06, .003), (x, yy + .06, .003)], mat_paint)
    x += 6.6
# crosswalk far down the block
for i in range(16):
    y0 = FAR_CURB + .4 + i * .66
    plane('zebra', [(62, y0, .003), (65.2, y0, .003), (65.2, y0 + .42, .003), (62, y0 + .42, .003)], mat_paint)

# ----------------------------------------------------------------------------- buildings
KIT = 'modular_urban_apartments_facade'
kit = load_kit(KIT)
_g = bpy.data.materials['modular_urban_apartments_facade_glass']
_gb = [n for n in _g.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'][0]
for inp in ('Alpha', 'Transmission Weight', 'Base Color', 'Roughness', 'Metallic'):
    for lk in list(_gb.inputs[inp].links): _g.node_tree.links.remove(lk)
_gb.inputs['Alpha'].default_value = 1; _gb.inputs['Transmission Weight'].default_value = 0
_gb.inputs['Base Color'].default_value = (.025, .03, .035, 1); _gb.inputs['Roughness'].default_value = .04; _gb.inputs['Metallic'].default_value = 0
_gb.inputs['Specular IOR Level'].default_value = 1.0
plaster = bpy.data.materials['modular_urban_apartments_facade_plaster']

def wall_variant(name, tex, scale, hue=None, tint=None):
    return pbr_material(name, tex, scale=scale, mapping='world_xz', hue=hue, tint=tint, bump=1.2)
mat_brick_red = wall_variant('brick_red', 'red_brick_03', (1.6, 1.6))
mat_brick_old = wall_variant('brick_old', 'brick_4', (1.8, 1.8))
mat_brick_pale = wall_variant('brick_pale', 'brick_wall_02', (1.8, 1.8), hue=(.5, .55, 1.15))
# a cream-painted variant of the kit plaster
mat_plaster_cream = plaster.copy(); mat_plaster_cream.name = 'plaster_cream'
_n = mat_plaster_cream.node_tree.nodes; _b = _n['Principled BSDF']
_img = [n for n in _n if n.type == 'TEX_IMAGE' and 'diff' in n.image.name][0]
_h = _n.new('ShaderNodeHueSaturation'); _h.inputs['Hue'].default_value = .56; _h.inputs['Saturation'].default_value = .35; _h.inputs['Value'].default_value = 1.55
mat_plaster_cream.node_tree.links.new(_img.outputs[0], _h.inputs['Color']); mat_plaster_cream.node_tree.links.new(_h.outputs[0], _b.inputs['Base Color'])

def kit_piece(name, x, zbase, flip=False, wall_mat=None, y=0.0):
    """Place a kit piece whose module spans 3 m starting at x; its kit z range is remapped so 'zbase' is its bottom."""
    src = kit[name]
    mn = bbox_min(src)
    # module origin in kit space: left edge of the 3 m slot and z bottom of its tier
    slot_x = math.floor(mn.x + 1e-3) if not name.startswith(('window', 'door')) else None
    return src, mn

TIER = {'base': -2.0, 'dado': -1.0, 'wall': 0.0, 'cornice': 3.4, 'crown': 4.0}
def place_module(prefix, kind, x, z, rot=0.0, y=0.0, wall_mat=None, col=None):
    """Place the wall (+ its window/door insert) of kit module 'kind' with its lower-left corner at (x, y, z)."""
    out = []
    wall = kit[f'wall_{kind}']
    wmn = bbox_min(wall)
    org = Vector((wmn.x, 0.0, wmn.z))
    o = inst(KIT, wall.name, (x, y, z), rot, origin=org, col=col)
    if wall_mat: o.material_slots[0].link = 'OBJECT'; o.material_slots[0].material = wall_mat
    out.append(o)
    ins = kit.get(kind.replace('', '', 0)) or kit.get(kind)
    for nm in (kind,):
        k = kit.get(nm)
        if k: out.append(inst(KIT, k.name, (x, y, z), rot, origin=org, col=col))
    return out

def place_trim(tier, x, z, rot=0.0, y=0.0, col=None):
    t = kit[f'{tier}_standard_standard_01'] if tier != 'base' else kit['base_standard_01']
    if tier == 'dado': t = kit['dado_standard_standard_01']
    mn = bbox_min(t)
    org = Vector((math.floor(mn.x + 1e-3), 0.0, TIER[tier]))
    return inst(KIT, t.name, (x, y, z), rot, origin=org, col=col)

WIN_KINDS = ['window_centered_large_01', 'window_centered_double_01', 'window_centered_small_01', 'window_offset_small_01']
mat_interior = bpy.data.materials.new('interior'); mat_interior.use_nodes = True
def _interior_nodes(m, base=(0.05, 0.045, 0.04), glow=(1.0, .78, .5)):
    nt = m.node_tree; N = nt.nodes; L = nt.links; b = N['Principled BSDF']
    tc = N.new('ShaderNodeTexCoord'); vor = N.new('ShaderNodeTexVoronoi'); vor.inputs['Scale'].default_value = .55
    L.new(tc.outputs['Object'], vor.inputs['Vector'])
    ramp = N.new('ShaderNodeValToRGB'); ramp.color_ramp.elements[0].color = (*base, 1); ramp.color_ramp.elements[1].position = .9
    ramp.color_ramp.elements[1].color = (base[0] * 2.4, base[1] * 2.2, base[2] * 2.0, 1)
    L.new(vor.outputs['Color'], ramp.inputs[0]); L.new(ramp.outputs[0], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = .9
_interior_nodes(mat_interior)
mat_curtain = simple_mat('curtain', (.55, .52, .46), rough=.95)
mat_blind = simple_mat('blind', (.78, .75, .68), rough=.8)

def building(x0, n_bays, floors, wall_mat, storefront=None, rot=0.0, y=0.0, crown=True, win_kind=None, col=None):
    """A row building: storefront ground floor (custom) + kit upper floors + cornice/crown. Front faces -y (rot 0)."""
    s = 1 if rot == 0 else -1
    objs = []
    GF = 4.2  # ground floor height (shopfronts are tall)
    for b in range(n_bays):
        bx = x0 + s * b * 3.0
        for f in range(floors):
            z = GF + f * 3.0
            kind = win_kind or WIN_KINDS[(b * 7 + f * 3 + int(x0)) % 2]
            objs += place_module('w', kind, bx if s > 0 else bx, z, rot, y=y, wall_mat=wall_mat, col=col)
        # cornice band between shopfront and upper floors, crown on top
        objs.append(place_trim('cornice', bx, GF - .25, rot, y=y, col=col))
        if crown: objs.append(place_trim('crown', bx, GF + floors * 3.0, rot, y=y, col=col))
    top = GF + floors * 3.0
    # interior volume behind the windows (dark rooms with variation) + roof slab
    w = n_bays * 3.0
    xa, xb = (x0, x0 + w) if s > 0 else (x0 - w + 3.0, x0 + 3.0)
    yi = y + (.35 if s > 0 else -.35); yb = y + (9 if s > 0 else -9)
    ib = box('interior', (xa + .05, min(yi, yb), GF), (xb - .05, max(yi, yb), top - .05), mat_interior, col=col)
    box('roof', (xa, min(y, yb), top), (xb, max(y, yb), top + .25), simple_mat('roof', (.3, .29, .28), .9), col=col)
    # random blinds / curtains just behind the glass
    for b in range(n_bays):
        for f in range(floors):
            r = random.random()
            if r < .45:
                bx = (x0 + b * 3.0 + 1.5) if s > 0 else (x0 - b * 3.0 + 1.5)
                z = GF + f * 3.0
                h = random.uniform(.35, 1.4)
                yy = y + (.3 if s > 0 else -.3)
                box('blind', (bx - .9, min(yy, yy + .02 * s), z + 2.3 - h), (bx + .9, max(yy, yy + .02 * s), z + 2.3), mat_blind if r < .25 else mat_curtain, col=col)
    if storefront: storefront(xa, xb, y, s, GF)
    return objs

# --------- storefronts (ground floor, built here: kit has none)
mat_frame = simple_mat('shop_frame', (.035, .04, .045), rough=.35, metal=.8)
mat_glass = simple_mat('shop_glass', (1, 1, 1), rough=0.0, transmission=1.0, ior=1.5)
mat_glass.node_tree.nodes['Principled BSDF'].inputs['Thin Film Thickness'].default_value = 0
mat_sign_dark = simple_mat('sign_dark', (.03, .05, .045), rough=.4)
mat_sign_red = simple_mat('sign_red', (.16, .022, .018), rough=.62)
mat_gold = simple_mat('gold_leaf', (.9, .66, .3), rough=.25, metal=1.0)
mat_cream = simple_mat('cream_letters', (.92, .88, .78), rough=.5)
mat_shop_floor = simple_mat('shop_floor', (.25, .17, .11), rough=.4)
mat_shop_wall = simple_mat('shop_wall', (.62, .52, .42), rough=.8)
mat_warm = simple_mat('warm_light', (1, .85, .6), emit=(1, .78, .5), emit_strength=18)
mat_tile = pbr_material('stall_riser', 'brick_wall_02', scale=(.9, .9), mapping='world_xz', hue=(.5, 0, .55))

def text3d(txt, loc, size, mat, rot=(math.pi / 2, 0, 0), depth=.02, align='CENTER', col=None, font_bold=True):
    cu = bpy.data.curves.new('t', 'FONT'); cu.body = txt; cu.size = size; cu.extrude = depth; cu.align_x = align; cu.align_y = 'CENTER'
    cu.bevel_depth = depth * .25
    o = bpy.data.objects.new('txt_' + txt[:8], cu); (col or COL).objects.link(o); o.location = loc; o.rotation_euler = rot
    cu.materials.append(mat); return o

def awning(xa, xb, y, s, z_top, depth, stripe):
    """Striped fabric awning: a gently curved sheet with a valance, stripes via a wave texture."""
    m = bpy.data.materials.new('awning'); m.use_nodes = True
    N = m.node_tree.nodes; L = m.node_tree.links; b = N['Principled BSDF']
    tc = N.new('ShaderNodeTexCoord'); wv = N.new('ShaderNodeTexWave'); wv.wave_profile = 'SAW'; wv.inputs['Scale'].default_value = 1
    sepx = N.new('ShaderNodeSeparateXYZ'); L.new(tc.outputs['Object'], sepx.inputs[0])
    mth = N.new('ShaderNodeMath'); mth.operation = 'MULTIPLY'; mth.inputs[1].default_value = 1 / .28
    L.new(sepx.outputs['X'], mth.inputs[0])
    fr = N.new('ShaderNodeMath'); fr.operation = 'FRACT'; L.new(mth.outputs[0], fr.inputs[0])
    gt = N.new('ShaderNodeMath'); gt.operation = 'GREATER_THAN'; gt.inputs[1].default_value = .5; L.new(fr.outputs[0], gt.inputs[0])
    mx = N.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.inputs[6].default_value = (*stripe[0], 1); mx.inputs[7].default_value = (*stripe[1], 1)
    L.new(gt.outputs[0], mx.inputs[0]); L.new(mx.outputs[2], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = .85; b.inputs['Sheen Weight'].default_value = .4
    nz = N.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 60; bp = N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = .08
    L.new(nz.outputs[0], bp.inputs['Height']); L.new(bp.outputs[0], b.inputs['Normal'])
    # sheet geometry
    nx, ny = 24, 8
    verts = []; faces = []
    for j in range(ny + 1):
        v = j / ny
        for i in range(nx + 1):
            u = i / nx
            xx = xa + (xb - xa) * u
            yy = y - s * depth * v
            zz = z_top - .9 * v - .12 * math.sin(math.pi * v)
            verts.append((xx, yy, zz))
    for j in range(ny):
        for i in range(nx):
            a = j * (nx + 1) + i; faces.append((a, a + 1, a + nx + 2, a + nx + 1))
    # valance (hanging front strip)
    base = len(verts)
    for i in range(nx + 1):
        u = i / nx; xx = xa + (xb - xa) * u
        verts.append((xx, y - s * depth, z_top - .9)); verts.append((xx, y - s * depth, z_top - 1.2))
    for i in range(nx):
        a = base + 2 * i; faces.append((a, a + 2, a + 3, a + 1))
    me = bpy.data.meshes.new('awning'); me.from_pydata(verts, [], faces)
    o = bpy.data.objects.new('awning', me); COL.objects.link(o); me.materials.append(m)
    for p in me.polygons: p.use_smooth = True
    sol = o.modifiers.new('sol', 'SOLIDIFY'); sol.thickness = .012
    # iron arms
    for xx in (xa + .2, xb - .2):
        cyl('awning_arm', .012, depth * 1.05, (xx, y - s * depth / 2, z_top - .55), mat_frame, 8, rot=(math.atan2(.9, depth) * s + math.pi / 2, 0, 0))
    return o

def shopfront(name, sign_mat, letter_mat, stripe=None, interior='cafe', shutter=False):
    def build(xa, xb, y, s, GF):
        w = xb - xa
        # stone pilasters at both ends + sign fascia
        mat_pil = mat_curb
        box('pilaster', (xa, y - .18 * s if s > 0 else y, 0), (xa + .45, y + .1, GF - .25), mat_pil, bevel=.015)
        box('pilaster', (xb - .45, y - .18, 0), (xb, y + .1, GF - .25), mat_pil, bevel=.015)
        box('fascia', (xa + .45, y - .16, GF - 1.15), (xb - .45, y + .05, GF - .3), sign_mat, bevel=.01)
        box('fascia_trim', (xa + .45, y - .2, GF - 1.19), (xb - .45, y - .12, GF - 1.13), mat_frame, bevel=.005)
        text3d(name, ((xa + xb) / 2, y - .17, GF - .73), .48, letter_mat)
        # stall riser (tiled), window frames, glass, door
        box('riser', (xa + .45, y - .06, 0), (xb - .45, y + .06, .55), mat_tile)
        door_x = xb - 1.6
        box('sill', (xa + .45, y - .12, .55), (xb - .45, y + .06, .6), mat_frame, bevel=.008)
        mull = [xa + .45]
        k = int((door_x - .2 - (xa + .45)) / 1.5)
        for i in range(1, k + 1): mull.append(xa + .45 + i * (door_x - .2 - xa - .45) / k)
        for mxp in mull + [door_x - .1, door_x + 1.05, xb - .45]:
            box('mullion', (mxp - .035, y - .07, .55), (mxp + .035, y + .04, GF - 1.19), mat_frame, bevel=.004)
        box('transom', (xa + .45, y - .07, GF - 1.75), (xb - .45, y + .04, GF - 1.68), mat_frame, bevel=.004)
        plane('glass', [(xa + .45, y - .02, .6), (door_x - .1, y - .02, .6), (door_x - .1, y - .02, GF - 1.19), (xa + .45, y - .02, GF - 1.19)], mat_glass)
        plane('glass', [(door_x + 1.05, y - .02, .6), (xb - .45, y - .02, .6), (xb - .45, y - .02, GF - 1.19), (door_x + 1.05, y - .02, GF - 1.19)], mat_glass)
        # door: frame + glass panel + push bar, set back slightly
        box('door_frame', (door_x - .1, y + .05, 0), (door_x + 1.05, y + .12, GF - 1.75), mat_frame)
        plane('door_glass', [(door_x + .02, y + .04, .25), (door_x + .93, y + .04, .25), (door_x + .93, y + .04, GF - 1.9), (door_x + .02, y + .04, GF - 1.9)], mat_glass)
        box('door_bar', (door_x + .1, y + .0, 1.0), (door_x + .85, y + .03, 1.04), mat_gold, bevel=.008)
        box('threshold', (door_x - .1, y - .15, SW), (door_x + 1.05, y + .12, SW + .03), mat_gold)
        # interior: floor, back wall, lights, furniture (Poly Haven)
        D = 6.0
        box('shop_floor', (xa + .45, y + .05, 0), (xb - .45, y + D, SW + .02), mat_shop_floor)
        box('shop_back', (xa, y + D, 0), (xb, y + D + .1, GF), mat_shop_wall)
        box('shop_ceiling', (xa, y, GF - .2), (xb, y + D, GF), simple_mat('ceil', (.75, .7, .62), .9))
        box('shop_side', (xa + .3, y, 0), (xa + .45, y + D, GF), mat_shop_wall)
        box('shop_side', (xb - .45, y, 0), (xb - .3, y + D, GF), mat_shop_wall)
        if interior == 'cafe':
            for i, xx in enumerate([xa + 1.4, xa + 3.2, xa + 5.0]):
                if xx > door_x - .6: break
                inst('round_wooden_table_01', 'round_wooden_table_01', (xx, y + 1.3, SW), 0)
                inst('bar_chair_round_01', 'bar_chair_round_01', (xx - .55, y + 1.5, SW), .6)
                inst('bar_chair_round_01', 'bar_chair_round_01', (xx + .5, y + 1.1, SW), 2.5)
            # counter + shelves along the back
            box('counter', (xa + 1.0, y + 3.6, 0), (xb - 1.0, y + 4.3, 1.05), simple_mat('counter_wood', (.28, .15, .08), .45), bevel=.02)
            box('counter_top', (xa + .95, y + 3.55, 1.05), (xb - .95, y + 4.35, 1.1), simple_mat('marble', (.86, .84, .8), .2), bevel=.01)
            for xx in [xa + 1.5, xa + 3.5]:
                inst('steel_frame_shelves_01', list(load_kit('steel_frame_shelves_01'))[0], (xx, y + D - .35, SW), 0)
            # chalk menu board
            box('menu', (xa + 1.5, y + D - .02, 1.8), (xb - 1.8, y + D, 2.9), simple_mat('chalk', (.04, .05, .05), .9))
            for xx in [xa + 1.2, (xa + xb) / 2, xb - 1.6]:
                L0 = inst('hanging_industrial_lamp', list(load_kit('hanging_industrial_lamp'))[0], (xx, y + 2.0, GF - .2 - .0), 0)
                bulb = cyl('bulb', .05, .08, (xx, y + 2.0, GF - 1.15), mat_warm, 12)
            lamp = bpy.data.lights.new('shoplight', 'AREA'); lamp.energy = 2600; lamp.color = (1, .8, .58); lamp.size = w * .8
            lo = bpy.data.objects.new('shoplight', lamp); COL.objects.link(lo); lo.location = ((xa + xb) / 2, y + 3.0, GF - .35)
            inst('potted_plant_01', list(load_kit('potted_plant_01'))[0], (xa + .8, y + .6, SW), 0)
        elif interior == 'shop':
            for xx in [xa + 1.0, xa + 2.6, xa + 4.2]:
                if xx > door_x - .4: break
                inst('steel_frame_shelves_01', list(load_kit('steel_frame_shelves_01'))[0], (xx, y + 1.6, SW), 0)
            lamp = bpy.data.lights.new('shoplight', 'AREA'); lamp.energy = 1600; lamp.color = (.95, .97, 1); lamp.size = w * .8
            lo = bpy.data.objects.new('shoplight', lamp); COL.objects.link(lo); lo.location = ((xa + xb) / 2, y + 3.0, GF - .35)
        if stripe: awning(xa + .45, xb - .45, y - .05, s, GF - 1.22, 1.35, stripe)
    return build

def residential_entry(xa, xb, y, s, GF):
    """Brownstone-style ground floor: kit door module raised on a stoop with railings + basement windows."""
    w = xb - xa
    for i in range(int(w / 3)):
        bx = xa + i * 3
        kind = 'door_centered_large_01' if i == 0 else 'window_centered_large_01'
        objs = place_module('g', kind, bx, 1.2, 0, y=0, wall_mat=mat_plaster_cream)
        place_trim('base', bx, .45, 0, y=0)
    box('plinth', (xa, y - .05, 0), (xb, y + .3, 1.2), simple_mat('stone_plinth', (.42, .38, .33), .85))
    # stoop
    for k in range(6):
        box('step', (xa + .45, y - 1.55 + k * .25, 0), (xa + 2.55, y + .1, SW + .17 * (k + 1)), mat_curb, bevel=.01)
    for xx in (xa + .45, xa + 2.55):
        cyl('rail', .018, 1.3, (xx, y - .8, 1.15), mat_frame, 8, rot=(math.atan2(1.0, 1.4), 0, 0))

# block of buildings along the near side (front faces -y, i.e. toward the street)
building(-24, 4, 3, mat_brick_old, storefront=shopfront('HARDWARE', mat_sign_dark, mat_cream, ((.12, .25, .2), (.85, .82, .72)), interior='shop'))
building(-12, 3, 4, None, storefront=shopfront('BOOKS', mat_sign_dark, mat_gold, ((.1, .16, .28), (.86, .83, .75)), interior='shop'))
building(-3, 3, 3, mat_brick_red, storefront=residential_entry)
building(6, 4, 4, mat_plaster_cream, storefront=shopfront('MORNING BREW', mat_sign_red, mat_gold, ((.45, .08, .06), (.9, .86, .76)), interior='cafe'))
building(18, 3, 3, mat_brick_pale, storefront=shopfront('DELI & GROCERY', simple_mat('sign_green', (.06, .2, .12), .45), mat_cream, ((.1, .3, .16), (.88, .86, .78)), interior='shop'))
building(27, 4, 5, mat_brick_red, storefront=shopfront('PHARMACY', simple_mat('sign_white', (.85, .87, .86), .4), simple_mat('green_letters', (.1, .45, .25), .4), None, interior='shop'))
building(39, 4, 4, None, storefront=shopfront('FLOWERS', mat_sign_dark, mat_cream, ((.55, .25, .32), (.9, .86, .8)), interior='shop'))
building(51, 4, 6, mat_brick_old)
building(63, 5, 5, mat_plaster_cream)
building(78, 6, 7, mat_brick_red)
# far side of the street (rotated 180°, front faces +y). x0 is the left edge as seen from the street
for x0, n, fl, mt in [(-6, 4, 4, mat_brick_red), (6, 3, 3, mat_plaster_cream), (15, 4, 5, mat_brick_old), (27, 3, 4, None), (36, 5, 4, mat_brick_pale), (51, 4, 6, mat_brick_red), (63, 6, 5, mat_plaster_cream)]:
    building(x0 + n * 3 - 3, n, fl, mt, rot=math.pi, y=FAR_FACADE, storefront=None)
    # simple dark shopfront band on the far side
    box('far_shop', (x0, FAR_FACADE - .05, 0), (x0 + n * 3, FAR_FACADE, 4.0), simple_mat('far_glass', (.03, .035, .04), .08, spec=.8))

# ----------------------------------------------------------------------------- street furniture (Poly Haven)
def place(aid, name, x, y, rz=0.0, z=SW, s=1.0):
    src = load_kit(aid)[name]; mn = bbox_min(src); c = src.matrix_world.translation
    org = Vector(((mn.x + max((src.matrix_world @ Vector(v)).x for v in src.bound_box)) / 2,
                  (mn.y + max((src.matrix_world @ Vector(v)).y for v in src.bound_box)) / 2, mn.z))
    return inst(aid, name, (x, y, z), rz, s, origin=org)

mat_pit = simple_mat('tree_pit_soil', (.09, .07, .05), .95)
mat_grate_iron = pbr_material('grate', 'rusty_metal_02', scale=(.6, .6), tint=(.22, .2, .19), rough_mul=1.2)
def tree(x, rz):
    box('pit', (x - .7, CURB + .45, SW - .06), (x + .7, CURB + 1.85, SW - .01), mat_pit)
    box('pit_frame', (x - .75, CURB + .4, SW - .012), (x + .75, CURB + 1.9, SW + .004), mat_grate_iron)
    for k in range(11):  # cast-iron grate slots radiating around the trunk
        xx = x - .62 + k * .124
        box('slot', (xx - .025, CURB + .55, SW - .011), (xx + .025, CURB + 1.75, SW + .006), mat_pit)
    src = load_kit('tree_small_02')['tree_small_02_LOD0']
    trunk = Vector((src.matrix_world.translation.x, src.matrix_world.translation.y, bbox_min(src).z))
    t = inst('tree_small_02', 'tree_small_02_LOD0', (x, CURB + 1.15, SW - .03), rz, 1.45, origin=trunk)
    return t

for x, rz in [(-14, .4), (-4.5, 2.1), (5.5, 4.0), (15, 1.0), (25, 3.0), (35, 5.0), (45, .5), (56, 2.6)]:
    tree(x, rz)
for x in (-9.5, 10.5, 30.5, 50.5):
    place('street_lamp_01', 'street_lamp_01', x, CURB + .55, math.pi / 2, s=1.15)
place('fire_hydrant', 'fire_hydrant_aged', 2.8, CURB + .6, -.4)
for nm in ('fire_hydrant_cap_01_aged', 'fire_hydrant_cap_02_aged', 'fire_hydrant_cap_03_aged', 'fire_hydrant_chain_aged'):
    src = load_kit('fire_hydrant')[nm]; body = load_kit('fire_hydrant')['fire_hydrant_aged']
    o = src.copy(); o.data = src.data; COL.objects.link(o)
    hb = bbox_min(body); hc = Vector(((hb.x + .3), 0, hb.z))
    off = src.matrix_world.translation - body.matrix_world.translation
    o.matrix_world = Matrix.Translation(Vector((2.8, CURB + .6, SW))) @ Matrix.Rotation(-.4, 4, 'Z') @ Matrix.Translation(Vector((-.3 - hb.x, 0, -hb.z))) @ Matrix.Translation(Vector((hb.x + .3 - .3, 0, 0))) @ src.matrix_world
tc = place('metal_trash_can', 'metal_trash_can', 8.6, CURB + .55, .3)
place('metal_trash_can', 'metal_trash_can_lid', 8.95, CURB + .55, .3)
place('utility_box_01', 'utility_box_01_box', 20.5, CURB + .6, math.pi)
# bench (straight module: legs + seat + back)
for nm in ('legs_single', 'legs_double', 'seat', 'seat_back', 'back_support_l', 'back_support_r', 'crossbar', 'arm_rest_01', 'suspended_support_01'):
    src = load_kit('modular_street_seating')[nm]
    o = src.copy(); o.data = src.data; COL.objects.link(o)
    o.matrix_world = Matrix.Translation(Vector((13.6, CURB + 1.0, SW))) @ Matrix.Rotation(math.pi, 4, 'Z') @ src.matrix_world
for x in (-1.2, 23.0):
    place('planter_box_01', 'planter_box_01', x, -.35, 0)
place('potted_plant_02', 'potted_plant_02_pot', -12.4, -.4); place('potted_plant_02', 'potted_plant_02_leaves', -12.45, -.38, z=SW + .21)
place('potted_plant_02', 'potted_plant_02_dirt', -12.4, -.4, z=SW + .3)
for x, z in [(-1.5, 9.0), (7.5, 6.0), (31.0, 10.0), (21, 8.0)]:
    place('exterior_aircon_unit', 'exterior_aircon_unit_rusted', x, -.2, 0, z=z)
mh = place('water_manhole_cover', list(load_kit('water_manhole_cover'))[0], 9.5, CURB - 3.4, 0, z=.0)
# fire escape on the red-brick building across the camera's sightline
for nm in ('modular_fire_escape_platform_middle', 'modular_fire_escape_railing_middle', 'modular_fire_escape_stairs', 'modular_fire_escape_platform_bottom', 'modular_fire_escape_railing_bottom', 'modular_fire_escape_ladder_bottom'):
    src = load_kit('modular_fire_escape')[nm]
    o = src.copy(); o.data = src.data; COL.objects.link(o)
    o.matrix_world = Matrix.Translation(Vector((33.0, -.05, 7.5))) @ src.matrix_world

# ----------------------------------------------------------------------------- cars (modelled here)
def smoothstep(a, b, x):
    t = max(0.0, min(1.0, (x - a) / (b - a))); return t * t * (3 - 2 * t)

def car_paint(name, rgb, flakes=True):
    m = bpy.data.materials.new(name); m.use_nodes = True
    N = m.node_tree.nodes; L = m.node_tree.links; b = N['Principled BSDF']
    b.inputs['Base Color'].default_value = (*rgb, 1); b.inputs['Metallic'].default_value = .55; b.inputs['Roughness'].default_value = .32
    b.inputs['Coat Weight'].default_value = 1.0; b.inputs['Coat Roughness'].default_value = .02; b.inputs['Coat IOR'].default_value = 1.5
    # panel seams: thin dark lines at door edges (object-space x) below the beltline
    tc = N.new('ShaderNodeTexCoord'); sep = N.new('ShaderNodeSeparateXYZ'); L.new(tc.outputs['Object'], sep.inputs[0])
    acc = None
    for xs in (-.55, .62, 1.55, -1.45):
        d = N.new('ShaderNodeMath'); d.operation = 'SUBTRACT'; d.inputs[1].default_value = xs; L.new(sep.outputs['X'], d.inputs[0])
        a = N.new('ShaderNodeMath'); a.operation = 'ABSOLUTE'; L.new(d.outputs[0], a.inputs[0])
        lt = N.new('ShaderNodeMath'); lt.operation = 'LESS_THAN'; lt.inputs[1].default_value = .0045; L.new(a.outputs[0], lt.inputs[0])
        if acc is None: acc = lt
        else:
            mx = N.new('ShaderNodeMath'); mx.operation = 'MAXIMUM'; L.new(acc.outputs[0], mx.inputs[0]); L.new(lt.outputs[0], mx.inputs[1]); acc = mx
    band = N.new('ShaderNodeMath'); band.operation = 'LESS_THAN'; band.inputs[1].default_value = .93; L.new(sep.outputs['Z'], band.inputs[0])
    band2 = N.new('ShaderNodeMath'); band2.operation = 'GREATER_THAN'; band2.inputs[1].default_value = .3; L.new(sep.outputs['Z'], band2.inputs[0])
    m1 = N.new('ShaderNodeMath'); m1.operation = 'MULTIPLY'; L.new(acc.outputs[0], m1.inputs[0]); L.new(band.outputs[0], m1.inputs[1])
    m2 = N.new('ShaderNodeMath'); m2.operation = 'MULTIPLY'; L.new(m1.outputs[0], m2.inputs[0]); L.new(band2.outputs[0], m2.inputs[1])
    mix = N.new('ShaderNodeMix'); mix.data_type = 'RGBA'; mix.inputs[6].default_value = (*rgb, 1); mix.inputs[7].default_value = (.01, .01, .01, 1)
    L.new(m2.outputs[0], mix.inputs[0]); L.new(mix.outputs[2], b.inputs['Base Color'])
    if flakes:
        vn = N.new('ShaderNodeTexVoronoi'); vn.inputs['Scale'].default_value = 900; bp = N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = .04
        L.new(vn.outputs['Distance'], bp.inputs['Height']); L.new(bp.outputs[0], b.inputs['Normal'])
    return m

mat_car_glass = simple_mat('car_glass', (.012, .014, .016), rough=.02, spec=1.0)
mat_chrome = simple_mat('chrome', (.9, .9, .92), rough=.08, metal=1.0)
mat_tyre = bpy.data.materials.new('tyre'); mat_tyre.use_nodes = True
_t = mat_tyre.node_tree.nodes; _tb = _t['Principled BSDF']; _tb.inputs['Base Color'].default_value = (.025, .025, .025, 1); _tb.inputs['Roughness'].default_value = .75
_tn = _t.new('ShaderNodeTexNoise'); _tn.inputs['Scale'].default_value = 300; _tbp = _t.new('ShaderNodeBump'); _tbp.inputs['Strength'].default_value = .2
mat_tyre.node_tree.links.new(_tn.outputs[0], _tbp.inputs['Height']); mat_tyre.node_tree.links.new(_tbp.outputs[0], _tb.inputs['Normal'])
mat_rim = simple_mat('rim', (.66, .67, .69), rough=.18, metal=1.0)
mat_rim_dish = simple_mat('rim_dish', (.05, .05, .055), rough=.4, metal=.6)
mat_trim_black = simple_mat('trim_black', (.02, .02, .022), rough=.45)
mat_head = simple_mat('headlamp', (.9, .9, .9), rough=.05, metal=.6, emit=(1, .97, .9), emit_strength=.6)
mat_tail = simple_mat('taillamp', (.5, .02, .02), rough=.1, emit=(1, .05, .02), emit_strength=.3)
mat_plate = simple_mat('plate', (.85, .84, .8), rough=.4)

def sedan(name, rgb, loc, heading, L_=4.75, W_=1.84, H_=1.44):
    """Mid-size sedan: lofted superellipse sections → subdivision surface; wheels; lamps; mirrors; plates."""
    NU, NV = 44, 18
    def prof(u):
        x = (u - .5) * L_
        zb = .26 + .1 * (smoothstep(.07, 0, u) + smoothstep(.93, 1, u))
        hood = .93 - .23 * smoothstep(.86, 1.0, u) + .02 * smoothstep(.62, .80, u)
        deck = 1.0 - .17 * smoothstep(.10, 0.0, u)
        belt = deck * (1 - smoothstep(.3, .5, u)) + hood * smoothstep(.3, .5, u)
        belt = min(belt, .99)
        roof_c = H_
        rise = smoothstep(.22, .38, u) * (1 - smoothstep(.61, .77, u))
        top = belt + (roof_c - belt) * rise
        hw = W_ / 2 * (1 - abs(2 * u - 1) ** 7) ** (1 / 7)
        hw = max(hw, .25)
        return x, zb, belt, top, hw, rise
    verts = []
    for i in range(NU + 1):
        u = i / NU
        x, zb, belt, top, hw, rise = prof(u)
        ring = []
        # side profile from bottom centre up the right side to the roof centre (y negative = right)
        pts = [(0, zb), (.75, zb), (.93, zb + .05), (1.0, zb + .18), (1.0, belt - .2), (.99, belt - .04), (.96, belt)]
        gh = top - belt
        hoodY = [.93, .85, .72, .52, .26, 0]; hoodZ = [.012, .024, .033, .04, .044, .045]
        cabY = [.93, .87, .8, .7, .38, 0]; cabZ = [.03, .45, .85, .985, 1.0, 1.0]
        for k in range(6):
            yy = hoodY[k] + (cabY[k] - hoodY[k]) * rise
            zz = belt + hoodZ[k] * (1 - rise) + gh * cabZ[k]
            pts.append((yy, zz))
        full = [(-p[0] * hw, p[1]) for p in pts] + [(p[0] * hw, p[1]) for p in reversed(pts[1:-1])]
        for (yy, zz) in full: verts.append((x, yy, zz))
    n = len(full)
    faces = []
    for i in range(NU):
        for j in range(n):
            a = i * n + j; b = i * n + (j + 1) % n
            faces.append((a, b, b + n, a + n))
    faces.append(tuple(range(n - 1, -1, -1))); faces.append(tuple(NU * n + j for j in range(n)))
    me = bpy.data.meshes.new(name); me.from_pydata(verts, [], faces)
    body = bpy.data.objects.new(name, me); COL.objects.link(body)
    paint = car_paint(name + '_paint', rgb)
    for mt in (paint, mat_car_glass, mat_head, mat_tail, mat_trim_black): me.materials.append(mt)
    # assign glass to greenhouse faces (except the B-pillar) ; lamps/grille on the ends
    for p in me.polygons:
        c = p.center; nrm = p.normal
        u = c.x / L_ + .5
        _, zb, belt, top, hw, rise = prof(min(max(u, 0), 1))
        if rise > .03 and c.z > belt + .04 and (c.z < top - .02 or rise < .95):
            side_pillar = abs(c.x - (-.05)) < .06 and abs(nrm.y) > .5
            if not side_pillar: p.material_index = 1
        if u > .975 and .62 < c.z < .78 and .35 * hw < abs(c.y) < .92 * hw: p.material_index = 2
        if u > .975 and .44 < c.z < .6 and abs(c.y) < .55 * hw: p.material_index = 4
        if u < .03 and .78 < c.z < .92 and .45 * hw < abs(c.y) < .95 * hw: p.material_index = 3
        if c.z < zb + .12: p.material_index = 4
        p.use_smooth = True
    sub = body.modifiers.new('sub', 'SUBSURF'); sub.levels = 2; sub.render_levels = 3
    # wheel arch cut-outs
    arches = []
    for wx in (-1.45, 1.42):
        for side in (-1, 1):
            pass
        a = cyl(name + '_arch', .40, W_ + .4, (wx, 0, .36), mat_trim_black, 48, rot=(math.pi / 2, 0, 0))
        a.hide_render = True; a.display_type = 'WIRE'; arches.append(a)
    for a in arches:
        bo = body.modifiers.new('arch', 'BOOLEAN'); bo.object = a; bo.operation = 'DIFFERENCE'; bo.solver = 'EXACT'
    body.modifiers.new('wn', 'WEIGHTED_NORMAL').keep_sharp = True
    parts = [body]
    # wheel wells (dark liners so you never see through) and wheels
    for wx in (-1.45, 1.42):
        liner = cyl(name + '_liner', .385, W_ - .1, (wx, 0, .37), mat_trim_black, 32, rot=(math.pi / 2, 0, 0)); parts.append(liner)
        for side in (-1, 1):
            y = side * (W_ / 2 - .14)
            t = cyl(name + '_tyre', .335, .23, (wx, y, .335), mat_tyre, 48, rot=(math.pi / 2, 0, 0), bevel=.06); parts.append(t)
            r = cyl(name + '_rim', .225, .235, (wx, y + side * .003, .335), mat_rim_dish, 40, rot=(math.pi / 2, 0, 0), bevel=.01); parts.append(r)
            yo = y + side * (.1205 + .012)
            lip = cyl(name + '_lip', .228, .02, (wx, yo - side * .006, .335), mat_rim, 40, rot=(math.pi / 2, 0, 0), bevel=.004); parts.append(lip)
            dish = cyl(name + '_dish', .2, .022, (wx, yo - side * .004, .335), mat_rim_dish, 40, rot=(math.pi / 2, 0, 0)); parts.append(dish)
            hub = cyl(name + '_hub', .06, .245, (wx, y + side * .004, .335), mat_chrome, 20, rot=(math.pi / 2, 0, 0)); parts.append(hub)
            for k in range(5):  # spokes
                ang = k * 2 * math.pi / 5
                sp = box(name + '_spoke', (-.024, -.012, .05), (.024, .012, .205), mat_rim, bevel=.006)
                sp.location = (wx, yo, .335); sp.rotation_euler = (0, ang, 0); parts.append(sp)
    # mirrors, door handles, plates, roof antenna
    for side in (-1, 1):
        mr = box(name + '_mirror', (.55, side * (W_ / 2 + .02) - .09, .98), (.75, side * (W_ / 2 + .12) + .0, 1.1), paint, bevel=.03); parts.append(mr)
        for hx in (.25, -.85):
            h = box(name + '_handle', (hx - .1, side * (W_ / 2 + .005) - .01, .86), (hx + .1, side * (W_ / 2 + .015), .89), mat_chrome, bevel=.005); parts.append(h)
    parts.append(box(name + '_plate_f', (L_ / 2 - .01, -.26, .42), (L_ / 2 + .02, .26, .55), mat_plate, bevel=.005))
    parts.append(box(name + '_plate_r', (-L_ / 2 - .02, -.26, .62), (-L_ / 2 + .01, .26, .75), mat_plate, bevel=.005))
    parts.append(box(name + '_bumper_f', (L_ / 2 - .14, -W_ / 2 + .15, .28), (L_ / 2 + .02, W_ / 2 - .15, .38), mat_trim_black, bevel=.03))
    parts.append(box(name + '_bumper_r', (-L_ / 2 - .02, -W_ / 2 + .15, .3), (-L_ / 2 + .14, W_ / 2 - .15, .4), mat_trim_black, bevel=.03))
    root = bpy.data.objects.new(name + '_root', None); COL.objects.link(root)
    for p in parts: p.parent = root
    for a in arches: a.parent = root
    root.location = loc; root.rotation_euler = (0, 0, heading)
    return root

CAR_COLS = [(.55, .56, .58), (.06, .08, .14), (.42, .04, .05), (.85, .85, .83), (.09, .2, .16), (.02, .02, .025), (.6, .48, .32)]
park_y = CURB - 1.15
for i, (x, c, h) in enumerate([(-2.2, 2, math.pi), (5.4, 0, math.pi), (11.6, 3, math.pi), (18.4, 1, math.pi), (26.0, 4, math.pi), (33.4, 6, math.pi), (41.5, 5, math.pi)]):
    sedan(f'car{i}', CAR_COLS[c], (x, park_y, 0), h + random.uniform(-.012, .012))
for i, (x, c) in enumerate([(-5, 5), (9, 1), (16.5, 0), (30, 3), (44, 2), (56, 4)]):
    sedan(f'farcar{i}', CAR_COLS[c], (x, FAR_CURB + 1.15, 0), 0)
sedan('moving0', CAR_COLS[3], (24.0, mid - 1.8, 0), math.pi)          # one car driving toward camera lane

# ----------------------------------------------------------------------------- background skyline (distant blocks in haze)
mat_far = simple_mat('far_block', (.42, .44, .48), .9)
# more kit buildings continue the block on both sides, then distant towers beyond the street's end
for x0, n, fl, mt in [(96, 5, 6, mat_brick_old), (111, 6, 5, None), (129, 5, 8, mat_plaster_cream)]:
    building(x0, n, fl, mt)
for x0, n, fl, mt in [(75, 5, 6, mat_brick_old), (90, 6, 7, mat_brick_red), (108, 5, 5, None), (123, 6, 8, mat_brick_pale)]:
    building(x0 + n * 3 - 3, n, fl, mt, rot=math.pi, y=FAR_FACADE)
def tower_mat(name, frame_col, glass_col, seed):
    m = bpy.data.materials.new(name); m.use_nodes = True
    N = m.node_tree.nodes; L = m.node_tree.links; b = N['Principled BSDF']
    geo = N.new('ShaderNodeNewGeometry'); sep = N.new('ShaderNodeSeparateXYZ'); L.new(geo.outputs['Position'], sep.inputs[0])
    # project on the face plane: use x+y along the wall, z up
    add = N.new('ShaderNodeMath'); add.operation = 'ADD'; L.new(sep.outputs['X'], add.inputs[0]); L.new(sep.outputs['Y'], add.inputs[1])
    cmb = N.new('ShaderNodeCombineXYZ'); L.new(add.outputs[0], cmb.inputs[0]); L.new(sep.outputs['Z'], cmb.inputs[1])
    br = N.new('ShaderNodeTexBrick'); br.offset = 0; br.squash = 1
    br.inputs['Scale'].default_value = 1.0; br.inputs['Brick Width'].default_value = 1.6; br.inputs['Row Height'].default_value = 3.4
    br.inputs['Mortar Size'].default_value = .35; br.inputs['Color1'].default_value = (*glass_col, 1)
    br.inputs['Color2'].default_value = (glass_col[0] * 1.6, glass_col[1] * 1.6, glass_col[2] * 1.5, 1); br.inputs['Mortar'].default_value = (*frame_col, 1)
    L.new(cmb.outputs[0], br.inputs['Vector']); L.new(br.outputs['Color'], b.inputs['Base Color'])
    inv = N.new('ShaderNodeMath'); inv.operation = 'SUBTRACT'; inv.inputs[0].default_value = 1; L.new(br.outputs['Fac'], inv.inputs[1])
    rmp = N.new('ShaderNodeMapRange'); rmp.inputs['To Min'].default_value = .75; rmp.inputs['To Max'].default_value = .12
    L.new(inv.outputs[0], rmp.inputs['Value']); L.new(rmp.outputs[0], b.inputs['Roughness'])
    b.inputs['Specular IOR Level'].default_value = .8
    return m
TOWER_MATS = [tower_mat('tower_a', (.55, .53, .5), (.06, .09, .12), 1), tower_mat('tower_b', (.32, .33, .35), (.1, .13, .16), 2), tower_mat('tower_c', (.7, .66, .58), (.08, .1, .12), 3)]
for k in range(12):
    bx = 230 + k * 22 + random.uniform(-6, 6); h = random.uniform(45, 120); yy = random.choice([random.uniform(-90, -30), random.uniform(15, 70), random.uniform(-25, 10)])
    box('tower', (bx, yy, 0), (bx + random.uniform(14, 24), yy + random.uniform(14, 24), h), TOWER_MATS[k % 3])

# ----------------------------------------------------------------------------- the protagonist (card for shadow only; picture composited from the engine)
CHAR_POS = Vector((3.1, -2.0, SW))
CHAR_H = 1.75
card_img = bpy.data.images.load(os.path.join(HERE, 'char.png'))
cm = bpy.data.materials.new('char_card'); cm.use_nodes = True; cm.blend_method = 'CLIP' if hasattr(cm, 'blend_method') else None
cn = cm.node_tree.nodes; cl = cm.node_tree.links
it = cn.new('ShaderNodeTexImage'); it.image = card_img
tr = cn.new('ShaderNodeBsdfTransparent'); mx = cn.new('ShaderNodeMixShader')
cl.new(it.outputs['Alpha'], mx.inputs[0]); cl.new(tr.outputs[0], mx.inputs[1]); cl.new(cn['Principled BSDF'].outputs[0], mx.inputs[2])
cn['Principled BSDF'].inputs['Base Color'].default_value = (.5, .5, .5, 1)
cl.new(mx.outputs[0], cn['Material Output'].inputs['Surface'])

# ----------------------------------------------------------------------------- camera
cam_d = bpy.data.cameras.new('cam'); cam_d.lens = 30; cam_d.sensor_fit = 'VERTICAL'; cam_d.sensor_height = 24 * 16 / 9 * .75
cam = bpy.data.objects.new('cam', cam_d); COL.objects.link(cam); sc.camera = cam
cam.location = Vector((-1.6, -3.05, 1.42))
look = Vector((9.0, -2.2, 2.35))
if os.environ.get('DIAG'):
    cam.location = Vector(json.loads(os.environ['DIAG'])[0]); look = Vector(json.loads(os.environ['DIAG'])[1])
cam.rotation_euler = (look - cam.location).to_track_quat('-Z', 'Y').to_euler()
cam_d.dof.use_dof = True; cam_d.dof.focus_distance = (CHAR_POS - cam.location).length; cam_d.dof.aperture_fstop = 4.0

# card faces the camera horizontally
cw = 1.4
card = plane('char_card', [(-cw / 2, 0, 0), (cw / 2, 0, 0), (cw / 2, 0, cw * 16 / 9), (-cw / 2, 0, cw * 16 / 9)], cm)
uv = card.data.uv_layers.new();
for li, (uu, vv) in enumerate([(0, 0), (1, 0), (1, 1), (0, 1)]): uv.data[li].uv = (uu, vv)
card.visible_camera = False; card.visible_glossy = True; card.visible_diffuse = False
# scale card so the drawn figure (foot→top in char.json) spans CHAR_H metres
cj = json.load(open(os.path.join(HERE, 'char.json')))
px_per_m = (cj['foot'][1] - cj['top'][1]) / 1.75
img_h_m = 1920 / px_per_m
card.scale = (img_h_m / (cw * 16 / 9), 1, img_h_m / (cw * 16 / 9))
foot_from_bottom = (1920 - cj['foot'][1]) / px_per_m
dirc = Vector((cam.location.x - CHAR_POS.x, cam.location.y - CHAR_POS.y, 0)).normalized()
card.rotation_euler = (0, 0, math.atan2(dirc.y, dirc.x) - math.pi / 2)
card.location = CHAR_POS + Vector((0, 0, -foot_from_bottom))

# ----------------------------------------------------------------------------- lighting: morning sun + sky dome
world = bpy.data.worlds.new('sky'); sc.world = world; world.use_nodes = True
wn = world.node_tree.nodes; wl = world.node_tree.links
env = wn.new('ShaderNodeTexEnvironment'); env.image = bpy.data.images.load(glob.glob(f'{A}/hdri/*.hdr')[0])
mpw = wn.new('ShaderNodeMapping'); tcw = wn.new('ShaderNodeTexCoord'); mpw.inputs['Rotation'].default_value = (0, 0, math.radians(200))
wl.new(tcw.outputs['Generated'], mpw.inputs[0]); wl.new(mpw.outputs[0], env.inputs[0])
wl.new(env.outputs[0], wn['Background'].inputs[0]); wn['Background'].inputs[1].default_value = 1.0
sun_d = bpy.data.lights.new('sun', 'SUN'); sun_d.energy = 4.2; sun_d.angle = math.radians(.9); sun_d.color = (1.0, .86, .68)
sun = bpy.data.objects.new('sun', sun_d); COL.objects.link(sun)
# low morning sun from across the street and slightly behind camera-right: rakes the facades, long shadows on the sidewalk
_el, _az = math.radians(27), math.radians(29)
sun.rotation_euler = Vector((math.cos(_el) * math.cos(_az), math.cos(_el) * math.sin(_az), -math.sin(_el))).to_track_quat('-Z', 'Y').to_euler()

# ----------------------------------------------------------------------------- render settings
sc.render.engine = 'CYCLES'
sc.cycles.device = 'CPU'
sc.cycles.samples = 64 if PREVIEW else 512
sc.cycles.use_denoising = True
sc.cycles.max_bounces = 8; sc.cycles.glossy_bounces = 4; sc.cycles.transmission_bounces = 8; sc.cycles.transparent_max_bounces = 16
sc.cycles.caustics_reflective = False; sc.cycles.caustics_refractive = False
sc.cycles.blur_glossy = 1.0
sc.render.resolution_x = 1080; sc.render.resolution_y = 1920
sc.render.resolution_percentage = 50 if PREVIEW else 100
sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'
sc.view_settings.exposure = 0.0
sc.render.film_transparent = False
vl = sc.view_layers[0]; vl.use_pass_mist = True; vl.use_pass_z = True
sc.world.mist_settings.start = 12; sc.world.mist_settings.depth = 110; sc.world.mist_settings.falloff = 'QUADRATIC'
sc.render.image_settings.file_format = 'OPEN_EXR_MULTILAYER' if OUT.endswith('.exr') else 'PNG'
sc.render.filepath = OUT
# record where the character lands in the frame (for compositing the engine-drawn figure)
from bpy_extras.object_utils import world_to_camera_view
bpy.context.view_layer.update()
def px(p):
    v = world_to_camera_view(sc, cam, Vector(p)); return [v.x * 1080, (1 - v.y) * 1920]
json.dump({'foot': px(CHAR_POS), 'head': px(CHAR_POS + Vector((0, 0, CHAR_H)))}, open(os.path.join(HERE, 'char_place.json'), 'w'))
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, 'street.blend'))
bpy.ops.render.render(write_still=False)
rr = bpy.data.images['Render Result']
sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_depth = '16'
rr.save_render(filepath=OUT, scene=sc)
sc.render.image_settings.media_type = 'MULTI_LAYER_IMAGE'; sc.render.image_settings.file_format = 'OPEN_EXR_MULTILAYER'; sc.render.image_settings.color_depth = '32'
rr.save_render(filepath=OUT.replace('.png', '_passes.exr'), scene=sc)
print('RENDERED', OUT)
