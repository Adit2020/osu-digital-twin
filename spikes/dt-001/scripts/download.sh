#!/bin/sh
set -eu

release=2026-12-16.0
bounds=-83.035,39.990,-82.995,40.025
destination=data/raw/campus-buildings.geojson

if [ -e "$destination" ]; then
    printf 'Using existing %s. Move it and its .state sidecar aside to fetch a fresh copy.\n' "$destination"
    exit 0
fi

mkdir -p data/raw
temporary_dir=$(mktemp -d data/raw/import.XXXXXXXX)
trap 'rm -f "$temporary_dir/campus-buildings.geojson" "$temporary_dir/campus-buildings.geojson.state"; rmdir "$temporary_dir"' EXIT

uvx --python 3.13 overturemaps@2.2.0 download --release "$release" \
    --bbox="$bounds" --type=building -f geojson -o "$temporary_dir/campus-buildings.geojson"

# Publish the state first so a completed raw extract always has release metadata.
test -s "$temporary_dir/campus-buildings.geojson"
mv "$temporary_dir/campus-buildings.geojson.state" "$destination.state"
mv "$temporary_dir/campus-buildings.geojson" "$destination"
