import json, math, sys, os
import numpy as np, trimesh
from PIL import Image, ImageDraw, ImageFont

REPO, OUT = sys.argv[1], sys.argv[2]
os.makedirs(OUT, exist_ok=True)
d = json.load(open(f'{REPO}/apps/juru-marble/shared/board-data.json'))
hill, pond = d['decor']['hill'], d['decor']['pond']
HC, HR, HH = hill['center'], hill['radius'], hill['height']
R_OUT, R_IN = 95.0, 78.0

def groundY(x, z):
    dd = math.hypot(x - HC[0], z - HC[2]) / HR
    return HH * math.sqrt(1 - dd * dd) * 0.92 if dd < 1 else 0.0

def col(h, a=255):
    h = h.lstrip('#'); return [int(h[i:i+2], 16) for i in (0, 2, 4)] + [a]

scene = trimesh.Scene()
def add(name, mesh, color):
    mesh.visual.vertex_colors = np.tile(col(color), (len(mesh.vertices), 1))
    scene.add_geometry(mesh, node_name=name, geom_name=name)

# 1) target surface = what the game's groundY() returns (props/paths sit on it)
rings = list(np.linspace(0, R_OUT, 120))
seg = 160
verts = [[0, groundY(0, 0), 0]]
for r in rings[1:]:
    for k in range(seg):
        a = 2 * math.pi * k / seg; x, z = r * math.cos(a), r * math.sin(a)
        verts.append([x, groundY(x, z), z])
faces = []
for k in range(seg): faces.append([0, 1 + (k + 1) % seg, 1 + k])
for i in range(len(rings) - 2):
    b0, b1 = 1 + i * seg, 1 + (i + 1) * seg
    for k in range(seg):
        k1 = (k + 1) % seg
        faces += [[b0 + k, b0 + k1, b1 + k], [b0 + k1, b1 + k1, b1 + k]]
add('GUIDE_TargetSurface_groundY', trimesh.Trimesh(np.array(verts), np.array(faces)), '#ACCF8C')

# hill exact dome (denser), for shrinkwrap/check
dome = trimesh.creation.uv_sphere(radius=1, count=[48, 48])
v = dome.vertices.copy(); v = v[:, [0, 2, 1]]
keep = v[:, 1] >= -1e-6
dome = trimesh.Trimesh(np.c_[v[:, 0] * HR + HC[0], np.clip(v[:, 1], 0, None) * HH * 0.92 + 0.002, v[:, 2] * HR + HC[2]], dome.faces)
add('GUIDE_Hill_groundY_dome_r15_h4.6', dome, '#9CC77E')

def ring(name, cx, cz, r, color, y=0.05, w=0.3):
    m = trimesh.creation.annulus(r_min=r - w / 2, r_max=r + w / 2, height=0.06, sections=128)
    m.apply_transform(trimesh.transformations.rotation_matrix(-math.pi / 2, [1, 0, 0]))
    m.apply_translation([cx, y, cz]); add(name, m, color)
ring('GUIDE_EdgeOuter_r95', 0, 0, R_OUT, '#FF5555', w=0.8)
ring('GUIDE_VillageArea_r78', 0, 0, R_IN, '#FFAA33', w=0.6)
ring('GUIDE_HillFoot_r15', HC[0], HC[2], HR, '#AA55FF', w=0.4)
ring('GUIDE_HillToeLimit_r17', HC[0], HC[2], HR + 2, '#AA55FF', w=0.2)
ring('GUIDE_Pond_r7.5_keepFlat', pond['center'][0], pond['center'][2], pond['radius'] + 1.1, '#33AAFF', w=0.4)

# board nodes and path segments (terrain must stay under these)
nodes = {n['id']: n for n in d['nodes']}
rc = {'main': '#FFFFFF', 'market': '#FFD24D', 'secret': '#6BE36B', 'stairs': '#FF7AC8', 'pond': '#4DC3FF'}
for n in d['nodes']:
    x, y, z = n['pos']
    m = trimesh.creation.cylinder(radius=1.0, height=0.15, sections=20)
    m.apply_transform(trimesh.transformations.rotation_matrix(-math.pi / 2, [1, 0, 0]))
    m.apply_translation([x, y + 0.075, z]); add(f"NODE_{n['id']:02d}_{n['route']}", m, rc.get(n['route'], '#FFFFFF'))
    for to in n['next']:
        p, q = np.array(n['pos'], float), np.array(nodes[to]['pos'], float)
        L = np.linalg.norm(q - p)
        b = trimesh.creation.box(extents=[1.9 if n['route'] != 'secret' else 1.3, 0.08, L])
        dirv = (q - p) / L
        yaw = math.atan2(dirv[0], dirv[2]); pitch = -math.asin(dirv[1])
        T = trimesh.transformations.euler_matrix(pitch, yaw, 0, 'ryxz')
        b.apply_transform(T); b.apply_translation((p + q) / 2 + [0, 0.04, 0])
        add(f"PATH_{n['id']:02d}-{to:02d}", b, '#E9D9B3')
