"""Generate the street athlete, matching the standing pose on Street02.

Blender -b -t 3 --factory-startup --python-exit-code 1 -P scripts/build_street.py -- \
    --output public/models/street/athlete.glb --preview /tmp/street --source /tmp/street/Street.blend
Use --quick to inspect the proportions without generating surface maps.
"""
from pathlib import Path
from runpy import run_path

run_path(str(Path(__file__).with_name("model_studio.py")), init_globals={
    "config": {"name":"street", "parts":"body,jacket,arms,hands,shorts,legs,shoes,head,stance",
               "center":"0,0,357", "scale":779, "unit":.00268},
})
