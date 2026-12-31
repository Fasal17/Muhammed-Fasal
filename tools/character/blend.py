"""blender -b -t 2 -P tools/character/blend.py"""

import bpy
from pathlib import Path

root = Path(__file__).resolve().parents[2]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(root / "assets/character/mini-fasal.glb"))
rig = next(o for o in bpy.context.scene.objects if o.type == "ARMATURE")
assert len(rig.data.bones) >= 41 and len(bpy.data.actions) >= 6
mesh = next(o for o in bpy.context.scene.objects if o.type == "MESH")
names = [k.name for k in mesh.data.shape_keys.key_blocks]
print("Shape keys", names)
assert {"Frown", "Purse"} <= set(names)
print("Rig", len(rig.data.bones), [a.name for a in bpy.data.actions])
bpy.ops.wm.save_as_mainfile(
    filepath=str(root / "tools/character/mini-fasal.blend"), compress=True
)
