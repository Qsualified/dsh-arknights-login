"""Bake the title and subset the fallback font; not part of the plugin build.

Developer setup (once, in a workspace-local Python environment): install
Pillow==11.3.0 fonttools==4.59.0 brotli==1.1.0 playwright==1.55.0, then
run `python -m playwright install chromium --only-shell`. Set
PLAYWRIGHT_BROWSERS_PATH to a local directory for installation and generation
to keep the browser download inside the workspace as well.
The checked-in title was baked with BAKE_CHROMIUM_CHANNEL=msedge (Edge
158.0.4370.61). The default bundled Chromium is for trying the script on
other setups; identical bytes are not guaranteed across renderers.
If the bundled Playwright driver cannot start on Windows, set
PLAYWRIGHT_NODEJS_PATH to the installed Node.js executable.
Generation is offline: `python prepare-offline-assets.py`.
Verify without overwriting: `python prepare-offline-assets.py --check`.
"""

import argparse
import base64
import hashlib
import json
from importlib.metadata import version
from io import BytesIO
from os import getenv
from pathlib import Path
from struct import unpack_from
from xml.etree import ElementTree
from zlib import crc32

from fontTools import subset
from fontTools.ttLib import TTFont
from PIL import Image, ImageChops, features
from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parent
ASSETS = ROOT / 'plugin' / 'assets'
SOURCES = ROOT / 'asset-sources'
TITLE_SOURCE = SOURCES / 'deepseek-blade-title.svg'
FONT_SOURCE = SOURCES / 'Montserrat-Regular.ttf'
FAMILY = 'Wake Geometric'
FULL_NAME = FAMILY + ' Regular'
POSTSCRIPT = 'WakeGeometric-Regular'


def data_url(mime, data):
    return f'data:{mime};base64,' + base64.b64encode(data).decode('ascii')


def without_cabx(png):
    signature = b'\x89PNG\r\n\x1a\n'
    if not png.startswith(signature):
        raise ValueError('Title SVG does not embed a PNG')
    chunks = [signature]
    kept = []
    removed = 0
    offset = len(signature)
    while offset < len(png):
        size, kind = unpack_from('>I4s', png, offset)
        stop = offset + 12 + size
        if stop > len(png) or crc32(png[offset + 4:stop - 4]) != unpack_from('>I', png, stop - 4)[0]:
            raise ValueError(f'Invalid PNG chunk: {kind!r}')
        if kind == b'caBX':
            removed += stop - offset
        else:
            chunks.append(png[offset:stop])
            kept.append(kind)
        offset = stop
    if kept[-1:] != [b'IEND']:
        raise ValueError('Missing final PNG IEND')
    print(f'Embedded PNG: {len(png):,} B; caBX removed: {removed:,} B (with framing); '
          f'retained chunks: {", ".join(k.decode("ascii") for k in dict.fromkeys(kept))}')
    return b''.join(chunks)


def render_image(page, url, width, height):
    page.set_viewport_size({'width': width, 'height': height})
    page.evaluate('''async url => {
        const image = document.querySelector('img');
        image.src = url;
        await image.decode();
    }''', url)
    return Image.open(BytesIO(page.screenshot(omit_background=True))).convert('RGBA')


def require_equal_pixels(a, b, label):
    if a.size != b.size or a.tobytes() != b.tobytes():
        raise ValueError(f'RGBA pixel mismatch: {label}')
    print(f'{label}: exact RGBA match ({a.width}×{a.height})')


def measure_browser_image(page, url, width, height):
    return page.evaluate('''async ({url, width, height}) => {
        // New blob URLs avoid reusing the image elements used for comparison.
        const blob = await (await fetch(url)).blob();
        const source = URL.createObjectURL(blob);
        const image = new Image(width, height);
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d', {willReadFrequently: true});
        const start = performance.now();
        image.src = source;
        await image.decode();
        ctx.drawImage(image, 0, 0, width, height);
        const {data} = ctx.getImageData(0, 0, width, height);
        const elapsed = performance.now() - start;
        URL.revokeObjectURL(source);
        return {elapsed, drawn: data.some((v, i) => i % 4 === 3 && v !== 0)};
    }''', {'url': url, 'width': width, 'height': height})


