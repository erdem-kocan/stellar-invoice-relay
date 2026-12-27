#!/bin/sh
set -eu
cd "$(dirname "$0")/contract"
stellar contract build --locked --out-dir ../build/v1
stellar contract build --locked --features v2 --out-dir ../build/v2
