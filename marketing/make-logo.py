"""Builds the Kasa Finance logo SVGs (wordmark outlined from Manrope ExtraBold, so they need no font).
Run: pip install fonttools brotli && python3 marketing/make-logo.py"""
from pathlib import Path
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.boundsPen import BoundsPen

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'marketing' / 'brand'
OUT.mkdir(parents=True, exist_ok=True)
font = TTFont(ROOT / 'node_modules/@fontsource-variable/manrope/files/manrope-latin-wght-normal.woff2')
font = instantiateVariableFont(font, {'wght': 800})
gs, cmap, upm = font.getGlyphSet(), font.getBestCmap(), font['head'].unitsPerEm
TRACK = -0.05 * upm
INK, PAPER, GREEN = '#0b0b0c', '#ffffff', '#12b76a'

def word(text):
    """SVG path data for text (y down, baseline at 0) and its advance width."""
    x, parts = 0.0, []
    for ch in text:
        g = gs[cmap[ord(ch)]]
        pen = SVGPathPen(gs)
        from fontTools.pens.transformPen import TransformPen
        g.draw(TransformPen(pen, (1, 0, 0, -1, x, 0)))
        parts.append(pen.getCommands())
        x += g.width + TRACK
    return ' '.join(parts), x - TRACK

d, width = word('kasa')
bp = BoundsPen(gs); gs[cmap[ord('k')]].draw(bp)
cap = bp.bounds[3]  # height of the k's ascender
xh = font['OS/2'].sxHeight
dot_r = 0.1 * upm
dot_cx = width + 0.06 * upm + dot_r
total_w = dot_cx + dot_r

def wordmark_svg(fill, dot=GREEN, pad=0.08 * upm):
    w, h = total_w + 2 * pad, cap + 2 * pad
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w:.0f} {h:.0f}" role="img" aria-label="Kasa Finance">'
            f'<g transform="translate({pad:.0f} {cap + pad:.0f})"><path fill="{fill}" d="{d}"/>'
            f'<circle cx="{dot_cx:.0f}" cy="{-dot_r:.0f}" r="{dot_r:.0f}" fill="{dot}"/></g></svg>\n')

mark = (ROOT / 'public' / 'favicon.svg').read_text()
mark_inner = mark.split('>', 1)[1].rsplit('</svg>', 1)[0]

def lockup_svg(fill):
    # Mark (square, 1.25 × cap height) then the wordmark.
    m = cap * 1.25
    gap = 0.35 * upm
    w, h = m + gap + total_w, m
    s = m / 512
    base = (m + xh * 0) / 2 + cap / 2  # vertically centre the ascender height on the mark
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w:.0f} {h:.0f}" role="img" aria-label="Kasa Finance">'
            f'<g transform="scale({s:.5f})">{mark_inner}</g>'
            f'<g transform="translate({m + gap:.0f} {base:.0f})"><path fill="{fill}" d="{d}"/>'
            f'<circle cx="{dot_cx:.0f}" cy="{-dot_r:.0f}" r="{dot_r:.0f}" fill="{GREEN}"/></g></svg>\n')

(OUT / 'kasa-mark.svg').write_text(mark)
(OUT / 'kasa-wordmark-ink.svg').write_text(wordmark_svg(INK))
(OUT / 'kasa-wordmark-white.svg').write_text(wordmark_svg(PAPER))
(OUT / 'kasa-lockup-ink.svg').write_text(lockup_svg(INK))
(OUT / 'kasa-lockup-white.svg').write_text(lockup_svg(PAPER))
print('Logos written to marketing/brand/')
