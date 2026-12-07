#!/usr/bin/env python3
# Copyright 2026 Specs Inc.
# SPDX-License-Identifier: Apache-2.0
"""
Deterministic code-authored emissive-sphere GLB writer for the glowing-orb meshes.

The orbs are featureless ~10cm balls of light whose pulse/brighten is script-driven
at runtime; the *base* emissive hue is a property of the asset, so it is baked here
into a KHR emissive material (baseColor + emissiveFactor + KHR_materials_emissive_strength).

Authored in METERS (glTF is meters; Lens Studio imports at 100x, so --size-cm/100 is
the raw extent). Writes POSITION + NORMAL + indices and a single emissive material.
Already faces -Z trivially (a sphere is rotation-symmetric) and is stamped canonical via
normalize_glb.js afterward. Grounded: min-Y = 0 so a placed orb rests on a surface.

Usage:
  gen-orb-glb.py --out <abs path> --size-cm SX,SY,SZ --rgb R,G,B [--seg 32] [--emissive-strength 4.0]
Prints one JSON line.
"""
import argparse, json, math, os, struct, sys

CM_PER_M = 100.0


def sphere(r, cy, seg):
    v, n, f = [], [], []
    rings = seg // 2
    w = seg + 1
    for i in range(rings + 1):
        theta = math.pi * i / rings
        st, ct = math.sin(theta), math.cos(theta)
        for j in range(seg + 1):
            phi = 2 * math.pi * j / seg
            nx, ny, nz = st * math.cos(phi), ct, st * math.sin(phi)
            v.append((r * nx, cy + r * ny, r * nz))
            n.append((nx, ny, nz))
    for i in range(rings):
        for j in range(seg):
            a = i * w + j
            f.append((a, a + 1, a + w))
            f.append((a + 1, a + w + 1, a + w))
    return v, n, f


def write_glb(out, v, n, f, rgb, estr):
    pos = b"".join(struct.pack("<3f", *p) for p in v)
    nrm = b"".join(struct.pack("<3f", *p) for p in n)
    flat = [i for tri in f for i in tri]
    idx = b"".join(struct.pack("<H", i) for i in flat)

    def pad4(b):
        return b + b"\x00" * (-len(b) % 4)

    pos, nrm = pad4(pos), pad4(nrm)
    pos_off = 0
    nrm_off = len(pos)
    idx_off = nrm_off + len(nrm)
    bin_chunk = pos + nrm + pad4(idx)
    xs = [p[0] for p in v]; ys = [p[1] for p in v]; zs = [p[2] for p in v]
    r, g, b = rgb
    gltf = {
        "asset": {"version": "2.0", "generator": "ls-clad gen-orb-glb (emissive sphere, meters)"},
        "extensionsUsed": ["KHR_materials_emissive_strength"],
        "scenes": [{"nodes": [0]}],
        "nodes": [{"name": "geometry_0", "mesh": 0}],
        "materials": [{
            "name": "OrbEmissive",
            "pbrMetallicRoughness": {
                "baseColorFactor": [r, g, b, 1.0],
                "metallicFactor": 0.0,
                "roughnessFactor": 1.0,
            },
            "emissiveFactor": [r, g, b],
            "extensions": {"KHR_materials_emissive_strength": {"emissiveStrength": estr}},
        }],
        "meshes": [{"primitives": [{
            "attributes": {"POSITION": 0, "NORMAL": 1},
            "indices": 2,
            "material": 0,
        }]}],
        "buffers": [{"byteLength": len(bin_chunk)}],
        "bufferViews": [
            {"buffer": 0, "byteOffset": pos_off, "byteLength": len(pos), "target": 34962},
            {"buffer": 0, "byteOffset": nrm_off, "byteLength": len(nrm), "target": 34962},
            {"buffer": 0, "byteOffset": idx_off, "byteLength": len(idx), "target": 34963},
        ],
        "accessors": [
            {"bufferView": 0, "componentType": 5126, "count": len(v), "type": "VEC3",
             "min": [min(xs), min(ys), min(zs)], "max": [max(xs), max(ys), max(zs)]},
            {"bufferView": 1, "componentType": 5126, "count": len(n), "type": "VEC3"},
            {"bufferView": 2, "componentType": 5123, "count": len(flat), "type": "SCALAR"},
        ],
    }
    js = json.dumps(gltf, separators=(",", ":")).encode("utf-8")
    js = js + b" " * (-len(js) % 4)
    total = 12 + 8 + len(js) + 8 + len(bin_chunk)
    with open(out, "wb") as fp:
        fp.write(struct.pack("<III", 0x46546C67, 2, total))
        fp.write(struct.pack("<II", len(js), 0x4E4F534A)); fp.write(js)
        fp.write(struct.pack("<II", len(bin_chunk), 0x004E4942)); fp.write(bin_chunk)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", required=True)
    ap.add_argument("--size-cm", required=True)
    ap.add_argument("--rgb", required=True, help="R,G,B in 0..1")
    ap.add_argument("--seg", type=int, default=32)
    ap.add_argument("--emissive-strength", type=float, default=4.0)
    a = ap.parse_args()
    cm = [float(x) for x in a.size_cm.split(",")]
    if len(cm) != 3 or any(d <= 0 for d in cm):
        print("--size-cm must be three positive numbers", file=sys.stderr); sys.exit(2)
    rgb = [float(x) for x in a.rgb.split(",")]
    if len(rgb) != 3:
        print("--rgb must be R,G,B", file=sys.stderr); sys.exit(2)
    r = min(d / CM_PER_M for d in cm) / 2.0
    cy = r  # grounded: center one radius above floor -> min-Y = 0
    v, n, f = sphere(r, cy, a.seg)
    os.makedirs(os.path.dirname(a.out), exist_ok=True)
    write_glb(a.out, v, n, f, rgb, a.emissive_strength)
    print(json.dumps({"out": a.out, "aabb_cm": cm, "rgb": rgb,
                      "emissive_strength": a.emissive_strength, "grounded": True,
                      "bytes": os.path.getsize(a.out)}))


if __name__ == "__main__":
    main()
