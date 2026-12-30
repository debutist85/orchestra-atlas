#!/bin/sh
set -eu
umask 077
package=$(mktemp -d "${TMPDIR:-/tmp}/atlas-protected-horn.XXXXXXXX")
openssl rand -base64 32 > "$package/ATLAS_HORN_KEY"
openssl rand -base64 32 > "$package/ATLAS_TOKEN_SECRET"
ATLAS_HORN_KEY=$(cat "$package/ATLAS_HORN_KEY") \
  node scripts/protected-assets/encrypt.mjs "$package/horn-c3cf15470a1ce6c6.aesgcm"
printf '%s\n' "$package"
