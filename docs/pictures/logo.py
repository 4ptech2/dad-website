"""The spade logo: nine lines run from its point to its stem, like the meridians on a globe.

One description feeds the flat drawing, the icon, the brass sign and the lamp in the first picture.
A logo is a list of rods in a box of 128 x 128: ('rod', width, [(start, bend, bend, end), ...])

python logo.py <folder>     writes the five SVG files
"""
import os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
short = lambda v: f'{v:.2f}'.rstrip('0').rstrip('.')

def line(a, b): return (a, tuple(a[i] + (b[i] - a[i]) / 3 for i in (0, 1)), tuple(a[i] + 2 * (b[i] - a[i]) / 3 for i in (0, 1)), b)

def spade(w=2.7, keep=(1, 2, 3, 4)):
    """keep: which of the four lines on each side to draw. The icon has fewer, and they are thicker."""
    rods = [('rod', w, [line((64, 4), (64, 123.4))])]
    for s in (-1, 1):
        for k in keep:
            f = k / 4
            rods.append(('rod', w, [((64 + s * .3 * k, 4 + 1.0 * k), (64 + s * 8 * f, 34), (64 + s * 97 * f, 127 - 27 * (1 - f)), (64 + s * (.8 + 1.5 * f), 91.5 + 2 * (1 - f)))]))
        rods.append(('rod', w, [((64 + s * 2.3, 95), (64 + s * 2.8, 111), (64 + s * 8, 120.5), (64 + s * 18, 123.4))]))
    rods.append(('rod', w, [line((46, 123.4), (82, 123.4))]))
    return rods

LOGOS = {'spade': spade}

def path(rods):
    return ''.join(''.join((f'M{short(a[0])} {short(a[1])}' if i == 0 else '') + f'C{short(b[0])} {short(b[1])} {short(c[0])} {short(c[1])} {short(e[0])} {short(e[1])}' for i, (a, b, c, e) in enumerate(seg)) for _, _, seg in rods)

def svg_parts(rods, colour='currentColor'):
    return f'<path d="{path(rods)}" fill="none" stroke="{colour}" stroke-width="{rods[0][1]}" stroke-linecap="round" stroke-linejoin="round"/>'

def words(text, size, tracking=0.0, x=0.0, y=0.0, anchor='start'):
    """Words as shapes, so that they look right on a computer without our font."""
    from fontTools.pens.svgPathPen import SVGPathPen
    from fontTools.pens.transformPen import TransformPen
    from fontTools.ttLib import TTFont
    font = TTFont(f'{HERE}/fonts/Marcellus.ttf'); cmap = font.getBestCmap(); k = size / font['head'].unitsPerEm; glyphs = font.getGlyphSet()
    place, pos = [], 0.0
    for ch in text: g = cmap[ord(ch)]; place.append((g, pos)); pos += glyphs[g].width * k + tracking * size
    width = pos - tracking * size; x -= {'start': 0, 'middle': width / 2, 'end': width}[anchor]
    pen = SVGPathPen(glyphs, ntos=short)
    for g, p in place: glyphs[g].draw(TransformPen(pen, (k, 0, 0, -k, x + p, y)))
    return pen.getCommands(), width

def solid(colour='currentColor'):
    """The same outer shape, filled in. In a browser tab the nine lines are too fine to see."""
    left, right = (next(r[2][0] for r in spade(1, (4,)) if r[2][0][0][1] == 8 and (r[2][0][1][0] - 64) * s > 0) for s in (-1, 1)); n = lambda *points: ' '.join(f'{short(x)} {short(y)}' for x, y in points)
    leaf = f'M{n(left[0])}C{n(left[1], left[2], left[3])}L{n(right[3])}C{n(right[2], right[1], right[0])}Z'
    stem = 'M60 90C60 108 56 120 44 124.5L84 124.5C72 120 68 108 68 90Z'
    return f'<path d="{leaf}{stem}" fill="{colour}" stroke="{colour}" stroke-width="3" stroke-linejoin="round"/>'

def svg(body, x, y, w, h): return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{short(x)} {short(y)} {short(w)} {short(h)}">{body}</svg>\n'
def icon(body, room=.13, corner=.19):
    size = 128 / (1 - 2 * room); o = (size - 128) / 2
    return svg(f'<rect x="{short(-o)}" y="{short(-o)}" width="{short(size)}" height="{short(size)}" rx="{short(size * corner)}" fill="#14110e"/>{body}', -o, -o, size, size)

def files():
    name = lambda size, x, y, anchor: words('MERIDIAN NINE', size, .14, x, y, anchor); below = lambda size, x, y: words('MINDSPORTS', size, .42, x, y, 'middle')
    d, w = name(34, 0, 0, 'middle'); e, _ = below(14.5, 0, 28); above = f'<g transform="translate(-64 -166)">{svg_parts(spade())}</g><path d="{d}{e}" fill="currentColor"/>'
    f, v = name(44, 128, 79, 'start'); beside = f'{svg_parts(spade())}<path d="{f}" fill="currentColor"/>'
    return {'spade.svg': svg(svg_parts(spade()), 0, 0, 128, 128), 'logo-tall.svg': svg(above, -w / 2 - 8, -172, w + 16, 210), 'logo-wide.svg': svg(beside, 0, 0, 128 + v + 8, 128),
            'icon-tab.svg': icon(solid('#d6af72')), 'icon-phone.svg': icon(svg_parts(spade(3.2), '#d6af72'), .17, 0)}

if __name__ == '__main__':
    for file, text in files().items(): open(os.path.join(sys.argv[1], file), 'w').write(text); print(file, len(text), 'bytes')
