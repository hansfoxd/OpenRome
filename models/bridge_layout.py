"""Layout of an arched stone bridge (no Blender): spans, piers, abutments, deck line. Used by lm_bridges_build.py and
runnable alone to check a table row:  python3 models/bridge_layout.py

Frame of the model: +Y along the bridge (the end that faces `headingDeg`), +X across it, Z up, origin at the middle of the
bridge on the river bed (Z = 0 is the bed; the water surface is 3.0 above it). Heights in a row are metres above the bed.
Everything here is an estimate (grade C or D) except where a row's `src` says a number is from a source.
"""
import math

WATER = 3.0     # water surface above the bed in the plan (6.0 m on a bed of 3.0)
FILL = 0.9      # least masonry between an arch's crown and the road
ARCH_N = 10     # segments on an arch


def layout(P):
    """Returns dict: arches [(y0, y1, spring, rise)], piers [(y0, y1)], A (arch region length), T (total), deck(y) function."""
    spans, piers = P['spans'], P['piers']
    if not isinstance(piers, (list, tuple)):
        piers = [piers] * (len(spans) - 1)
    A = sum(spans) + sum(piers)
    y = -A / 2
    arches, pr = [], []
    for i, sp in enumerate(spans):
        rise = P['ratios'][i] * sp
        arches.append((y, y + sp, P['spring'], rise))
        y += sp
        if i < len(piers):
            pr.append((y, y + piers[i]))
            y += piers[i]
    crown = max(P['spring'] + a[3] for a in arches) + FILL
    crown = max(crown, P.get('deck_min', 0))
    g = P['grade']
    endN, endS = P['endN'], P['endS']
    # total length: the ramps run from the arch region to the ground at grade g, never shorter than `abut` each
    rN = max(P.get('abut', 3.0), (crown - endN) / g)
    rS = max(P.get('abut', 3.0), (crown - endS) / g)
    # a short bridge may leave a flat shoulder at the crown
    yN, yS = -A / 2 - rN, A / 2 + rS

    def deck(yy):
        lo = endN + g * (yy - yN) if yy < 0 else endS + g * (yS - yy)
        return min(crown, lo)
    return {'arches': arches, 'piers': pr, 'A': A, 'T': yS - yN, 'yN': yN, 'yS': yS, 'crown': crown, 'deck': deck}


def arch_pts(a):
    """Interior points of an arch outline from the left springing to the right (not including the springing points)."""
    y0, y1, spring, rise = a
    yc, half = (y0 + y1) / 2, (y1 - y0) / 2
    return [(yc - half * math.cos(math.pi * i / ARCH_N), spring + rise * math.sin(math.pi * i / ARCH_N)) for i in range(1, ARCH_N)]


def check(P):
    L = layout(P)
    bad = []
    for a in L['arches']:
        for (yy, zz) in arch_pts(a) + [(a[0], a[2]), (a[1], a[2])]:
            if L['deck'](yy) < zz + FILL - 1e-6:
                bad.append((round(yy, 1), round(zz, 2), round(L['deck'](yy), 2)))
    return L, bad


if __name__ == '__main__':
    import importlib.util, os
    spec = importlib.util.spec_from_file_location('tbl', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'bridge_table.py'))
    tbl = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(tbl)
    for key, P in tbl.BRIDGES.items():
        if P.get('kind') != 'arch':
            continue
        L, bad = check(P)
        print('%-8s T=%.1f A=%.1f crown=%.2f ends=%.1f/%.1f arches=%d %s' % (key, L['T'], L['A'], L['crown'], P['endN'], P['endS'], len(L['arches']), 'BAD ' + str(bad[:3]) if bad else 'ok'))
