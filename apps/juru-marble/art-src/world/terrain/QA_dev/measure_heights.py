import sys, json, math, numpy as np, trimesh
glb, spec_p, out = sys.argv[1:4]
spec = json.load(open(spec_p))
m = trimesh.load(glb, force='mesh')
V, F = m.vertices, m.faces
hill = spec['hill']; HC, HR, HH = hill['center'], hill['radius'], hill['height']
pond = spec['pond_keep_flat']
def gY(x, z):
    d = np.hypot(x - HC[0], z - HC[2]) / HR
    return np.where(d < 1, HH * 0.92 * np.sqrt(np.clip(1 - d * d, 0, None)), 0.0)
# top surface height sampler: vectorized ray (downward) via trimesh intersector
ray = trimesh.ray.ray_triangle.RayMeshIntersector(m)
def H(x, z):
    o = np.c_[x, np.full_like(x, 50.0), z]; d = np.tile([0, -1, 0], (len(x), 1))
    loc, ri, _ = ray.intersects_location(o, d, multiple_hits=True)
    h = np.full(len(x), np.nan)
    for (p, i) in zip(loc, ri):
        if np.isnan(h[i]) or p[1] > h[i]: h[i] = p[1]
    return h
res = {'source': 'dev re-measure, raycast top surface, glTF coords (Y-up)'}
res['bbox_min'] = V.min(0).round(4).tolist(); res['bbox_max'] = V.max(0).round(4).tolist()
r = np.hypot(V[:, 0], V[:, 2]); res['max_vertex_radius_xz'] = round(float(r.max()), 4)
# grid
g = np.linspace(-95, 95, 381); X, Z = np.meshgrid(g, g); X, Z = X.ravel(), Z.ravel(); R = np.hypot(X, Z)
inside = R < 94.9; X, Z, R = X[inside], Z[inside], R[inside]
h = H(X, Z); ok = ~np.isnan(h); res['grid_samples'] = int(len(X)); res['grid_hits'] = int(ok.sum())
dh = np.hypot(X - HC[0], Z - HC[2])
target = gY(X, Z)
flat = ok & (dh > HR + 2) & (R < 92)
res['flat_area(r<92, outside hill r17)'] = {'n': int(flat.sum()), 'max_abs_y': round(float(np.abs(h[flat]).max()), 5), 'tol': spec['tolerances']['flat_area_abs_y']}
hm = ok & (dh < HR)
err = h[hm] - target[hm]
res['hill_inside_r15_vs_groundY'] = {'n': int(hm.sum()), 'max_abs_err': round(float(np.abs(err).max()), 4), 'mean_abs_err': round(float(np.abs(err).mean()), 4), 'p99_abs_err': round(float(np.percentile(np.abs(err), 99)), 4), 'tol': spec['tolerances']['hill_inside_r15_abs_y'],
   'worst_xz': [round(float(X[hm][np.argmax(np.abs(err))]), 2), round(float(Z[hm][np.argmax(np.abs(err))]), 2)], 'worst_d_over_r': round(float(dh[hm][np.argmax(np.abs(err))] / HR), 3)}
# interior hill (d<0.9) separately
hi = ok & (dh < HR * 0.9); e2 = h[hi] - target[hi]
res['hill_d<0.9_vs_groundY'] = {'max_abs_err': round(float(np.abs(e2).max()), 4)}
toe = ok & (dh >= HR) & (dh < HR + 2)
res['hill_toe_r15-17'] = {'n': int(toe.sum()), 'max_y': round(float(h[toe].max()), 4), 'tol_max_y': spec['tolerances']['hill_toe_r15_to_r17_max_y']}
pk = H(np.array([HC[0]]), np.array([HC[2]]))[0]; res['peak_y_at_hill_center'] = round(float(pk), 4)
pc = pond['center']; dp = np.hypot(X - pc[0], Z - pc[2]); pm = ok & (dp < pond['radius'])
res['pond_keep_flat_r8.6'] = {'n': int(pm.sum()), 'max_abs_y': round(float(np.abs(h[pm]).max()), 5)}
edge = ok & (R >= 92)
res['edge_r92-95'] = {'max_y': round(float(h[edge].max()), 4), 'min_y_sampled': round(float(h[edge].min()), 4)}
# radial profile of edge
prof = []
for rr in [90, 92, 93, 94, 94.5, 94.9]:
    a = np.linspace(0, 2 * np.pi, 72, endpoint=False); hh = H(rr * np.cos(a), rr * np.sin(a))
    prof.append([rr, round(float(np.nanmin(hh)), 3), round(float(np.nanmax(hh)), 3)])
res['edge_profile_[r,min_y,max_y]'] = prof
# node rule
nodes = []; worst = 0
for n in spec['nodes']:
    x, y, z = n['pos']
    a = np.linspace(0, 2 * np.pi, 24, endpoint=False); rs = [0, 0.4, 0.8, 1.2]
    px = np.concatenate([[x]] + [x + rr * np.cos(a) for rr in rs[1:]]); pz = np.concatenate([[z]] + [z + rr * np.sin(a) for rr in rs[1:]])
    hh = H(px, pz); lim = np.maximum(gY(px, pz), y) + 0.02
    exc = np.nanmax(hh - lim); worst = max(worst, exc)
    nodes.append({'id': n['id'], 'node_y': y, 'terrain_at_center': round(float(hh[0]), 4), 'max_excess_over_limit': round(float(exc), 4)})
res['node_rule'] = {'nodes': len(nodes), 'max_excess': round(float(worst), 4), 'violations': [n for n in nodes if n['max_excess_over_limit'] > 0]}
res['node_detail'] = nodes
# under-node gaps: terrain far below node (tile floating) — informational
res['nodes_terrain_below_node_y_by_>0.3'] = [n['id'] for n in nodes if n['node_y'] - n['terrain_at_center'] > 0.3]
# hill section X and Z through center vs target
sec = {}
for nm, (dx, dz) in {'X': (1, 0), 'Z': (0, 1)}.items():
    t = np.linspace(-18, 18, 37); px, pz = HC[0] + t * dx, HC[2] + t * dz
    sec[nm] = [[round(float(tt), 1), round(float(a), 3), round(float(b), 3)] for tt, a, b in zip(t, H(px, pz), gY(px, pz))]
res['hill_sections_[offset,terrain_y,groundY]'] = sec
json.dump(res, open(out, 'w'), indent=1)
print(json.dumps({k: v for k, v in res.items() if k not in ('node_detail', 'hill_sections_[offset,terrain_y,groundY]')}, indent=1))
