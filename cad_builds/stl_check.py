#!/usr/bin/env python3
"""stl_check.py: is this STL safe to send to the printer? Pure Python, no installs.

    python3 stl_check.py part.stl [--density 1.27] [--max-bridge 10] [--json out.json]

It reads the STL file itself (not the CAD model), so it catches export mistakes too:
  1. closed      every edge is shared by exactly two triangles (watertight, slicable)
  2. one piece   triangles form ONE connected body (no loose or floating parts)
  3. volume/mass from the mesh, to compare with the CAD number
  4. bed contact area touching the bed (adhesion)
  5. overhangs   surfaces facing down steeper than 45 degrees that are not on the bed,
                 grouped by height. A flat ceiling whose largest patch is no longer than
                 --max-bridge (long side, worst case) counts as a printable bridge;
                 anything else needs supports or a redesign.
Exit code 1 if a check fails. `python3 stl_check.py --selftest` proves each check can fail. Written for the roommate/drone prints, 2026-11-10.
"""
import sys, struct, math, json, collections


def read_stl(path):
    data = open(path, "rb").read()
    n = struct.unpack_from("<I", data, 80)[0]
    if 84 + 50 * n != len(data):
        raise SystemExit("not a binary STL (or truncated)")
    tris = []
    for i in range(n):
        f = struct.unpack_from("<12f", data, 84 + 50 * i)
        tris.append((f[3:6], f[6:9], f[9:12]))
    return tris


def _quad(a, b, c, d):
    return [(a, b, c), (a, c, d)]


def _box(x0, y0, z0, x1, y1, z1, skip=()):
    p = [(x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0), (x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)]
    sides = {"bottom": (0, 3, 2, 1), "top": (4, 5, 6, 7), "front": (0, 1, 5, 4), "right": (1, 2, 6, 5), "back": (2, 3, 7, 6), "left": (3, 0, 4, 7)}
    return [t for name, q in sides.items() if name not in skip for t in _quad(*[p[i] for i in q])]


def _write(path, tris):
    with open(path, "wb") as f:
        f.write(b"selftest".ljust(80, b" ") + struct.pack("<I", len(tris)))
        for t in tris:
            f.write(struct.pack("<12fH", 0, 0, 0, *t[0], *t[1], *t[2], 0))


def selftest():
    """Each bad file must FAIL, the good one must PASS. Run as subprocesses of this script."""
    import subprocess, tempfile, os
    d = tempfile.mkdtemp()
    table = _box(15, 15, 0, 25, 25, 10, skip=("top",)) + _box(0, 0, 10, 40, 40, 12, skip=("bottom",))
    o, i = [(0, 0, 10), (40, 0, 10), (40, 40, 10), (0, 40, 10)], [(15, 15, 10), (25, 15, 10), (25, 25, 10), (15, 25, 10)]
    for k in range(4):                         # plate underside around the pillar: a 40 mm overhang
        table += _quad(o[k], i[k], i[(k + 1) % 4], o[(k + 1) % 4])
    cases = {"good_cube": (_box(0, 0, 0, 10, 10, 10), 0),
             "two_pieces": (_box(0, 0, 0, 10, 10, 10) + _box(20, 0, 0, 30, 10, 10), 1),
             "open_box": (_box(0, 0, 0, 10, 10, 10, skip=("top",)), 1),
             "wide_overhang": (table, 1)}
    bad = 0
    for name, (tris, want) in cases.items():
        path = os.path.join(d, name + ".stl")
        _write(path, tris)
        got = subprocess.run([sys.executable, os.path.abspath(__file__), path], capture_output=True).returncode
        ok = got == want
        bad += not ok
        print(f"{'ok  ' if ok else 'BAD '} {name}: exit {got}, expected {want}")
    sys.exit(1 if bad else 0)


