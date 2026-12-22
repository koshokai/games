#!/usr/bin/env bash
# 只保留游戏里真正用到的字，生成 fonts/*.woff2。用法：tools/fonts.sh <放着原始 ttf 的目录>
set -euo pipefail
cd "$(dirname "$0")/.."; S=$1; mkdir -p fonts
python3 - <<'P' > /tmp/lg-chars.txt
import re
s=open('text.js',encoding='utf8').read()+open('game.js',encoding='utf8').read()+open('index.html',encoding='utf8').read()
print(''.join(sorted({c for c in s if ord(c)>32}|set(map(chr,range(33,127)))|set('・　–’、。'))))
P
sub(){ pyftsubset "$1" --text-file=/tmp/lg-chars.txt --flavor=woff2 --layout-features='*' --output-file="fonts/$2"; }
sub "$S/ofl_zenoldmincho_ZenOldMincho-Regular.ttf" mincho-400.woff2 &
sub "$S/ofl_zenoldmincho_ZenOldMincho-Bold.ttf" mincho-700.woff2 &
sub "$S/ofl_notoserifsc_NotoSerifSC-wght.ttf" song.woff2 &
wait
cp "$S/ofl_zenoldmincho_OFL.txt" fonts/OFL-ZenOldMincho.txt; cp "$S/ofl_notoserifsc_OFL.txt" fonts/OFL-NotoSerifSC.txt
cat > fonts/fonts.css <<'C'
@font-face{font-family:"LG Mincho";src:url(mincho-400.woff2) format("woff2");font-weight:400;font-display:swap}
@font-face{font-family:"LG Mincho";src:url(mincho-700.woff2) format("woff2");font-weight:700;font-display:swap}
@font-face{font-family:"LG Song";src:url(song.woff2) format("woff2");font-weight:200 900;font-display:swap}
C
ls -la fonts
