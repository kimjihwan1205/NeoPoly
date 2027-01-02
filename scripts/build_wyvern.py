"""Wyvern in flight. The reference sheet is the unit system (right, forward, up).
Blender -b -t 3 --factory-startup --python-exit-code 1 -P scripts/build_wyvern.py -- --preview /tmp/wyvern --output public/models/wyvern/dragon.glb
"""
from pathlib import Path
from runpy import run_path

run_path(str(Path(__file__).with_name("model_studio.py")), init_globals={
    "config": {"name": "wyvern", "parts": "body,wings,legs,head,saddle",
               "center": "0,-7,115", "scale": 714, "unit": .0034},
})
