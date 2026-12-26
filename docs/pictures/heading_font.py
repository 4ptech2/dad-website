"""Our own copy of the heading font: Marcellus, cut down to the letters we use, plus a rupee sign drawn to match.
The licence (SIL Open Font License 1.1) keeps the name Marcellus for the original, so this copy is called M9 Display."""
import math, os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
from fontTools.ttLib import TTFont
from fontTools import subset
from fontTools.pens.ttGlyphPen import TTGlyphPen
from shapely.geometry import Polygon, LineString
from shapely.ops import unary_union
CAP = 1434
def bez(a, b, c, d, n=48): return [tuple((1 - t) ** 3 * p + 3 * (1 - t) ** 2 * t * q + 3 * (1 - t) * t * t * r + t ** 3 * s for p, q, r, s in zip(a, b, c, d)) for t in (i / n for i in range(n + 1))]
def bar(y, x0, x1, h, flare=11):
    """A level stroke that widens a little at both ends, like the arms of this font's E and T."""
    top, m = y + h, (x0 + x1) / 2
    return Polygon(bez((x0, top + flare), (x0 + 130, top), (m - 160, top), (m, top)) + bez((m, top), (m + 160, top), (x1 - 130, top), (x1, top + flare)) + bez((x1 - 8, y - flare), (x1 - 130, y), (m + 160, y), (m, y)) + bez((m, y), (m - 160, y), (x0 + 130, y), (x0 + 8, y - flare)))
def rupee(L=96, R=1010, thin=82, thick=168):
    top, mid, low = CAP - thin, CAP - 392, CAP - 800
    outer = [(300, CAP)] + bez((430, CAP), (700, CAP), (868, CAP - 190), (868, CAP - 430)) + bez((868, CAP - 430), (868, low + 160), (690, low), (400, low)) + [(L + 60, low)]
    inner = [(L + 60, low + thin)] + bez((390, low + thin), (570, low + thin), (868 - thick, low + 190), (868 - thick, CAP - 430)) + bez((868 - thick, CAP - 430), (868 - thick, CAP - 220), (590, top), (420, top)) + [(300, top)]
    bowl = Polygon(outer + inner)
    foot = Polygon(bez((L, low + thin + 11), (L + 120, low + thin), (300, low + thin), (520, low + thin)) + [(520, low)] + bez((520, low), (300, low), (L + 120, low), (L + 8, low - 11)))
    leg = Polygon(bez((345, low + 40), (520, low - 150), (745, 268), (888, 66)) + bez((888, 66), (910, 34), (942, 14), (985, 0)) + [(716, 0)] + bez((716, 0), (612, 150), (330, 500), (132, low + 40)))
    whole = unary_union([bowl, bar(top, L, R, thin), bar(mid, L, R, thin), foot, leg]).buffer(7, 12).buffer(-14, 12).buffer(7, 12)
    return whole, R + 74
def draw(shape):
    pen = TTGlyphPen(None); polys = shape.geoms if shape.geom_type == 'MultiPolygon' else [shape]
    for p in polys:
        p = p.simplify(.6)
        for ring, clockwise in [(p.exterior, True)] + [(i, False) for i in p.interiors]:
            pts = list(ring.coords)[:-1]; pts = pts[::-1] if ring.is_ccw == clockwise else pts; pen.moveTo(tuple(map(round, pts[0]))); [pen.lineTo(tuple(map(round, q))) for q in pts[1:]]; pen.closePath()
    return pen.glyph()
def make(dst):
    font = TTFont(HERE + '/fonts/Marcellus.ttf'); shape, width = rupee(); name = 'uni20B9'
    font.setGlyphOrder(font.getGlyphOrder() + [name]); font['glyf'][name] = draw(shape); font['hmtx'][name] = (width, round(shape.bounds[0]))
    for table in font['cmap'].tables:
        if table.isUnicode(): table.cmap[0x20B9] = name
    for r in font['name'].names:
        if r.nameID in (1, 3, 4, 6, 16): r.string = {1: 'M9 Display', 3: 'M9 Display 1.0', 4: 'M9 Display', 6: 'M9Display', 16: 'M9 Display'}[r.nameID]
        if r.nameID == 7: r.string = ''
    font['name'].removeNames(nameID=7)
    opt = subset.Options(); opt.flavor = 'woff2'; opt.layout_features = ['kern', 'liga', 'mark', 'mkmk', 'ccmp', 'locl', 'lnum', 'tnum']; opt.name_IDs = [0, 1, 2, 3, 4, 5, 6, 13, 14]; opt.hinting = False
    s = subset.Subsetter(opt); s.populate(unicodes=[*range(0x20, 0x7F), 0xA0, 0xA9, 0xB7, 0xD7, 0x2013, 0x2014, 0x2018, 0x2019, 0x201C, 0x201D, 0x2022, 0x2026, 0x20B9, 0x2212]); s.subset(font); font.flavor = 'woff2'; font.save(dst)
    c = font.getBestCmap(); print(dst, os.path.getsize(dst), 'bytes;', len(c), 'characters; ₹', 0x20B9 in c)
if __name__ == '__main__': make(sys.argv[1] if len(sys.argv) > 1 else HERE + '/fonts/m9-display.woff2')