for zk, z in d['zones'].items():
    m = trimesh.creation.cone(radius=0.8, height=3)
    m.apply_transform(trimesh.transformations.rotation_matrix(-math.pi / 2, [1, 0, 0]))
    m.apply_translation(z['center']); add(f'ZONE_{zk}', m, '#FF3B3B')
# axes: +X red, +Y green, +Z blue (glTF Y-up, 1 unit = 1 game unit)
for ax, c in ((0, '#FF0000'), (1, '#00FF00'), (2, '#0000FF')):
    e = [0.3, 0.3, 0.3]; e[ax] = 10
    b = trimesh.creation.box(extents=e); t = [0, 0.2, 0]; t[ax] += 5; b.apply_translation(t)
    add(['AXIS_+X', 'AXIS_+Y_up', 'AXIS_+Z'][ax], b, c)
scene.export(f'{OUT}/Terrain_Alignment_Guide.glb')

# spec json
spec = {
  'units': '1 unit = 1 game unit (glTF Y-up, right-handed; same axes as apps/juru-marble world)',
  'groundY': 'y = height*0.92*sqrt(1-d^2) if d<1 else 0, d = dist(x,z to hill.center)/hill.radius  (client/js/world.js World.groundY)',
  'ground': {'outerRadius': R_OUT, 'villageRadius': R_IN, 'topY': 0.0, 'edgeLipBottomY': -1.2},
  'hill': hill, 'pond_keep_flat': {'center': pond['center'], 'radius': pond['radius'] + 1.1},
  'tolerances': {'flat_area_abs_y': 0.08, 'hill_inside_r15_abs_y': 0.15, 'hill_toe_r15_to_r17_max_y': 0.25,
                  'node_rule': 'within 1.2 of any node center terrain y must be <= max(groundY, node.y) + 0.02 (never rise above the current ground under tiles/paths)'},
  'nodes': [{'id': n['id'], 'pos': n['pos'], 'route': n['route'], 'zone': n['zone']} for n in d['nodes']],
  'zones': d['zones'],
}
json.dump(spec, open(f'{OUT}/terrain_spec.json', 'w'), ensure_ascii=False, indent=1)

# top-down map
S, PAD = 2048, 40; sc = (S - 2 * PAD) / (2 * R_OUT)
P = lambda x, z: (S / 2 + x * sc, S / 2 + z * sc)  # +X right, +Z down (top view, looking -Y)
im = Image.new('RGB', (S, S), '#F4EFE4'); g = ImageDraw.Draw(im)
fnt = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 26) if os.path.exists('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf') else ImageFont.load_default()
def circ(cx, cz, r, **kw):
    x0, y0 = P(cx - r, cz - r); x1, y1 = P(cx + r, cz + r); g.ellipse([x0, y0, x1, y1], **kw)
circ(0, 0, R_OUT, fill='#C9DDB6', outline='#B04040', width=4)
circ(0, 0, R_IN, fill='#D6E6C4', outline='#D08020', width=3)
for i in range(-90, 91, 10):
    g.line([P(i, -R_OUT), P(i, R_OUT)], fill='#BFC8B0' if i else '#888', width=1 if i else 2)
    g.line([P(-R_OUT, i), P(R_OUT, i)], fill='#BFC8B0' if i else '#888', width=1 if i else 2)
for t in range(10, 0, -1):
    rr = HR * t / 10; circ(HC[0], HC[2], rr, fill=(150 + t * 4, 190 - t * 3, 120 + t * 2))
circ(HC[0], HC[2], HR + 2, outline='#8040C0', width=2)
circ(pond['center'][0], pond['center'][2], pond['radius'] + 1.1, fill='#E9D9B3')
circ(pond['center'][0], pond['center'][2], pond['radius'], fill='#9CCFE8')
for n in d['nodes']:
    for to in n['next']:
        g.line([P(n['pos'][0], n['pos'][2]), P(nodes[to]['pos'][0], nodes[to]['pos'][2])], fill=rc.get(n['route'], '#fff') if n['route'] != 'main' else '#8B6A4A', width=int(1.9 * sc))
for n in d['nodes']:
    x, y, z = n['pos']; cx, cy = P(x, z); r = 1.0 * sc
    g.ellipse([cx - r, cy - r, cx + r, cy + r], fill='#FFFDF6', outline='#333', width=2)
    g.text((cx + r + 2, cy - 14), f"{n['id']}", fill='#222', font=fnt)
for zk, z in d['zones'].items():
    cx, cy = P(z['center'][0], z['center'][2]); g.text((cx - 10, cy - 20), zk, fill='#C02020', font=fnt)
g.text((PAD, PAD), 'JuruMarble terrain top view  |  +X right, +Z down  |  grid 10u  |  ground r95 (red), village r78 (orange)', fill='#222', font=fnt)
g.text((PAD, PAD + 34), f'hill center ({HC[0]}, {HC[2]}) r{HR} peak y{HH*0.92:.2f}, toe limit r{HR+2} (purple)  |  pond r{pond["radius"]} keep flat r{pond["radius"]+1.1}', fill='#222', font=fnt)
im.save(f'{OUT}/terrain_topview_map.png')
print('ok', len(scene.geometry))