def bake_title(page, source):
    svg = ElementTree.fromstring(source)
    box = tuple(map(int, svg.attrib['viewBox'].split()))
    if box != (20, 74, 1785, 664):
        raise ValueError(f'Review title crop before baking new viewBox: {box}')
    image = svg.find('{http://www.w3.org/2000/svg}image')
    header, embedded = image.attrib['href'].split(',', 1)
    if header != 'data:image/png;base64':
        raise ValueError('Expected a Base64-encoded PNG in the title SVG')
    cleaned = without_cabx(base64.b64decode(embedded, validate=True))
    sanitized = source.replace(image.attrib['href'].encode('ascii'),
                               data_url('image/png', cleaned).encode('ascii'), 1)
    original_url = data_url('image/svg+xml', source)
    sanitized_url = data_url('image/svg+xml', sanitized)

    # Chromium applies the source PNG's color space, the original sRGB filter
    # stages and the SVG viewBox clip; Pillow never interprets the source RGB.
    page.set_content('''<!doctype html><style>
        body{margin:0}img{display:block;width:100vw;height:100vh;object-fit:contain}
    </style><img alt="">''')
    original = render_image(page, original_url, *box[2:])
    baked = render_image(page, sanitized_url, *box[2:])
    require_equal_pixels(original, baked, 'SVG before/after caBX removal')
    if any(channel.getextrema() != (0, 0) for channel in baked.split()[:3]):
        raise ValueError('Expected black ink from the SVG filter')
    alpha = baked.getchannel('A')
    if not alpha.getbbox() or alpha.getextrema()[0] != 0:
        raise ValueError('Expected nonempty ink on a transparent background')
    print(f'Ink: alpha range {alpha.getextrema()}, bounds {alpha.getbbox()}, '
          f'{sum(alpha.histogram()[1:255]):,} partially transparent pixels')

    buffer = BytesIO()
    baked.save(buffer, 'WEBP', lossless=True, quality=100, method=6, exact=True)
    encoded = buffer.getvalue()
    # A simple VP8L stream has no provenance or other metadata chunks.
    if encoded[:4] != b'RIFF' or encoded[8:16] != b'WEBPVP8L':
        raise ValueError('Expected a simple lossless WebP stream')
    length, = unpack_from('<I', encoded, 16)
    if len(encoded) != 20 + length + (length & 1):
        raise ValueError('Unexpected additional WebP chunks')
    decoded = Image.open(BytesIO(encoded)).convert('RGBA')
    require_equal_pixels(original, decoded, 'Original SVG vs decoded WebP at native size')

    webp_url = data_url('image/webp', encoded)
    require_equal_pixels(original, render_image(page, webp_url, *box[2:]),
                         'Original SVG vs Chromium WebP at native size')

    times = [measure_browser_image(page, url, *box[2:]) for url in (original_url, webp_url)]
    if all(result['drawn'] for result in times):
        print(f'Chromium image, one sample each, native size, src + decode + canvas readback '
              f'(excludes Base64 decoding): SVG {times[0]["elapsed"]:.2f} ms, '
              f'WebP {times[1]["elapsed"]:.2f} ms')
    else:
        print('Chromium image timing unavailable: a canvas readback was empty')
    # Compare the actual CSS contain box at 1x and 2x. SVG may filter after
    # resampling, whereas WebP is already filtered; report the display delta.
    for width, height in ((640, 270), (1280, 540)):
        before = render_image(page, original_url, width, height)
        after = render_image(page, webp_url, width, height)
        diffs = ImageChops.difference(before.getchannel('A'), after.getchannel('A')).histogram()
        mae = sum(i * count for i, count in enumerate(diffs)) / (width * height)
        peak = max(i for i, count in enumerate(diffs) if count)
        print(f'CSS {width}×{height} alpha: mean |Δ| {mae:.4f}/255, max {peak}/255, '
              f'{sum(diffs[1:]):,} pixels differ, {sum(diffs[9:]):,} by more than 8/255')
    return encoded


