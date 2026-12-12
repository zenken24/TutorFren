#!/usr/bin/env bash
# Renders textbook PDFs to WebP at 140 dpi.
#   bash content/scripts/render-pages.sh            -> grade 5 only (legacy default)
#   bash content/scripts/render-pages.sh 3 4 6      -> those grades
# Output: Class 5 -> content/generated/pages/{bn,en}/pNNN.webp (legacy layout, already uploaded)
#         other   -> content/generated/pages/g{N}/{bn,en}/pNNN.webp
set -euo pipefail
cd "$(dirname "$0")/../.."
DPI="${DPI:-140}"
GRADES=("$@"); [ ${#GRADES[@]} -gt 0 ] || GRADES=(5)
for g in "${GRADES[@]}"; do
  for lang in bn en; do
    src="content/sources/math-g$g-$lang-2026.pdf"
    if [ "$g" = 5 ]; then out="content/generated/pages/$lang"; else out="content/generated/pages/g$g/$lang"; fi
    tmp="content/generated/tmp-g$g-$lang"
    [ -f "$src" ] || { echo "missing $src"; exit 1; }
    mkdir -p "$out" "$tmp"
    pdftoppm -r "$DPI" -png "$src" "$tmp/p"
    for f in "$tmp"/p-*.png; do
      n=$(basename "$f" .png | sed 's/^p-//')
      cwebp -quiet -q 80 "$f" -o "$out/p$n.webp"
    done
    rm -rf "$tmp"
    echo "g$g $lang: $(ls "$out" | wc -l | tr -d ' ') pages"
  done
done
