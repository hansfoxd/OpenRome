"""The painter's eye and small vector helpers. Frame of the scene: x right, y away from the painter, z up, metres; the eye at (0, 0, EYE)."""
import numpy as np
W, H_, CX, CY, F, EYE = 1280, 726, 645.0, 388.0, 1050.0, 1.56 # the picture's size in px, the point straight ahead, the focal length in px, the eye's height
CAM = np.array([0, 0, EYE])
def norm(v): v = np.asarray(v, float); return v / max(np.linalg.norm(v), 1e-9)
def at_depth(px, py, d): return CAM + np.array([(px - CX) / F, 1.0, -(py - CY) / F]) * d
def project(p): p = np.atleast_2d(p); return np.stack([CX + F * p[:, 0] / p[:, 1], CY - F * (p[:, 2] - EYE) / p[:, 1]], 1)
