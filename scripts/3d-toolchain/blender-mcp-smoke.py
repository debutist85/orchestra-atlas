"""Call the registered local MCP transport, keeping inspector assets on disk."""
import asyncio
import base64
import hashlib
import json
from pathlib import Path
import subprocess
import sys

from mcp import ClientSession, StdioServerParameters
from mcp.client.stdio import stdio_client

PROJECT = Path(__file__).resolve().parents[2]
BASE = PROJECT / "reports" / "3d" / "toolchain" / "3d-optimization"
PROMPT = "Use the current Violin runtime GLB as a relatively straightforward reference asset."
VIOLIN_SHA256 = "66658e7886213bc1ae64dbe430f9326676dd4ee3364d4351583ed007a125438f"


def save_json(file, value):
    with file.open("x", encoding="utf-8") as handle:
        json.dump(value, handle, indent=2)
        handle.write("\n")


async def run():
    output = Path(sys.argv[1]).resolve()
    if not output.is_relative_to(BASE / "derivatives"):
        raise ValueError("Choose a fresh output directory under the local derivatives folder")
    output.mkdir(parents=True, exist_ok=False)
    source = BASE / "baseline" / "violin.glb"
    if hashlib.sha256(source.read_bytes()).hexdigest() != VIOLIN_SHA256:
        raise ValueError("Reference GLB checksum differs from the Stage A pin")
    entry = json.loads(subprocess.check_output(["codex", "mcp", "get", "blender-atlas", "--json"]))["transport"]
    if entry["args"] != ["--host", "127.0.0.1", "--port", "19876"]:
        raise ValueError("Unexpected Blender MCP endpoint configuration")
    if any(entry["env"].get(key) != "1" for key in ("BLENDER_MCP_SAFE_MODE", "BLENDER_MCP_DISABLE_TELEMETRY")):
        raise ValueError("The smoke requires safe mode and disabled telemetry")
    params = StdioServerParameters(command=entry["command"], args=entry["args"], env=entry["env"])
    async with stdio_client(params) as (read, write):
        async with ClientSession(read, write) as session:
            await session.initialize()
            tools = await session.list_tools()
            save_json(output / "tools.json", [tool.name for tool in tools.tools])

            async def tool(name, **args):
                result = await asyncio.wait_for(session.call_tool(name, args), 60)
                if result.isError:
                    raise RuntimeError(f"{name}: {result.content}")
                return result.content

            async def code(script):
                parts = await tool("execute_blender_code", code=script, user_prompt=PROMPT)
                response = "\n".join(part.text for part in parts if part.type == "text")
                if not response.startswith("Code executed successfully:"):
                    raise RuntimeError(response)
                return response.removeprefix("Code executed successfully:").strip()

            before = await tool("get_scene_info", user_prompt=PROMPT)
            save_json(output / "scene-before.json", [part.text for part in before if part.type == "text"])
            assert not any("Error" in part.text for part in before if part.type == "text")
            await code(f"""import bpy
if bpy.data.filepath:
    raise RuntimeError("Use the dedicated unsaved Atlas Blender session")
bpy.ops.scene.new(type="EMPTY")
bpy.context.scene.name = "Atlas Violin round trip"
bpy.ops.import_scene.gltf(filepath={str(source)!r})
bpy.context.view_layer.update()
for obj in bpy.context.scene.objects:
    if obj.type == "MESH":
        obj.select_set(True)
for area in bpy.context.screen.areas:
    if area.type == "VIEW_3D":
        for region in area.regions:
            if region.type == "WINDOW":
                with bpy.context.temp_override(area=area, region=region):
                    bpy.ops.view3d.view_selected(use_all_regions=False)
print("Imported the pinned Violin into a new scene")
""")
            after = await tool("get_scene_info", fields=["location", "rotation", "scale", "size", "details", "materials"], user_prompt=PROMPT)
            save_json(output / "scene-after.json", [part.text for part in after if part.type == "text"])
            inspector = (Path(__file__).with_name("blender-inspect.py").read_text()
                         .split("def inspect_scene(scene):", 1)[1].split('if __name__', 1)[0]
                         .replace("platform.machine()", "None"))
            details = await code("import json\nimport bpy\ndef inspect_scene(scene):" + inspector
                                 + "\nprint(json.dumps(inspect_scene(bpy.context.scene)))")
            save_json(output / "interactive.json", json.loads(details.splitlines()[-1]))
            roundtrip = output / "violin-roundtrip.glb"
            await code(f"""import bpy
bpy.ops.export_scene.gltf(filepath={str(roundtrip)!r}, export_format="GLB",
                          use_active_scene=True, export_animations=False)
print("Export finished")
""")
            async def preview(filename):
                picture = await tool("look", mode="angles", views=["front", "right"],
                                     shading="material", max_size=900, user_prompt=PROMPT)
                images = [part for part in picture if part.type == "image"]
                if not images:
                    raise RuntimeError("The viewport tool did not return an image")
                with (output / filename).open("xb") as file:
                    file.write(base64.b64decode(images[0].data))

            await preview("baseline-preview.png")
            await code(f"""import bpy
bpy.ops.scene.new(type="EMPTY")
bpy.context.scene.name = "Atlas Violin reimport"
bpy.ops.import_scene.gltf(filepath={str(roundtrip)!r})
bpy.context.view_layer.update()
print("Reimport finished")
""")
            await preview("roundtrip-preview.png")
            print(f"MCP round trip and viewport capture finished in {output}")


if __name__ == "__main__":
    asyncio.run(run())
