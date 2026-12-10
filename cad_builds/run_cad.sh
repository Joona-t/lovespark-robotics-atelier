#!/bin/bash
set -euo pipefail
export MUJOCO_GL=cgl
UV_BIN="$(command -v uv || echo "${HOME}/.local/bin/uv")"
exec "$UV_BIN" run --quiet --python 3.12 \
  --with cadquery --with mujoco --with trimesh --with numpy --with scipy \
  python "$@"
