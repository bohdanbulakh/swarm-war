#!/usr/bin/env bash
# Builds the WebGL player locally with the Unity editor installed by Unity Hub
# (version from ProjectSettings/ProjectVersion.txt, WebGL module required:
#   unity install-modules --editor-version <version> -m webgl).
# Close the project in the editor first: batch mode cannot open a project that is open.
#   deploy/build-webgl.sh [output folder]   (default: Build/WebGL)
set -euo pipefail

root=$(cd "$(dirname "$0")/.." && pwd)
out=${1:-Build/WebGL}
version=$(sed -n 's/^m_EditorVersion: //p' "$root/ProjectSettings/ProjectVersion.txt")
editor=${UNITY_EDITOR:-$HOME/Unity/Hub/Editor/$version/Editor/Unity}
[ -x "$editor" ] || { echo "Unity $version not found at $editor (set UNITY_EDITOR)" >&2; exit 1; }

rm -rf "${root:?}/$out"
"$editor" -batchmode -quit -nographics \
  -projectPath "$root" -buildTarget WebGL \
  -executeMethod SwarmWar.EditorTools.WebGLBuild.Build -buildPath "$out" \
  -logFile -

[ -f "$root/$out/index.html" ] || { echo "build failed: no $out/index.html" >&2; exit 1; }
echo "built $root/$out"
