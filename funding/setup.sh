#!/bin/sh
set -eu
sha=$(cat funding/codepin-revision)
repo=.local/codepin
mkdir -p .local
if [ ! -d "$repo/.git" ]; then
  git init -q "$repo"
fi
test -z "$(git -C "$repo" status --porcelain --untracked-files=no)"
if git -C "$repo" rev-parse --verify HEAD >/dev/null 2>&1; then
  current=$(git -C "$repo" rev-parse HEAD)
  if [ "$current" != "$sha" ]; then
    # Only upgrade the original detached dependency checkout.
    test "$current" = c18c6f964778a304e6080cd2d037a024a88fb824
    test "$(git -C "$repo" rev-parse --abbrev-ref HEAD)" = HEAD
  fi
fi
if [ "${current:-}" != "$sha" ]; then
  git -C "$repo" fetch --depth=1 https://github.com/karagozemin/CODEPIN.git "$sha"
  git -C "$repo" checkout --detach "$sha"
fi
test "$(git -C "$repo" rev-parse HEAD)" = "$sha"
(cd "$repo/sdk" && npm ci && npm run build)
npm ci --prefix funding/mcp
