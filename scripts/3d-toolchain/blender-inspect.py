"""Read-only glTF scene inspection with Blender's bundled Python."""
import json
import platform
import sys
from pathlib import Path

import bpy


def inspect_scene(scene):
    meshes = []
    minimum, maximum = [float("inf")] * 3, [-float("inf")] * 3
    for obj in scene.objects:
        if obj.type != "MESH":
            continue
        mesh = obj.data
        mesh.calc_loop_triangles()
        for vertex in mesh.vertices:
            world = obj.matrix_world @ vertex.co
            for axis, value in enumerate(world):
                minimum[axis] = min(minimum[axis], value)
                maximum[axis] = max(maximum[axis], value)
        meshes.append({
            "name": obj.name, "data": mesh.name,
            "vertices": len(mesh.vertices), "triangles": len(mesh.loop_triangles),
            "materials": [material.name if material else None for material in mesh.materials],
            "uvLayers": [layer.name for layer in mesh.uv_layers],
        })
    materials = {material.name: material for obj in scene.objects if obj.type == "MESH"
                 for material in obj.data.materials if material}
    images = {}
    texture_nodes = []
    for material in materials.values():
        for node in material.node_tree.nodes if material.node_tree else ():
            if node.type == "TEX_IMAGE" and node.image:
                images[node.image.name] = node.image
                texture_nodes.append({"material": material.name, "node": node.name, "image": node.image.name})
    return {
        "blender": bpy.app.version_string, "architecture": platform.machine(), "scene": scene.name,
        "background": bpy.app.background, "meshes": meshes,
        "triangles": sum(mesh["triangles"] for mesh in meshes),
        "vertices": sum(mesh["vertices"] for mesh in meshes),
        "materials": sorted(materials), "textureNodes": texture_nodes,
        "images": [{"name": image.name, "size": list(image.size),
                    "colorSpace": image.colorspace_settings.name} for image in images.values()],
        "objects": [{"name": obj.name, "type": obj.type, "parent": obj.parent.name if obj.parent else None,
                     "worldMatrix": [list(row) for row in obj.matrix_world]} for obj in scene.objects],
        "bounds": {"min": minimum, "max": maximum, "dimensions": [b-a for a, b in zip(minimum, maximum)]}
                  if minimum[0] != float("inf") else None,
    }


if __name__ == "__main__":
    source, output = map(Path, sys.argv[sys.argv.index("--") + 1:])
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(source.resolve()))
    bpy.context.view_layer.update()
    report = inspect_scene(bpy.context.scene)
    mesh = next(obj for obj in bpy.context.scene.objects if obj.type == "MESH")
    probe = mesh.modifiers.new(name="Capability probe", type="DECIMATE")
    mesh.modifiers.remove(probe)
    report["operatorCapabilities"] = {
        "decimateModifierCreatedAndRemoved": True,
        "gltfImport": bool(bpy.ops.import_scene.gltf.get_rna_type()),
        "gltfExport": bool(bpy.ops.export_scene.gltf.get_rna_type()),
        "uvUnwrap": bool(bpy.ops.uv.unwrap.get_rna_type()),
        "textureBake": bool(bpy.ops.object.bake.get_rna_type()),
    }
    with output.open("x", encoding="utf-8") as file:
        json.dump(report, file, indent=2)
        file.write("\n")
