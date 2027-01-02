"""Blender -b --factory-startup --python-exit-code 1 -P scripts/build_elf.py -- --output /tmp/archer.glb --preview /tmp/elf"""
from pathlib import Path
from runpy import run_path

run_path(str(Path(__file__).with_name("model_studio.py")), init_globals={
    "config": {"name": "elf", "parts": "torso,head,arms,legs,gear,fit"},
})
