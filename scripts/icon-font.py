# Builds the app's icon fonts: Phosphor's regular, bold and fill fonts trimmed to the icons named in
# apps/mobile/src/components/icons.ts, plus iconGlyphs.json (Phosphor name -> code point) beside it.
# Usage: uv run --with fonttools scripts/icon-font.py
# Downloads @phosphor-icons/web from npm into a temporary folder; nothing is installed in the repo.
import json, os, re, subprocess, sys, tarfile, tempfile
from fontTools import subset

VERSION = '2.1.2'
root = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
mobile = os.path.join(root, 'apps', 'mobile')
weights = {'Phosphor': 'regular', 'Phosphor-Bold': 'bold', 'Phosphor-Fill': 'fill'}

with open(os.path.join(mobile, 'src', 'components', 'icons.ts')) as f:
    names = sorted({n for n in re.findall(r"^  \w+: '([a-z0-9-]+)',", f.read(), re.M) if n != 'logo'})

with tempfile.TemporaryDirectory() as tmp:
    tgz = subprocess.run(['npm', 'pack', f'@phosphor-icons/web@{VERSION}', '--silent'], cwd=tmp, check=True,
                         capture_output=True, text=True).stdout.strip().splitlines()[-1]
    with tarfile.open(os.path.join(tmp, tgz)) as t:
        t.extractall(tmp, filter='data')
    src = os.path.join(tmp, 'package', 'src')
    # Every weight uses the same code points; read them from the regular font's stylesheet.
    with open(os.path.join(src, 'regular', 'style.css')) as f:
        css = f.read()
    glyphs = {}
    for name in names:
        m = re.search(r'\.ph-' + re.escape(name) + r':before \{\s*content: "\\([0-9a-f]+)"', css)
        if not m:
            sys.exit(f'No Phosphor icon named "{name}"')
        glyphs[name] = int(m[1], 16)
    out = os.path.join(mobile, 'assets', 'fonts')
    for family, weight in weights.items():
        opts = subset.Options()
        opts.layout_features = []
        opts.name_IDs = ['*']
        opts.notdef_outline = True
        font = subset.load_font(os.path.join(src, weight, f'{family}.ttf'), opts)
        sub = subset.Subsetter(opts)
        sub.populate(unicodes=glyphs.values())
        sub.subset(font)
        subset.save_font(font, os.path.join(out, f'{family}.ttf'), opts)
    with open(os.path.join(tmp, 'package', 'LICENSE')) as f, open(os.path.join(out, 'Phosphor-LICENSE.txt'), 'w') as g:
        g.write(f.read())

with open(os.path.join(mobile, 'src', 'components', 'iconGlyphs.json'), 'w') as f:
    json.dump(glyphs, f, indent=2)
    f.write('\n')
print(f'{len(glyphs)} icons in {", ".join(weights)}')
