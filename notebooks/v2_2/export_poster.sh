#!/bin/bash
# Exports the Version 2.2 poster (light and dark): A0 vector PDF, high-resolution PNG (4492 x 6348),
# web PNG (1061 x 1500) and SVG (text as paths), then the per-graph SVGs and the colour-vision check.
# Needs Google Chrome, Python with Pillow and PyMuPDF, and Node. Run from the repository root:
#   python3 -m http.server 8792 --directory visualization &   then   bash notebooks/v2_2/export_poster.sh
set -e
C="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
U=http://localhost:8792/v2.2/poster.html
cd visualization/v2.2
for t in light dark; do
  s=$([ $t = light ] && echo "" || echo "_dark")
  "$C" --headless=new --disable-gpu --no-pdf-header-footer --virtual-time-budget=9000 --print-to-pdf=poster_v22$s.pdf "$U?theme=$t" 2>/dev/null
  "$C" --headless=new --disable-gpu --hide-scrollbars --window-size=1123,1587 --force-device-scale-factor=4 --virtual-time-budget=9000 --screenshot=poster_v22$s.png "$U?theme=$t" 2>/dev/null
done
python3 -W ignore - <<'PY'
import pymupdf
from PIL import Image
for f in ['poster_v22', 'poster_v22_dark']:
    open(f + '.svg', 'w').write(pymupdf.open(f + '.pdf')[0].get_svg_image(text_as_path=True))
    Image.open(f + '.png').convert('RGB').resize((1061, 1500), Image.LANCZOS).save(f + '_web.png')
PY
node export_svgs.js
cd ../..
python3 notebooks/v2_2/cvd_check.py
