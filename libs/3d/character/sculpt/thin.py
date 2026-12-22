"""
Fewer triangles where a surface is flat: edges collapsed, cheapest first, with
the error quadrics of Garland and Heckbert. Every round collapses many edges at
once, never two that touch the same triangles.
"""
import numpy as np
from scipy import sparse


def _cross(v, f):
    return np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]])


def _quadrics(v, f):
    c = _cross(v, f)
    area = np.linalg.norm(c, axis=1)
    n = c / np.maximum(area, 1e-12)[:, None]
    p = np.concatenate([n, -np.einsum("ij,ij->i", n, v[f[:, 0]])[:, None]], 1)
    q = np.einsum("ij,ik->ijk", p, p) * area[:, None, None]
    out = np.zeros((len(v), 4, 4))
    for k in range(3):
        np.add.at(out, f[:, k], q)
    return out


def _spread(n, e, value, start):
    """The least value of the edges round each vertex."""
    out = np.full(n, start)
    np.minimum.at(out, e[:, 0], value)
    np.minimum.at(out, e[:, 1], value)
    return out


def thin(v, f, target):
    """The mesh with about `target` triangles."""
    v, f = v.astype(float).copy(), f.astype(int).copy()
    Q = _quadrics(v, f)
    stuck = np.zeros(len(v))  # vertices whose collapse failed: tried later
    for _ in range(200):
        n, left = len(v), len(f) - target
        if left <= 0:
            break
        e = np.unique(np.sort(np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]), 1), axis=0)
        a, b = e[:, 0], e[:, 1]
        # the best place of the merged vertex, or the middle when it runs away
        q = Q[a] + Q[b]
        mid = (v[a] + v[b]) / 2
        size = np.linalg.norm(v[a] - v[b], axis=1)
        A = q[:, :3, :3] + np.eye(3) * (1e-3 * np.trace(q[:, :3, :3], axis1=1, axis2=2) + 1e-12)[:, None, None]
        rhs = -(q[:, :3, 3] + np.einsum("ijk,ik->ij", q[:, :3, :3], mid))
        step = np.linalg.solve(A, rhs[..., None])[..., 0]
        far = np.linalg.norm(step, axis=1) > size
        step[far] = 0
        p = mid + step
        h = np.concatenate([p, np.ones((len(p), 1))], 1)
        cost = np.abs(np.einsum("ij,ijk,ik->i", h, q, h)) + 1e-5 * size**3
        cost = cost * 4.0 ** (stuck[a] + stuck[b]) + 1e-9 * (stuck[a] + stuck[b])
        # a collapse keeps a closed surface only if its ends share two neighbours
        G = sparse.coo_matrix((np.ones(2 * len(e)), (np.r_[a, b], np.r_[b, a])), shape=(n, n)).tocsr()
        shared = np.asarray((G @ G)[a, b]).ravel()
        cost[shared != 2] = np.inf
        rank = np.empty(len(e))
        rank[np.argsort(cost, kind="stable")] = np.arange(len(e))
        rank[~np.isfinite(cost)] = np.inf
        near = _spread(n, e, rank, np.inf)
        ring = near.copy()
        np.minimum.at(ring, a, near[b])
        np.minimum.at(ring, b, near[a])
        pick = np.isfinite(rank) & (rank <= ring[a]) & (rank <= ring[b])
        # not the dearest ones while cheap ones are left for later rounds
        pick &= rank <= max(np.quantile(rank[np.isfinite(rank)], 0.6), left / 2)
        ids = np.flatnonzero(pick)
        ids = ids[np.argsort(rank[ids])][: max(1, left // 2)]
        while True:  # drops the collapses that turn a triangle over
            to = np.arange(n)
            to[b[ids]] = a[ids]
            w = v.copy()
            w[a[ids]] = p[ids]
            g = to[f]
            live = (g[:, 0] != g[:, 1]) & (g[:, 1] != g[:, 2]) & (g[:, 2] != g[:, 0])
            old, new = _cross(v, f), _cross(w, g)
            limit = 0.25 * np.linalg.norm(old, axis=1) * np.linalg.norm(new, axis=1)
            bad = live & (np.einsum("ij,ij->i", old, new) < limit)
            if not bad.any():
                break
            hit = np.zeros(n, bool)
            hit[g[bad].ravel()] = True
            out = hit[a[ids]]
            stuck[a[ids[out]]] += 1
            stuck[b[ids[out]]] += 1
            ids = ids[~out]
        if not len(ids):
            if stuck.max() > 12:
                break
            continue
        Q[a[ids]] += Q[b[ids]]
        v, f = w, g[live]
        used, f = np.unique(f, return_inverse=True)
        f = f.reshape(-1, 3)
        v, Q, stuck = v[used], Q[used], stuck[used]
    return v, f
