#!/bin/sh
set -eu

exec uv run --no-project --python 3.13 --with shapely==2.1.2 --with ruff==0.15.9 python "$@"
