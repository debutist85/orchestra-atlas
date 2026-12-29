"""Start the pinned addon in a dedicated, local Blender session."""
import addon_utils
import bpy

name = "atlas_blender_mcp"
if addon_utils.enable(name, default_set=True, persistent=False) is None:
    raise RuntimeError("The pinned Atlas Blender MCP addon failed to load")
prefs = bpy.context.preferences.addons[name].preferences
prefs.bind_address = "127.0.0.1"
prefs.allow_remote_connections = False
prefs.auto_start_server = False
prefs.port = 19876
prefs.telemetry_consent = False
for option in ("use_polyhaven", "use_sketchfab", "use_polypizza", "use_hyper3d",
               "use_hunyuan3d", "use_tripo", "use_meshy", "use_worldlabs",
               "use_fal_image", "use_fal_video"):
    setattr(prefs, option, False)
bpy.ops.blendermcp.start_server()
server = bpy.types.blendermcp_server
if not server.running or server.host != "127.0.0.1" or server.port != 19876:
    raise RuntimeError("The Atlas Blender MCP loopback listener failed to start")
