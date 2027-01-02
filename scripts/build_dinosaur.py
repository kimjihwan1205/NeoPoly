"""Blender -b --factory-startup --python-exit-code 1 -P scripts/build_dinosaur.py -- --output /tmp/caravan.glb --preview /tmp/caravan"""
from pathlib import Path
from runpy import run_path

run_path(str(Path(__file__).with_name("model_studio.py")), init_globals={
    "config": {"name": "dinosaur", "parts": "body,head,saddle,cargo,rigging,register",
               "center": "0,0,172", "scale": 865, "unit": .00252},
})
