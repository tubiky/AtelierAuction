#!/usr/bin/env bash
# dist/를 빌드해 gh-pages 브랜치로 올립니다. (GitHub Pages: Branch = gh-pages, / (root))
set -euo pipefail
cd "$(dirname "$0")/.."
npm run build
tmp="$(mktemp -d)"
cp -R dist/. "$tmp/"
touch "$tmp/.nojekyll"
cd "$tmp"
git init -q -b gh-pages
git add -A
git commit -q -m "Deploy $(date '+%Y-%m-%d %H:%M')"
git push -f "$(cd - >/dev/null && git remote get-url origin)" gh-pages
rm -rf "$tmp"
echo "배포 완료"
