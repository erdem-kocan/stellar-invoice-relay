#!/bin/sh
set -eu
sha=c18c6f964778a304e6080cd2d037a024a88fb824
repo=.local/codepin
mkdir -p .local
if [ ! -d "$repo/.git" ]; then
  git init -q "$repo"
  git -C "$repo" fetch --depth=1 https://github.com/karagozemin/CODEPIN.git "$sha"
  git -C "$repo" checkout --detach FETCH_HEAD
fi
test "$(git -C "$repo" rev-parse HEAD)" = "$sha"
test -z "$(git -C "$repo" status --porcelain --untracked-files=no)"
(cd "$repo/sdk" && npm ci && npm run build)
npm ci --prefix funding/mcp