def subset_font(source):
    plugin_version = json.loads((ROOT / 'plugin' / 'package.json').read_text(encoding='utf-8'))['version']
    samples = ('DEEPSEEK', 'DSH', '#0', '0123456789%', 'ESC / 跳过',
               '©DEEPSEEK. All rights reserved', 'Ver.' + plugin_version, 'DeepSeek Harness™',
               'Getting ready · DeepSeek', 'Åsa Zoë Łukasz', 'A\u030a “Zoë”…')
    required = {ord(char) for sample in samples[:9] for char in sample if char not in '跳过'}
    # Keep Basic Latin, Latin-1, Extended-A and the available combining marks
    # for brandEN/userName. Characters outside the subset use the existing CSS
    # stack per glyph (including CJK); do not synthesize missing characters.
    repertoire = (set(range(0x20, 0x7f)) | set(range(0xa0, 0x180)) |
                  set(range(0x300, 0x370)) | set(map(ord, '–—‘’“”…™')))
    font = TTFont(BytesIO(source), recalcTimestamp=False)
    if 'fvar' in font:
        raise ValueError('Expected the static Montserrat Regular source')
    before = font.getBestCmap()
    before_count = len(before)
    before_advances = {point: font['hmtx'][name] for point, name in before.items()}
    selected = repertoire & before.keys()
    if not required <= selected:
        missing = ', '.join(f'U+{point:04X}' for point in sorted(required - selected))
        raise ValueError(f'Missing built-in glyph coverage: {missing}')

    options = subset.Options()
    options.name_IDs = ['*']
    options.name_languages = ['*']
    options.name_legacy = True
    subsetter = subset.Subsetter(options=options)
    subsetter.populate(unicodes=selected)
    subsetter.subset(font)
    # Rename the modified font itself, not only the CSS alias; leave original
    # attribution and license records intact. The OFL text ships separately.
    names = {1: FAMILY, 3: POSTSCRIPT + ';Subset', 4: FULL_NAME, 6: POSTSCRIPT,
             16: FAMILY, 18: FULL_NAME, 20: POSTSCRIPT, 21: FAMILY, 25: 'WakeGeometric'}
    for record in font['name'].names:
        if record.nameID in names:
            record.string = names[record.nameID]
    font.flavor = 'woff2'
    buffer = BytesIO()
    font.save(buffer)

    result = buffer.getvalue()
    with TTFont(BytesIO(result)) as decoded:
        after = decoded.getBestCmap()
        if (after.keys() != selected or
                any(decoded['hmtx'][name] != before_advances[point] for point, name in after.items())):
            raise ValueError('WOFF2 changed glyph coverage or horizontal metrics')
        print(f'Font: {before_count:,} → {len(after):,} Unicode mappings; '
              f'internal family {decoded["name"].getBestFamilyName()!r}; horizontal metrics unchanged')
    return result, samples


def verify_browser_font(page, ttf, woff2, samples):
    metrics = page.evaluate('''async ({original, subset, samples}) => {
        const times = [];
        for (const [name, url] of [['Before', original], ['After', subset]]) {
            const bytes = await (await fetch(url)).arrayBuffer();
            const start = performance.now();
            const face = await new FontFace(name, bytes).load();
            times.push(performance.now() - start);
            document.fonts.add(face);
        }
        const ctx = document.createElement('canvas').getContext('2d');
        const widths = samples.map(text => ['Before', 'After'].map(name => {
            ctx.font = `400 31px ${name}, sans-serif`;
            return ctx.measureText(text).width;
        }));
        return {widths, times};
    }''', {'original': data_url('font/ttf', ttf), 'subset': data_url('font/woff2', woff2), 'samples': samples})
    for sample, (before, after) in zip(samples, metrics['widths']):
        if before != after:
            raise ValueError(f'Chromium font advance changed for {sample!r}: {before} → {after}')
    print(f'Chromium loaded both fonts: advances matched for {len(samples)} sample labels')
    print(f'Chromium font, one sample each, FontFace construction + load (excludes Base64 decoding): '
          f'TTF {metrics["times"][0]:.2f} ms, WOFF2 {metrics["times"][1]:.2f} ms')


def report(source_path, source, target_path, result):
    source_b64 = ((len(source) + 2) // 3) * 4
    result_b64 = ((len(result) + 2) // 3) * 4
    print(f'{source_path.name} → {target_path.name}: {len(source):,} → {len(result):,} B '
          f'({100 * (1 - len(result) / len(source)):.2f}% smaller); '
          f'Base64 {source_b64:,} → {result_b64:,} B')
    print(f'  old SHA-256 {hashlib.sha256(source).hexdigest()}')
    print(f'  new SHA-256 {hashlib.sha256(result).hexdigest()}')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true', help='verify generated bytes without writing them')
    args = parser.parse_args()
    print(', '.join(f'{pkg} {version(pkg)}' for pkg in ('Pillow', 'fonttools', 'brotli', 'playwright')) +
          f', libwebp {features.version("webp")}')
    svg = TITLE_SOURCE.read_bytes()
    ttf = FONT_SOURCE.read_bytes()
    woff2, samples = subset_font(ttf)
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(channel=getenv('BAKE_CHROMIUM_CHANNEL'),
                                             args=['--force-color-profile=srgb'])
        print(f'Chromium {browser.version}')
        page = browser.new_page(device_scale_factor=1)
        webp = bake_title(page, svg)
        verify_browser_font(page, ttf, woff2, samples)
        browser.close()

    for path, original, encoded, extension in ((TITLE_SOURCE, svg, webp, '.webp'),
                                                (FONT_SOURCE, ttf, woff2, '.woff2')):
        target = ASSETS / path.with_suffix(extension).name
        report(path, original, target, encoded)
        if args.check:
            if not target.exists() or target.read_bytes() != encoded:
                raise SystemExit(f'{target.name} is missing or differs from the generated asset')
        else:
            target.write_bytes(encoded)


if __name__ == '__main__':
    main()
