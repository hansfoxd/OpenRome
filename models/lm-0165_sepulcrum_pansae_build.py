"""lm-0165 Sepulcrum Pansae: the burial plot of the consul Gaius Vibius Pansa, the neighbour of lm-0164.

    blender --background --factory-startup --python models/lm-0165_sepulcrum_pansae_build.py

Builds lm-0165_sepulcrum_pansae_L0 and _L1 in collection `export`, saves the .blend and exports the .glb.
Origin: the middle of the plot on the ground (Z = 0). +Y is the side on the lane along the Euripus, with the slab that names him.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.getcwd())
import importlib
import lm_common as C
import lm_campus_common as K
import lm_cella as cella
import lm_court_common as Q
from lm_common import Sink, Turned
A = importlib.import_module('lm-0164_sepulcrum_hirtii_build')          # the same plot

NAME = 'lm-0165_sepulcrum_pansae'
R0, STONE, EARTH = A.R0, A.STONE, A.EARTH


def build_L0():
    s = Sink()
    A.plot(s, ((2, 2), (0, 2)))
    K.revolve(s, [(0, -0.6), (2.3, -0.6), (2.25, 0.12), (1.4, 0.7), (0.5, 0.98), (0, 1.0)], EARTH, sides=14)
    cella.box(s, -1.0, 1.0, R0 - 0.3, R0 + 0.1, 0.72, 1.86, STONE)         # his slab in the front, 1.25 by 0.65 m, in its frame
    cella.box(s, -0.72, 0.72, R0 - 0.3, R0 + 0.14, 0.86, 1.72, STONE)
    return s


def build_L1():
    return A.build_L1()


if __name__ == '__main__':
    C.run(NAME, {NAME + '_L0': build_L0(), NAME + '_L1': build_L1()}, C.here_of(__file__ if '__file__' in globals() else '.'),
          budget={NAME + '_L0': 2500, NAME + '_L1': 200})