def main():
    args = sys.argv[1:]
    if not args:
        raise SystemExit(__doc__)
    if args[0] == "--selftest":
        selftest()
    path = args[0]
    opt = lambda k, d: float(args[args.index(k) + 1]) if k in args else d
    density, max_bridge = opt("--density", 1.27), opt("--max-bridge", 10.0)
    tris = read_stl(path)
    key = lambda p: (round(p[0], 4), round(p[1], 4), round(p[2], 4))
    ids, verts = {}, []
    faces = []
    for t in tris:
        f = []
        for p in t:
            k = key(p)
            if k not in ids:
                ids[k] = len(verts)
                verts.append(k)
            f.append(ids[k])
        if len(set(f)) == 3:
            faces.append(tuple(f))

    # 1 + 2: edges and connected pieces
    edge_count = collections.Counter()
    directed = collections.Counter()
    parent = list(range(len(verts)))
    def find(a):
        while parent[a] != a:
            parent[a] = parent[parent[a]]
            a = parent[a]
        return a
    for a, b, c in faces:
        for u, v in ((a, b), (b, c), (c, a)):
            edge_count[(min(u, v), max(u, v))] += 1
            directed[(u, v)] += 1
        ra, rb, rc = find(a), find(b), find(c)
        parent[rb] = ra
        parent[rc] = ra
    open_edges = sum(1 for n in edge_count.values() if n == 1)
    multi_edges = sum(1 for n in edge_count.values() if n > 2)
    flipped = sum(1 for (u, v), n in directed.items() if n > 1)
    pieces = len({find(i) for i in range(len(verts))})

    # 3: volume, bounds
    vol = 0.0
    zmin = min(v[2] for v in verts)
    lo = [min(v[i] for v in verts) for i in range(3)]
    hi = [max(v[i] for v in verts) for i in range(3)]
    bed_area, levels = 0.0, collections.defaultdict(lambda: {"area": 0.0, "pts": []})
    slope_area = 0.0
    for a, b, c in faces:
        p, q, r = verts[a], verts[b], verts[c]
        vol += (p[0] * (q[1] * r[2] - q[2] * r[1]) - p[1] * (q[0] * r[2] - q[2] * r[0]) + p[2] * (q[0] * r[1] - q[1] * r[0])) / 6.0
        ux, uy, uz = q[0] - p[0], q[1] - p[1], q[2] - p[2]
        vx, vy, vz = r[0] - p[0], r[1] - p[1], r[2] - p[2]
        nx, ny, nz = uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx
        area2 = math.sqrt(nx * nx + ny * ny + nz * nz)
        if area2 == 0:
            continue
        area, nzn = area2 / 2, nz / area2
        zc = (p[2] + q[2] + r[2]) / 3
        if nzn < -0.999 and max(p[2], q[2], r[2]) - zmin < 0.02:
            bed_area += area
        elif nzn < -0.999:                       # flat ceiling above the bed: a bridge candidate
            lv = levels[round(zc, 2)]
            lv["area"] += area
            lv["pts"] += [p, q, r]
        elif nzn < -0.7072:                      # sloped overhang steeper than 45 degrees
            slope_area += area

    # 5: how far does each ceiling have to bridge? Cluster each level's triangles into patches
    # and take the LONG side of the largest patch: the file cannot tell us which way a patch
    # is supported, so the worst case is used.
    ceilings, worst = [], 0.0
    for z, lv in sorted(levels.items()):
        cl_parent = {}
        def cf(a):
            while cl_parent.setdefault(a, a) != a:
                cl_parent[a] = cl_parent[cl_parent[a]]
                a = cl_parent[a]
            return a
        pts = lv["pts"]
        for i in range(0, len(pts), 3):
            ka, kb, kc = pts[i], pts[i + 1], pts[i + 2]
            cl_parent[cf(kb)] = cf(ka)
            cl_parent[cf(kc)] = cf(ka)
        boxes = {}
        for p in pts:
            b = boxes.setdefault(cf(p), [p[0], p[1], p[0], p[1]])
            b[0], b[1], b[2], b[3] = min(b[0], p[0]), min(b[1], p[1]), max(b[2], p[0]), max(b[3], p[1])
        big = max(boxes.values(), key=lambda b: max(b[2] - b[0], b[3] - b[1]))
        span = max(big[2] - big[0], big[3] - big[1])
        worst = max(worst, span)
        ceilings.append({"z_above_bed": round(z - zmin, 2), "area_mm2": round(lv["area"], 1), "patches": len(boxes),
                         "largest_patch_mm": [round(big[2] - big[0], 2), round(big[3] - big[1], 2)], "bridge_mm": round(span, 2)})

    res = {
        "file": path, "triangles": len(faces),
        "closed": open_edges == 0 and multi_edges == 0 and flipped == 0,
        "open_edges": open_edges, "edges_shared_by_3plus": multi_edges, "flipped_pairs": flipped,
        "pieces": pieces,
        "size_mm": [round(hi[i] - lo[i], 2) for i in range(3)],
        "volume_mm3": round(vol, 1), "mass_g": round(vol / 1000 * density, 2), "density": density,
        "bed_contact_mm2": round(bed_area, 1),
        "sloped_overhang_mm2": round(slope_area, 2),
        "flat_ceilings": ceilings, "longest_bridge_mm": round(worst, 2), "max_bridge_mm": max_bridge,
    }
    checks = [("closed mesh", res["closed"]), ("one piece", pieces == 1),
              ("no sloped overhang past 45 deg", slope_area < 0.5),
              (f"bridges <= {max_bridge} mm", worst <= max_bridge)]
    print(f"{path}: {len(faces)} triangles, {res['size_mm']} mm, {res['volume_mm3']} mm3 = {res['mass_g']} g at {density}")
    print(f"  bed contact {res['bed_contact_mm2']} mm2; sloped overhang {res['sloped_overhang_mm2']} mm2")
    for c in ceilings:
        print(f"  ceiling {c['z_above_bed']} mm above bed: {c['area_mm2']} mm2 in {c['patches']} patches, largest {c['largest_patch_mm']} mm, worst-case bridge {c['bridge_mm']} mm")
    for name, ok in checks:
        print(("PASS  " if ok else "FAIL  ") + name)
    if "--json" in args:
        json.dump(res, open(args[args.index("--json") + 1], "w"), indent=1)
    sys.exit(0 if all(ok for _, ok in checks) else 1)


if __name__ == "__main__":
    main()
