#!/bin/sh
set -eu
project=$(CDPATH= cd -- "$(dirname -- "$0")/../.." && pwd)
base="$project/reports/3d/toolchain/3d-optimization"
tools="$base/tools"
addon="$tools/blender-mcp/lib/python3.13/site-packages/blender_mcp/bundled/addon.py"
expected=a23b09eb4b5a91cde4de137cc439ca3a2a4e61b9c51d3a9262e2a892f309cc80
actual=$(shasum -a 256 "$addon" | cut -d ' ' -f 1)
test "$actual" = "$expected" || { echo "Unexpected Blender MCP addon checksum" >&2; exit 1; }
export BLENDER_USER_CONFIG="$base/working/mcp-profile/config"
export BLENDER_USER_SCRIPTS="$base/working/mcp-profile/scripts"
export BLENDER_USER_DATAFILES="$base/working/mcp-profile/datafiles"
export BLENDER_MCP_DISABLE_TELEMETRY=1
export BLENDERMCP_NO_UPDATE_CHECK=1
mkdir -p "$BLENDER_USER_CONFIG" "$BLENDER_USER_SCRIPTS/addons" "$BLENDER_USER_DATAFILES"
cp "$addon" "$BLENDER_USER_SCRIPTS/addons/atlas_blender_mcp.py"
cd "$base/working"
exec "$tools/Blender.app/Contents/MacOS/Blender" --factory-startup --disable-autoexec \
  --python-exit-code 1 --python "$project/scripts/3d-toolchain/blender-mcp-session.py"
