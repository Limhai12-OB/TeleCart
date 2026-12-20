#!/usr/bin/env python3
"""TeleCart Product Design V2 (Concept C, approved): component kit, full screen set, responsive and
localisation samples, and clickable prototype boards for the claude.ai design canvas.

Run:  python3 ds2.py <out-dir>
Reuses the Concept C helpers (palette, icons, page wrapper) from genc.py. All data is synthetic."""
import os, re, sys, json
HERE = os.path.dirname(os.path.abspath(__file__))
_argv = sys.argv[:]
sys.argv = [sys.argv[0], os.path.join(HERE, '_c_unused')]
exec(open(os.path.join(HERE, 'genc.py'), encoding='utf-8').read())   # defines LIGHT, DARK, IMG, I, ic, page, tag, ...
sys.argv = _argv
OUT = sys.argv[1]
GENC = dict(FILES)
LIGHT['ctrl'] = '#8A8A93'; DARK['ctrl'] = '#6A6A76'   # control boundary, >= 3:1 (WCAG 1.4.11)
FILES.clear()
MW, MH, DW, DH = 390, 844, 1440, 900

I.update({
 'link': '<path d="M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1"/><path d="M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1"/>',
 'copy': '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/>',
 'qr': '<path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h3v3h-3zM18 18h3v3h-3zM14 20h2M20 14v2"/>',
 'send': '<path d="M22 2 11 13M22 2l-7 20-4-9-9-4z"/>', 'mail': '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
 'phone': '<path d="M5 3h4l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 5a2 2 0 0 1 2-2z"/>',
 'card': '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20"/>', 'cash': '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="3"/>',
 'pin': '<path d="M12 21s-7-6.1-7-11a7 7 0 0 1 14 0c0 4.9-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>',
 'x': '<path d="M6 6l12 12M18 6 6 18"/>', 'minus': '<path d="M5 12h14"/>', 'image': '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-5-5L5 21"/>',
 'refresh': '<path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/>', 'wifi': '<path d="M2 2l20 20M8.5 16.5a5 5 0 0 1 7 0M5 12.9a10 10 0 0 1 4.2-2.6M19 12.9a10 10 0 0 0-2.2-1.6M12 20h.01"/>',
 'upload': '<path d="M12 15V3M7 8l5-5 5 5"/><path d="M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/>', 'chart': '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
 'tag': '<path d="M3 12V3h9l9 9-9 9z"/><circle cx="7.5" cy="7.5" r="1.5"/>', 'globe': '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
 'key': '<circle cx="8" cy="15" r="4"/><path d="m11 12 9-9M17 6l3 3"/>', 'scale': '<path d="M12 3v18M5 21h14M6 7h12M6 7l-3 7a3 3 0 0 0 6 0zM18 7l-3 7a3 3 0 0 0 6 0z"/>',
 'eye': '<path d="M2.5 12S6 5 12 5s9.5 7 9.5 7-3.5 7-9.5 7-9.5-7-9.5-7z"/><circle cx="12" cy="12" r="3"/>', 'grid': '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
 'archive': '<rect x="3" y="4" width="18" height="5" rx="1"/><path d="M5 9v11h14V9M10 13h4"/>', 'logout': '<path d="M15 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4M10 17l5-5-5-5M15 12H3"/>',
 'bank': '<path d="M3 10h18L12 4zM5 10v8M9 10v8M15 10v8M19 10v8M3 20h18"/>', 'history': '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5M12 7v5l3 2"/>',
 'bell': '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10 21h4"/>', 'calendar': '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/>',
})

# ---------------------------------------------------------------- state
T = LIGHT; KM = False
def use(theme, km=False):
    global T, KM
    T, KM = theme, km
def L(en, km=None):
    return km if (KM and km) else en
def fs():
    return font_stack(KM)
def lh(base=1.45):
    return 1.6 if KM else base

# ---------------------------------------------------------------- primitives
def esc_act(act):
    return f' data-act="{act}"' if act else ''

def btn(label, kind='primary', act=None, icon=None, h=46, full=False, size=15, r=None):
    r = r if r is not None else h // 2
    st = {'primary': f'background:{T["brand"]};color:#fff;border:0',
          'secondary': f'background:{T["surface"]};color:{T["ink"]};border:1px solid {T["line"]}',
          'quiet': f'background:transparent;color:{T["brandText"]};border:0',
          'danger': f'background:{T["dang"]};color:#fff;border:0',
          'danger2': f'background:{T["surface"]};color:{T["dang"]};border:1px solid {T["line"]}',
          'dark': f'background:{T["sel"]};color:{T["selText"]};border:0'}[kind]
    w = f'width:100%;min-height:{h}px;max-height:{h}px;' if full else ''
    ico = ic(icon, 17, 2) if icon else ''
    return (f'<button type="button"{esc_act(act)} style="{w}height:{h}px;padding:0 16px;border-radius:{r}px;{st};font-size:{size}px;font-weight:600;line-height:{lh(1.3)};'
            f'display:inline-flex;align-items:center;justify-content:center;gap:6px;white-space:nowrap;flex:{"1 1 0" if full else "none"}">{ico}{label}</button>')

def h1(text, sub=None, size=26):
    s = f'<span style="font-size:14px;line-height:{lh(1.5)};color:{T["ink2"]}">{sub}</span>' if sub else ''
    return (f'<div style="display:flex;flex-direction:column;gap:6px"><h1 style="margin:0;font-size:{size - (3 if KM else 0)}px;line-height:{lh(1.2)};'
            f'letter-spacing:{"0" if KM else "-0.025em"};font-weight:700">{text}</h1>{s}</div>')

def label(text, right=''):
    return (f'<div style="display:flex;align-items:baseline;justify-content:space-between;gap:8px"><h2 style="margin:0;font-size:13px;line-height:{lh(1.4)};font-weight:600;'
            f'color:{T["ink2"]};text-transform:{"none" if KM else "uppercase"};letter-spacing:{"0" if KM else ".04em"}">{text}</h2>{right}</div>')

def p(text, size=13, color=None, extra=''):
    return f'<p style="margin:0;font-size:{size}px;line-height:{lh(1.5)};color:{color or T["ink2"]};{extra}">{text}</p>'

def link(text, act=None):
    return f'<a href="#"{esc_act(act)} style="color:{T["brandText"]};font-weight:600">{text}</a>'

def thumb(key, size=48, r=12):
    return f'<img src="{IMG[key]}" alt="" style="width:{size}px;height:{size}px;border-radius:{r}px;object-fit:cover;flex:none;display:block">'

def ibox(icon, kind='neutral', size=38):
    col, bg = {'neutral': (T['ink2'], T['surface'] if T is DARK else '#EFEFEC'), 'brand': (T['brandText'], T['brandSoft']), 'ok': (T['succ'], T['succBg']),
               'warn': (T['warn'], T['warnBg']), 'dang': (T['dang'], T['dangBg'])}[kind]
    return f'<span style="width:{size}px;height:{size}px;border-radius:{size // 2}px;background:{bg};color:{col};display:flex;align-items:center;justify-content:center;flex:none">{ic(icon, size // 2, 2)}</span>'

def row(lead, title, meta='', trail='', chev=True, act=None, meta2='', pad=12, strong=True):
    m = f'<span style="font-size:13px;line-height:{lh(1.45)};color:{T["ink2"]}">{meta}</span>' if meta else ''
    m2 = f'<span style="font-size:13px;line-height:{lh(1.45)};color:{T["ink2"]}">{meta2}</span>' if meta2 else ''
    c = f'<span style="color:{T["ink3"]};display:flex;flex:none">{ic("chevR", 18, 2)}</span>' if chev else ''
    return (f'<a href="#"{esc_act(act)} style="display:flex;align-items:center;gap:12px;padding:{pad}px 0;border-bottom:1px solid {T["line"]}">{lead}'
            f'<span style="flex:1;min-width:0;display:flex;flex-direction:column;gap:1px"><span style="font-size:15px;line-height:{lh(1.4)};font-weight:{600 if strong else 500};'
            f'overflow:hidden;text-overflow:ellipsis;white-space:nowrap">{title}</span>{m}{m2}</span>{trail}{c}</a>')

def rows(*items):
    return f'<div style="display:flex;flex-direction:column;border-top:1px solid {T["line"]}">{"".join(items)}</div>'

def kv(k, v, bold=False, big=False):
    return (f'<div style="display:flex;justify-content:space-between;gap:12px;font-size:{16 if big else 14}px;line-height:{lh(1.5)};'
            f'{"font-weight:700;" if bold else ""}"><span style="color:{T["ink" if bold else "ink2"]}">{k}</span><span style="font-variant-numeric:tabular-nums;text-align:right">{v}</span></div>')

def field(lbl, value='', ph='', hint='', err='', prefix='', suffix='', focus=False, dis=False, h=50, multiline=False, trail=''):
    ring = (f'2px {T["dang"]}' if err else (f'2px {T["brand"]}' if focus else f'1px {T["ctrl"]}'))
    txt = value or f'<span style="color:{T["ink3"]}">{ph}</span>'
    pre = f'<span style="color:{T["ink3"]};flex:none">{prefix}</span>' if prefix else ''
    suf = f'<span style="color:{T["ink3"]};font-size:12px;font-weight:600;flex:none">{suffix}</span>' if suffix else ''
    hh = f'height:{h}px;' if not multiline else 'min-height:86px;align-items:flex-start;padding-top:12px;'
    below = ''
    if err:
        below = f'<span role="alert" style="display:flex;align-items:center;gap:5px;font-size:12px;line-height:{lh(1.4)};color:{T["dang"]}">{ic("alert", 13, 2.2)}{err}</span>'
    elif hint:
        below = f'<span style="font-size:12px;line-height:{lh(1.45)};color:{T["ink2"]}">{hint}</span>'
    return (f'<label style="display:flex;flex-direction:column;gap:6px"><span style="font-size:13px;line-height:{lh(1.4)};font-weight:600;color:{T["ink3"] if dis else T["ink"]}">{lbl}</span>'
            f'<span style="display:flex;align-items:center;gap:8px;{hh}padding-left:14px;padding-right:14px;border-radius:14px;background:{T["canvas"] if dis else T["field"]};'
            f'box-shadow:0 0 0 {ring};font-size:16px;line-height:{lh(1.4)};color:{T["ink3"] if dis else T["ink"]}">{pre}<span style="flex:1;min-width:0">{txt}</span>{suf}{trail}</span>{below}</label>')

def chips(items, sel=0, act_prefix=None):
    out = []
    for i, x in enumerate(items):
        on = (i == sel) if isinstance(sel, int) else (i in sel)
        stl = f'background:{T["sel"]};color:{T["selText"]};border:1px solid {T["sel"]}' if on else f'background:{T["surface"]};color:{T["ink"]};border:1px solid {T["line"]}'
        out.append(f'<button type="button" aria-pressed="{str(on).lower()}" style="height:36px;padding:0 14px;border-radius:18px;{stl};font-size:14px;font-weight:{600 if on else 500};white-space:nowrap;flex:none">{x}</button>')
    return f'<div style="display:flex;gap:8px;flex-wrap:wrap">{"".join(out)}</div>'

def seg(items, sel=0, w='100%'):
    cells = ''.join(f'<span role="tab" aria-selected="{str(i == sel).lower()}" style="flex:1;height:34px;border-radius:9px;display:flex;align-items:center;justify-content:center;gap:5px;'
                    f'font-size:13px;line-height:{lh(1.3)};font-weight:{600 if i == sel else 500};white-space:nowrap;padding:0 6px;'
                    f'{("background:" + T["raised"] + ";box-shadow:0 1px 2px rgb(0 0 0 / 12%)") if i == sel else ("color:" + T["ink2"])}">{x}</span>' for i, x in enumerate(items))
    return f'<div role="tablist" style="display:flex;padding:3px;border-radius:12px;background:{T["line"] if T is LIGHT else T["surface"]};width:{w};box-sizing:border-box">{cells}</div>'

def switch(on):
    return (f'<span role="switch" aria-checked="{str(on).lower()}" style="width:50px;height:30px;border-radius:15px;background:{T["brand"] if on else T["ctrl"]};padding:3px;'
            f'box-sizing:border-box;display:flex;justify-content:{"flex-end" if on else "flex-start"};flex:none"><span style="width:24px;height:24px;border-radius:12px;background:#fff;box-shadow:0 1px 3px rgb(0 0 0 / 25%)"></span></span>')

def stepper(n, small=False):
    s = 30 if small else 36
    return (f'<span style="display:inline-flex;align-items:center;gap:{8 if small else 12}px;padding:3px;border-radius:{s}px;box-shadow:0 0 0 1px {T["ctrl"]};background:{T["surface"]};flex:none">'
            f'<button type="button" aria-label="Decrease" style="width:{s}px;height:{s}px;border-radius:{s // 2}px;border:0;background:{T["canvas"]};font-size:17px;line-height:1">−</button>'
            f'<span style="font-size:16px;font-weight:600;font-variant-numeric:tabular-nums;min-width:22px;text-align:center">{n}</span>'
            f'<button type="button" aria-label="Increase" style="width:{s}px;height:{s}px;border-radius:{s // 2}px;border:0;background:{T["canvas"]};font-size:17px;line-height:1">+</button></span>')

def alert(kind, title, text='', icon='alert'):
    col, bg = {'warn': (T['warn'], T['warnBg']), 'dang': (T['dang'], T['dangBg']), 'ok': (T['succ'], T['succBg']), 'info': (T['brandText'], T['brandSoft'])}[kind]
    tx = f'<br><span style="color:{T["ink2"]}">{text}</span>' if text else ''
    return (f'<div role="{"alert" if kind == "dang" else "status"}" style="display:flex;gap:10px;padding:12px 14px;border-radius:14px;background:{bg};font-size:13px;line-height:{lh(1.5)}">'
            f'<span style="color:{col};display:flex;padding-top:1px;flex:none">{ic(icon, 17, 2)}</span><span><b style="color:{T["ink"]}">{title}</b>{tx}</span></div>')

def progress(done, total, label_text=''):
    segs = ''.join(f'<span style="flex:1;height:6px;border-radius:3px;background:{T["brand"] if i < done else T["line"]}"></span>' for i in range(total))
    return f'<div role="progressbar" aria-valuemin="0" aria-valuemax="{total}" aria-valuenow="{done}" aria-label="{label_text}" style="display:flex;gap:4px">{segs}</div>'

def toast(text, action=''):
    a = f'<span style="margin-left:auto;color:#8CB6FF;font-weight:600">{action}</span>' if action else ''
    return (f'<div role="status" style="position:absolute;left:16px;right:16px;bottom:104px;display:flex;align-items:center;gap:10px;padding:12px 14px;border-radius:14px;'
            f'background:#111113;color:#fff;font-size:14px;font-weight:500;box-shadow:0 10px 30px rgb(0 0 0 / 25%);z-index:5"><span style="width:22px;height:22px;border-radius:11px;'
            f'background:#127A3D;display:flex;align-items:center;justify-content:center;flex:none">{ic("check", 14, 3)}</span>{text}{a}</div>')

def timeline(steps):
    """steps: list of (title, meta, state) with state done|now|todo|stop"""
    out = []
    for i, (title, meta, st) in enumerate(steps):
        last = i == len(steps) - 1
        dot = {'done': f'<span style="width:22px;height:22px;border-radius:11px;background:{T["succ"]};color:{T["canvas"]};display:flex;align-items:center;justify-content:center">{ic("check", 13, 3)}</span>',
               'now': f'<span style="width:22px;height:22px;border-radius:11px;background:{T["brandSoft"]};display:flex;align-items:center;justify-content:center"><span style="width:10px;height:10px;border-radius:5px;background:{T["brand"]}"></span></span>',
               'todo': f'<span style="width:22px;height:22px;border-radius:11px;box-shadow:inset 0 0 0 2px {T["line"]}"></span>',
               'stop': f'<span style="width:22px;height:22px;border-radius:11px;background:{T["dangBg"]};color:{T["dang"]};display:flex;align-items:center;justify-content:center">{ic("x", 13, 3)}</span>'}[st]
        ln = '' if last else f'<span style="flex:1;width:2px;min-height:14px;background:{T["succ"] if st == "done" else T["line"]}"></span>'
        col = T['ink'] if st in ('done', 'now', 'stop') else T['ink3']
        mt = f'<span style="font-size:13px;line-height:{lh(1.45)};color:{T["ink2"]}">{meta}</span>' if meta else ''
        out.append(f'<li style="display:flex;gap:12px"><span style="display:flex;flex-direction:column;align-items:center;gap:4px;flex:none">{dot}{ln}</span>'
                   f'<span style="display:flex;flex-direction:column;gap:1px;padding-bottom:{0 if last else 14}px"><span style="font-size:15px;line-height:{lh(1.4)};font-weight:{700 if st == "now" else 600};color:{col}">{title}</span>{mt}</span></li>')
    return f'<ol style="list-style:none;margin:0;padding:0">{"".join(out)}</ol>'

def qr(size=180, seed=7):
    """Abstract sample pattern. Deliberately NOT a scannable or payable code."""
    n = 21; cell = size / n; rects = []
    x = seed
    for r in range(n):
        for c in range(n):
            x = (x * 1103515245 + 12345) & 0x7fffffff
            finder = (r < 7 and c < 7) or (r < 7 and c > 13) or (r > 13 and c < 7)
            if finder:
                rr, cc = r % 14 if r > 13 else r, c % 14 if c > 13 else c
                on = rr in (0, 6) or cc in (0, 6) or (2 <= rr <= 4 and 2 <= cc <= 4)
            else:
                on = (x >> 16) & 1
            if on:
                rects.append(f'<rect x="{c * cell:.1f}" y="{r * cell:.1f}" width="{cell + .3:.1f}" height="{cell + .3:.1f}"/>')
    return (f'<svg role="img" aria-label="Sample QR placeholder, not a real payment code" width="{size}" height="{size}" viewBox="0 0 {size} {size}" fill="#111113">'
            f'{"".join(rects)}</svg>')

# ---------------------------------------------------------------- telegram chrome and frames
def tgh(back=False, title='TeleCart'):
    left = (f'<span data-act="back" style="display:flex;align-items:center;gap:2px;color:{T["tgLink"]};font-size:16px;cursor:pointer">{ic("back", 20, 2.2)}Back</span>'
            if back else f'<span style="color:{T["tgLink"]};font-size:16px">Close</span>')
    return (f'<div style="height:56px;flex:none;display:flex;align-items:center;justify-content:space-between;padding:0 16px;background:{T["canvas"]};font-family:Inter,system-ui,sans-serif">'
            f'{left}<div style="display:flex;flex-direction:column;align-items:center"><span style="font-weight:600;font-size:16px;color:{T["ink"]}">{title}</span>'
            f'<span style="font-size:12px;color:{T["ink3"]}">mini app</span></div><span aria-hidden="true" style="width:28px;height:28px;border-radius:14px;border:1.5px solid {T["tgLink"]};'
            f'display:flex;align-items:center;justify-content:center;color:{T["tgLink"]};font-size:13px">···</span></div>')

def bb(primary=None, secondary=None, note='', icon=None, pdis=False, sec_act='secondary'):
    """Telegram BottomButton (+ SecondaryButton). Drawn as Telegram renders them."""
    if not primary and not secondary:
        return ''
    n = f'<span style="width:100%;text-align:center;font-size:12px;line-height:{lh(1.4)};color:{T["ink2"]};margin-bottom:2px">{note}</span>' if note else ''
    s = (f'<div data-act="{sec_act}" role="button" style="flex:1;height:50px;border-radius:14px;background:{T["surface"]};border:1px solid {T["line"]};box-sizing:border-box;font-size:16px;'
         f'font-weight:600;display:flex;align-items:center;justify-content:center;cursor:pointer;line-height:{lh(1.3)};text-align:center;padding:0 8px">{secondary}</div>') if secondary else ''
    pb = (T['line'], T['ink3']) if pdis else (T['brand'], '#fff')
    pr = (f'<div data-act="primary" role="button" style="flex:{1.3 if secondary else 1};height:50px;border-radius:14px;background:{pb[0]};color:{pb[1]};font-size:16px;font-weight:600;'
          f'display:flex;align-items:center;justify-content:center;gap:6px;cursor:pointer;line-height:{lh(1.3)};text-align:center;padding:0 8px">{ic(icon, 18, 2.2) if icon else ""}{primary}</div>') if primary else ''
    return (f'<div style="flex:none;display:flex;flex-wrap:wrap;gap:8px;padding:10px 16px 28px;background:{T["canvas"]};border-top:1px solid {T["line"]}">{n}{s}{pr}</div>')

SELLER_TABS = [('home', 'Home', 'ទំព័រដើម'), ('box', 'Products', 'ផលិតផល'), ('stock', 'Stock', 'ស្តុក'), ('orders', 'Orders', 'ការបញ្ជាទិញ')]
CUST_TABS = [('store', 'Store', 'ហាង'), ('cart', 'Cart', 'កន្ត្រក'), ('orders', 'My orders', 'ការបញ្ជាទិញ')]

def tabs(kind, active, badges=None):
    items = SELLER_TABS if kind == 'seller' else CUST_TABS
    badges = badges or {}
    return tabbar(T, [(i, L(en, km), badges.get(n, '')) for n, (i, en, km) in enumerate(items)], active, KM)

def mobile(content, back=False, bottom='', tabbar_html='', w=None, h=None, overlay='', gap=20, pad='4px 20px 24px', scroll_hint=False):
    w = w or MW; h = h or MH
    pb = '110px' if tabbar_html else '0'
    return (f'<div style="width:{w}px;height:{h}px;position:relative;display:flex;flex-direction:column;background:{T["canvas"]};color:{T["ink"]};font-family:{fs()};overflow:hidden">'
            f'{tgh(back)}<main style="flex:1;min-height:0;overflow:hidden;display:flex;flex-direction:column;gap:{gap}px;padding:{pad};padding-bottom:{pb if tabbar_html else "16px"}">{content}</main>'
            f'{bottom}{tabbar_html}{overlay}</div>')

def sheet(title, inner, h=None, sub=''):
    s = f'<span style="font-size:13px;line-height:{lh(1.45)};color:{T["ink2"]}">{sub}</span>' if sub else ''
    return (f'<div style="position:absolute;inset:0;background:rgb(0 0 0 / 42%);z-index:4"></div>'
            f'<div role="dialog" aria-modal="true" aria-label="{re.sub("<[^>]+>", "", title)}" style="position:absolute;left:0;right:0;bottom:0;z-index:5;padding:10px 20px 28px;border-radius:22px 22px 0 0;'
            f'background:{T["raised"]};display:flex;flex-direction:column;gap:16px;{"height:" + str(h) + "px;box-sizing:border-box;" if h else ""}">'
            f'<span aria-hidden="true" style="align-self:center;width:36px;height:5px;border-radius:3px;background:{T["line"]}"></span>'
            f'<div style="display:flex;flex-direction:column;gap:2px"><span style="font-size:19px;line-height:{lh(1.3)};font-weight:700">{title}</span>{s}</div>{inner}</div>')

def sk(w='100%', h=12):
    return f'<span style="display:block;width:{w};height:{h}px;border-radius:{h // 2}px;background:{T["line"]}"></span>'

def empty(icon, title, text, action=''):
    return (f'<div style="flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;text-align:center;padding:0 12px">'
            f'<span style="width:64px;height:64px;border-radius:20px;background:{T["brandSoft"]};color:{T["brandText"]};display:flex;align-items:center;justify-content:center">{ic(icon, 28, 1.6)}</span>'
            f'<span style="font-size:19px;line-height:{lh(1.3)};font-weight:700">{title}</span><span style="font-size:14px;line-height:{lh(1.5)};color:{T["ink2"]};max-width:290px">{text}</span>{action}</div>')

# ---------------------------------------------------------------- artboard registry
BOARDS = []      # (file, title, w, h, page, group)
BODIES = {}      # file -> body html (for prototypes)
def reg(file, title, body, w=390, h=844, pg='seller', group='', lang=None, css=''):
    lang = lang or ('km' if KM else 'en')
    if (w, h) == (390, 844): w, h = MW, MH
    if (w, h) == (1440, 900): w, h = DW, DH
    FILES[file] = page(title, lang, w, h, body, css)
    BODIES[file] = body
    BOARDS.append((file, title, w, h, pg, group))

# ================================================================ SELLER MINI APP
def sm_welcome():
    c = (f'<div style="flex:1;display:flex;flex-direction:column;justify-content:center;gap:28px">'
         f'<div style="display:flex;gap:10px">{"".join(f"<span style=\"flex:1;aspect-ratio:4/5;border-radius:16px;overflow:hidden;transform:translateY({o}px)\">{thumb(k, 999, 16).replace("width:999px;height:999px", "width:100%;height:100%")}</span>" for k, o in [("scarf", 10), ("bag", -6), ("cup", 14)])}</div>'
         + h1(L('Create your store in Telegram', 'បង្កើតហាងរបស់អ្នកក្នុង Telegram'), L('Add products, share one link and start selling. No website or computer needed.', 'បន្ថែមផលិតផល ចែករំលែកតំណមួយ ហើយចាប់ផ្តើមលក់។ មិនត្រូវការគេហទំព័រ ឬកុំព្យូទ័រ។'), 30)
         + f'<div style="display:flex;flex-direction:column;gap:10px">'
         + ''.join(f'<span style="display:flex;align-items:center;gap:10px;font-size:14px;line-height:{lh(1.45)}">{ibox(i, "brand", 30)}{x}</span>' for i, x in [
             ('user', L('Signed in with your Telegram account', 'ចូលដោយគណនី Telegram របស់អ្នក')), ('clock', L('Set up in about 5 minutes; save and finish later', 'រៀបចំប្រហែល ៥ នាទី')), ('shield', L('Payments go straight to you; TeleCart never holds your money', 'ការទូទាត់ទៅអ្នកផ្ទាល់'))])
         + '</div></div>')
    reg('SM-01-Welcome.dc.html', 'SM-01 Welcome', mobile(c, bottom=bb(L('Start selling', 'ចាប់ផ្តើមលក់'), L('I have an account', 'ខ្ញុំមានគណនី'))), group='Onboarding')

def sm_link():
    c = (h1('Link your existing account', 'Use the username and password from the TeleCart website once. After that, Telegram signs you in.')
         + field('Username', 'sokha.crafts') + field('Password', '••••••••••', trail=f'<span style="color:{T["ink3"]};display:flex">{ic("eye", 18)}</span>', focus=True)
         + alert('info', 'Linking is explicit and can be undone', 'Account → Telegram link → Unlink. We tell you on Telegram and by email when an account is linked.', 'link')
         + p(f'Forgot your password? {link("Reset it by email")}'))
    reg('SM-02-LinkAccount.dc.html', 'SM-02 Link existing account', mobile(c, back=True, bottom=bb('Link account')), group='Onboarding')

def sm_setup_name():
    c = (f'<div style="display:flex;flex-direction:column;gap:10px">{progress(1, 6, "Step 1 of 6")}<span style="font-size:12px;color:{T["ink2"]}">Step 1 of 6 · saved automatically</span></div>'
         + h1('Name your store', 'You can change this later.')
         + field('Store name', 'Sokha Crafts', focus=True)
         + field('Store link', 'sokha-crafts', prefix='t.me/TeleCartBot?start=', hint='Letters, numbers and dashes. Customers see this link.', trail=f'<span style="color:{T["succ"]};display:flex">{ic("check", 18, 2.4)}</span>')
         + field('What do you sell? (optional)', 'Handmade krama, rattan bags and tea cups', multiline=True)
         + f'<div style="display:flex;align-items:center;gap:12px"><span style="width:64px;height:64px;border-radius:18px;border:1.5px dashed {T["ink3"]};display:flex;align-items:center;justify-content:center;color:{T["ink2"]}">{ic("camera", 22)}</span>'
         + f'<span style="display:flex;flex-direction:column"><span style="font-size:15px;font-weight:600">Add a logo</span><span style="font-size:13px;color:{T["ink2"]}">Optional · square photo works best</span></span></div>')
    reg('SM-04a-SetupName.dc.html', 'SM-04 Setup · Store name and link', mobile(c, back=True, bottom=bb('Save and continue', 'Skip for now')), group='Store setup')

def sm_setup_pay():
    opt = lambda icon, t1, t2, on, extra='': (f'<div style="display:flex;flex-direction:column;gap:10px;padding:14px;border-radius:16px;background:{T["surface"]};box-shadow:0 0 0 {"2px " + T["brand"] if on else "1px " + T["line"]}">'
                                            f'<div style="display:flex;align-items:center;gap:12px">{ibox(icon, "brand" if on else "neutral")}<span style="flex:1;display:flex;flex-direction:column"><span style="font-size:15px;font-weight:600">{t1}</span>'
                                            f'<span style="font-size:13px;line-height:1.45;color:{T["ink2"]}">{t2}</span></span>{switch(on)}</div>{extra}</div>')
    khqr = f'<div style="display:flex;align-items:center;gap:10px;padding-top:4px"><span style="width:44px;height:44px;border-radius:10px;background:#fff;box-shadow:0 0 0 1px {T["line"]};display:flex;align-items:center;justify-content:center">{qr(34)}</span><span style="flex:1;display:flex;flex-direction:column;gap:4px;align-items:flex-start"><span style="font-size:13px;line-height:1.45;color:{T["ink2"]}">QR uploaded. TeleCart checks it before customers see it.</span>{tag(T, "neutral", "Waiting for TeleCart", "clock")}</span></div>'
    c = (f'<div style="display:flex;flex-direction:column;gap:10px">{progress(3, 6, "Step 3 of 6")}<span style="font-size:12px;color:{T["ink2"]}">Step 3 of 6</span></div>'
         + h1('How do customers pay you?', 'Money goes directly to you. You confirm each payment yourself.')
         + opt('qr', 'KHQR', 'Customers scan your own bank QR', True, khqr)
         + opt('bank', 'Bank transfer', 'Show your account name and number', False)
         + opt('cash', 'Cash on delivery or pickup', 'Customer pays when they receive the order', True)
         + p('Changing payment details later asks for your password, to protect your money.', 12))
    reg('SM-04b-SetupPayments.dc.html', 'SM-04 Setup · Payments', mobile(c, back=True, bottom=bb('Save and continue', 'Skip for now')), group='Store setup')

def sm_setup_delivery():
    c = (f'<div style="display:flex;flex-direction:column;gap:10px">{progress(4, 6, "Step 4 of 6")}<span style="font-size:12px;color:{T["ink2"]}">Step 4 of 6</span></div>'
         + h1('Delivery and pickup', 'Turn on at least one.')
         + f'<div style="display:flex;align-items:center;gap:12px">{ibox("truck", "brand")}<span style="flex:1;display:flex;flex-direction:column"><span style="font-size:15px;font-weight:600">I deliver</span><span style="font-size:13px;color:{T["ink2"]}">You or your courier bring the order</span></span>{switch(True)}</div>'
         + f'<div style="display:flex;gap:10px"><div style="flex:1">{field("Delivery fee", "1.50", prefix="$", suffix="USD")}</div><div style="flex:1">{field("Areas", "Phnom Penh")}</div></div>'
         + f'<div style="display:flex;align-items:center;gap:12px;padding-top:6px;border-top:1px solid {T["line"]}">{ibox("pin", "brand")}<span style="flex:1;display:flex;flex-direction:column;padding-top:10px"><span style="font-size:15px;font-weight:600">Customers can pick up</span><span style="font-size:13px;color:{T["ink2"]}">Free · at your shop or market stall</span></span>{switch(True)}</div>'
         + field('Pickup place', '', ph='e.g. Stall 14, Russian Market', err='Add the place where customers collect orders')
         + field('Collect within', '3 days', hint='After this, you may cancel uncollected orders. Customers see this before ordering.'))
    reg('SM-04c-SetupDelivery.dc.html', 'SM-04 Setup · Delivery and pickup (validation error)', mobile(c, back=True, bottom=bb('Save and continue', 'Skip for now'), gap=16), group='Store setup')

def sm_setup_email():
    c = (f'<div style="display:flex;flex-direction:column;gap:10px">{progress(6, 6, "Step 6 of 6")}<span style="font-size:12px;color:{T["ink2"]}">Step 6 of 6 · last step</span></div>'
         + h1('Add a recovery email', 'If you lose access to Telegram, this email gets you back into your store. Required before your store goes live.')
         + field('Email', 'sokha@example.com', focus=True)
         + alert('ok', 'Code sent to sokha@example.com', 'Enter the 6-digit code from the email.', 'mail')
         + f'<div style="display:flex;gap:8px" aria-label="Verification code">' + ''.join(f'<span style="flex:1;height:54px;border-radius:12px;background:{T["field"]};box-shadow:0 0 0 {"2px " + T["brand"] if i == 4 else "1px " + T["line"]};display:flex;align-items:center;justify-content:center;font-size:22px;font-weight:600;font-variant-numeric:tabular-nums">{d}</span>' for i, d in enumerate(['4', '8', '2', '0', '', '']))
         + '</div>' + p(f'No email? Check spam, or {link("send a new code")} in 0:42.'))
    reg('SM-04d-SetupRecoveryEmail.dc.html', 'SM-04 Setup · Recovery email', mobile(c, back=True, bottom=bb('Confirm email', pdis=True)), group='Store setup')

def sm_verification():
    c = (h1('Verify your identity', 'TeleCart checks every seller before their store can take orders. This protects your customers.')
         + timeline([('Phone number', 'Shared from Telegram · +855 •• ••• 214', 'done'), ('Your details', 'Name and ID photo sent', 'done'),
                     ('TeleCart review', 'Usually within 1 working day. You can keep setting up your store meanwhile.', 'now'), ('Ready to sell', '', 'todo')])
         + alert('info', 'Nothing to do now', 'We will message you on Telegram when the review is finished.', 'bell')
         + f'<div style="margin-top:auto">' + alert('dang', 'Example of a returned application', 'The ID photo was blurry. Take a new photo in good light. Everything else is kept.', 'alert') + '</div>')
    reg('SM-19-Verification.dc.html', 'SM-19 Verification · waiting and changes requested', mobile(c, back=True, bottom=bb('Continue store setup')), group='Onboarding')

def sm_home_new():
    steps = [('Name and link', 'Done', 'ok'), ('Identity check', 'Waiting for TeleCart', 'neutral'), ('Payments', 'Done', 'ok'), ('Delivery or pickup', 'To do', 'warn'), ('First product', 'To do', 'warn'), ('Recovery email', 'To do', 'warn')]
    lst = ''.join(row(ibox('check' if k == 'ok' else ('clock' if k == 'neutral' else 'plus'), 'ok' if k == 'ok' else ('neutral' if k == 'neutral' else 'brand'), 32), n, '', tag(T, k, s) if k != 'ok' else f'<span style="font-size:13px;color:{T["succ"]};font-weight:600">{s}</span>', chev=k == 'warn', act='step' if n == 'Delivery or pickup' else None, pad=10) for n, s, k in steps)
    c = (f'<div style="display:flex;align-items:center;gap:12px">{thumb("logo", 40, 12)}<span style="flex:1;display:flex;flex-direction:column"><span style="font-size:12px;color:{T["ink2"]}">Welcome, Sokha</span><span style="font-size:17px;font-weight:600">Sokha Crafts {tag(T, "neutral", "Not live yet")}</span></span></div>'
         + h1('3 steps to go', 'Then share your link and start selling.', 30)
         + f'<div style="display:flex;flex-direction:column;gap:8px">{progress(3, 6, "3 of 6 done")}</div>' + rows(lst))
    reg('SM-03a-HomeNewSeller.dc.html', 'SM-03 Home · new seller (setup)', mobile(c, tabbar_html=tabs('seller', 0)), group='Home')

def sm_share():
    base = mobile(h1('Sokha Crafts') + p('Your store is live.'), tabbar_html=tabs('seller', 0))
    inner = (f'<div style="display:flex;align-items:center;gap:12px;padding:12px;border-radius:14px;background:{T["canvas"]}">{thumb("logo", 44, 12)}<span style="flex:1;min-width:0;display:flex;flex-direction:column"><span style="font-size:15px;font-weight:600">Sokha Crafts</span><span style="font-size:13px;color:{T["ink2"]};white-space:nowrap;overflow:hidden;text-overflow:ellipsis">t.me/TeleCartBot?start=sokha-crafts</span></span></div>'
             + f'<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px">'
             + ''.join(f'<button type="button"{esc_act(a)} style="display:flex;flex-direction:column;align-items:center;gap:8px;padding:14px 6px;border-radius:16px;border:1px solid {T["line"]};background:{T["surface"]};font-size:13px;font-weight:600">{ibox(i, "brand", 44)}{x}</button>' for i, x, a in [('send', 'Share to a chat', 'primary'), ('copy', 'Copy link', None), ('qr', 'Show QR code', None)])
             + '</div>' + p('"Share to a chat" opens Telegram\'s own chat picker. You choose where it goes.', 12))
    reg('SM-05-ShareSheet.dc.html', 'SM-05 Share store (sheet)', base.replace('</div>' * 0, '')[:-6] + sheet('Share your store', inner) + '</div>', group='Home')

def sm_products_empty():
    c = h1('Products') + empty('box', 'No products yet', 'Add your first product. A photo, a name and a price are enough. It takes about 30 seconds.', btn('Add product', icon='plus', act='primary'))
    reg('SM-06a-ProductsEmpty.dc.html', 'SM-06 Products · empty', mobile(c, tabbar_html=tabs('seller', 1)), group='Products')

def sm_products_filter():
    base = mobile(h1('Products') + rows(*[row(thumb(k, 56, 14), n, m) for k, n, m in [('tee', 'Indigo cotton T-shirt', '$12.00 · 6 options'), ('bag', 'Rattan round bag', '$24.00')]]), tabbar_html=tabs('seller', 1))
    inner = (label('Show') + chips(['All', 'In store', 'Drafts', 'Hidden'], 1) + label('Stock') + chips(['Any', 'Running low', 'Sold out'], 0)
             + label('Category') + chips(['All', 'Clothes', 'Bags', 'Kitchen', 'Home'], 0) + label('Sort') + seg(['Newest', 'Name', 'Price', 'Stock'])
             + f'<div style="display:flex;gap:8px">{btn("Clear", "secondary", full=True)}{btn("Show 9 products", full=True, act="primary")}</div>')
    reg('SM-06b-ProductsFilter.dc.html', 'SM-06 Products · filter sheet', base[:-6] + sheet('Filter products', inner) + '</div>', group='Products')

def sm_add_variants():
    sizes = chips(['S', 'M', 'L', 'XL', '+ Add'], [0, 1, 2])
    cols = chips(['Indigo', 'Sand', 'Charcoal', '+ Add'], [0, 1])
    grid_rows = ''.join(f'<div style="display:grid;grid-template-columns:1fr 92px 108px;gap:8px;align-items:center;padding:8px 0;border-bottom:1px solid {T["line"]}"><span style="font-size:14px;font-weight:500">{v}</span>'
                        f'<span style="height:38px;border-radius:10px;box-shadow:0 0 0 1px {T["ctrl"]};background:{T["field"]};display:flex;align-items:center;padding:0 10px;font-size:15px;font-variant-numeric:tabular-nums"><span style="color:{T["ink3"]}">$</span>&nbsp;{pr}</span>{stepper(s, True)}</div>'
                        for v, pr, s in [('S · Indigo', '12.00', 8), ('M · Indigo', '12.00', 15), ('L · Indigo', '12.00', 6), ('S · Sand', '12.00', 0)])
    c = (h1('Options', 'Indigo cotton T-shirt') + label('Size') + sizes + label('Colour') + cols
         + label('6 combinations', f'<span style="font-size:13px;color:{T["brandText"]};font-weight:600">Same price for all</span>')
         + f'<div style="display:flex;flex-direction:column;margin-top:-10px">{grid_rows}<span style="font-size:13px;color:{T["ink2"]};padding-top:8px">+ 2 more · scroll</span></div>')
    reg('SM-09-ProductOptions.dc.html', 'SM-09 Add product · options and stock grid', mobile(c, back=True, bottom=bb('Save options'), gap=14), group='Products')

def sm_add_error():
    c = (h1('New product')
         + f'<div style="display:flex;gap:10px"><span style="position:relative;width:110px;height:138px;border-radius:16px;overflow:hidden;flex:none">{thumb("cup", 110, 0).replace("height:110px", "height:138px")}'
         + f'<span style="position:absolute;inset:0;background:rgb(0 0 0 / 45%);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;color:#fff;font-size:12px;font-weight:600">{ic("refresh", 20, 2)}Retry upload</span></span>'
         + f'<div style="flex:1;display:flex;flex-direction:column;gap:8px;justify-content:center">' + alert('dang', 'Photo didn\'t upload', 'Weak connection. Your other details are kept.', 'wifi') + '</div></div>'
         + field('Product name', 'Celadon tea cup') + f'<div style="display:flex;gap:10px"><div style="flex:1">{field("Price", "", prefix="$", suffix="USD", err="Enter a price above $0")}</div><div style="flex:1">{field("Stock", "20")}</div></div>'
         + p(f'Photo picker not opening in your Telegram? {link("Send the photo to the TeleCart bot")} and it appears here.', 12))
    reg('SM-07b-AddProductErrors.dc.html', 'SM-07 Add product · upload and validation errors', mobile(c, back=True, bottom=bb('Add to store', 'Save as draft'), gap=16), group='Products')

def sm_product_edit():
    c = (f'<div style="display:flex;gap:12px;align-items:center">{thumb("candle", 72, 16)}<div style="flex:1;display:flex;flex-direction:column;gap:4px"><h1 style="margin:0;font-size:22px;line-height:1.25;letter-spacing:-0.02em">Lotus soy candle</h1>'
         + f'<span>{tag(T, "neutral", "Hidden from store", "eyeoff")}</span></div><button type="button" data-act="menu" aria-label="More actions" style="width:40px;height:40px;border-radius:20px;border:1px solid {T["line"]};background:{T["surface"]};display:flex;align-items:center;justify-content:center">{ic("more", 20)}</button></div>'
         + alert('info', 'Customers can\'t see this product', 'Show it again whenever you are ready. Nothing else changes.', 'eyeoff')
         + f'<div style="display:flex;gap:10px"><div style="flex:1">{field("Price", "11.00", prefix="$")}</div><div style="flex:1">{field("Stock", "9")}</div></div>'
         + rows(row(ibox('image', 'neutral', 32), 'Photos', '3 photos'), row(ibox('list', 'neutral', 32), 'Description and category', 'Home · 120 words'), row(ibox('globe', 'neutral', 32), 'Khmer name', 'ទៀនក្រអូបផ្កាឈូក')))
    sh = sheet('Lotus soy candle', rows(row(ibox('eye', 'brand', 32), 'Show again', 'Customers can see and buy it', chev=False, act='primary'),
                                        row(ibox('copy', 'neutral', 32), 'Duplicate', 'Start a new product from this one', chev=False),
                                        row(ibox('archive', 'dang', 32), f'<span style="color:{T["dang"]}">Archive permanently</span>', 'Removes it for good. Asks first.', chev=False, act='archive')))
    reg('SM-08-ProductHiddenMenu.dc.html', 'SM-08 Product · hidden, actions menu', mobile(c, back=True, overlay=sh), group='Products')

def sm_archive():
    base = mobile(h1('Lotus soy candle'), back=True)
    inner = (p('It leaves your store for good and can\'t be shown again. Past orders keep their records. Stock history is kept.', 14)
             + alert('warn', '1 open order includes this product', 'That order continues normally.')
             + f'<div style="display:flex;flex-direction:column;gap:8px">{btn("Archive permanently", "danger", full=True, h=50, r=14, act="primary")}{btn("Keep product", "secondary", full=True, h=50, r=14)}</div>')
    reg('SM-08b-ArchiveConfirm.dc.html', 'SM-08 Archive permanently (confirmation)', base[:-6] + sheet('Archive “Lotus soy candle” permanently?', inner) + '</div>', group='Products')

def sm_stock():
    grp = lambda key, name, vs: (f'<div style="display:flex;flex-direction:column;padding:12px 0;border-bottom:1px solid {T["line"]}"><div style="display:flex;align-items:center;gap:12px;padding-bottom:6px">{thumb(key, 40, 10)}<span style="flex:1;font-size:15px;font-weight:600">{name}</span></div>'
                                 + ''.join(f'<div data-act="open" style="display:flex;align-items:center;gap:10px;padding:6px 0 6px 52px"><span style="flex:1;display:flex;flex-direction:column"><span style="font-size:14px">{v}</span>{("<span style=\"font-size:12px;color:" + T["ink2"] + "\">" + r + " reserved for orders</span>") if r else ""}</span>{tg}{stepper(n, True)}</div>'
                                           for v, n, r, tg in vs) + '</div>')
    c = (h1('Stock') + f'<div style="display:flex;gap:8px;align-items:center"><span style="flex:1;display:flex;align-items:center;gap:8px;height:44px;padding:0 14px;border-radius:22px;background:{T["surface"]};box-shadow:0 0 0 1px {T["line"]};color:{T["ink3"]}">{ic("search", 18)}Search products</span></div>'
         + chips(['All', 'Running low · 3', 'Sold out · 2'], 0)
         + f'<div style="display:flex;flex-direction:column;border-top:1px solid {T["line"]};margin-top:-6px">'
         + grp('tee', 'Indigo cotton T-shirt', [('S · Indigo', 8, '', ''), ('M · Indigo', 15, '2', ''), ('S · Sand', 0, '', tag(T, 'dang', 'Sold out'))])
         + grp('bag', 'Rattan round bag', [('One size', 2, '1', tag(T, 'warn', 'Low'))]) + '</div>')
    reg('SM-10-Stock.dc.html', 'SM-10 Stock', mobile(c, tabbar_html=tabs('seller', 2), gap=16), group='Stock')

def sm_set_stock():
    base = mobile(h1('Stock'), tabbar_html=tabs('seller', 2))
    inner = (f'<div style="display:flex;align-items:center;gap:12px">{thumb("tee", 44, 10)}<span style="flex:1;display:flex;flex-direction:column"><span style="font-size:15px;font-weight:600">Indigo cotton T-shirt</span><span style="font-size:13px;color:{T["ink2"]}">M · Indigo · 2 reserved for orders</span></span></div>'
             + seg(['Add', 'Remove', 'Set exact'], 0)
             + f'<div style="display:flex;align-items:center;justify-content:space-between"><span style="font-size:15px;color:{T["ink2"]}">15 → <b style="color:{T["ink"]};font-size:20px">25</b></span>{stepper("+10")}</div>'
             + label('Reason') + chips(['New stock arrived', 'Sold outside TeleCart', 'Damaged or lost', 'Correction'], 0)
             + p('The reason is saved in stock history. Stock reserved for open orders can\'t be removed.', 12)
             + btn('Save stock', full=True, h=50, r=14, act='primary'))
    reg('SM-11-SetStock.dc.html', 'SM-11 Set stock (sheet)', base[:-6] + sheet('Change stock', inner) + '</div>', group='Stock')

def sm_stock_history():
    ev = [('+10', 'New stock arrived', 'Today 14:05 · you', 'ok'), ('−1', 'Order #1041 collected', 'Today 11:20', 'neutral'), ('−2', 'Damaged or lost', 'Mon 9:12 · you · "torn seam"', 'dang'),
          ('+15', 'New stock arrived', 'Sat 16:40 · you', 'ok'), ('= 8', 'Correction', '12 Dec · you · counted shelf', 'neutral')]
    c = (h1('Stock history', 'Indigo cotton T-shirt · M · Indigo') + chips(['All changes', 'By you', 'From orders'], 0)
         + rows(*[row(f'<span style="width:48px;font-size:16px;font-weight:700;font-variant-numeric:tabular-nums;color:{T["succ"] if k == "ok" else (T["dang"] if k == "dang" else T["ink"])}">{d}</span>', r, m, chev=False) for d, r, m, k in ev])
         + p('History can\'t be edited or deleted.', 12))
    reg('SM-12-StockHistory.dc.html', 'SM-12 Stock history', mobile(c, back=True), group='Stock')

ORD = [('1043', 'Bopha', '1 item · $9.50 · Pickup', 'New', 'brand', 'Waiting 4 min'),
       ('1042', 'Dara', '2 items · $37.50 · KHQR', 'Check payment', 'warn', 'Proof sent 12 min ago'),
       ('1040', 'Sophea', '3 items · $41.50 · Delivery', 'To prepare', 'neutral', 'Paid · accepted today'),
       ('1039', 'Vanna', '1 item · $24.00 · Pickup', 'Ready for pickup', 'ok', 'Collect by Fri 20 Dec')]

def sm_orders():
    c = (h1('Orders') + seg(['Needs action · 2', 'In progress · 2', 'Done'], 0)
         + rows(*[row(ibox('orders' if k != 'warn' else 'alert', k if k != 'neutral' else 'neutral'), f'#{n} · {nm}', m, tag(T, k, s), act={'1042': 'open', '1043': 'new'}.get(n), meta2=w) for n, nm, m, s, k, w in ORD]))
    reg('SM-13-Orders.dc.html', 'SM-13 Orders', mobile(c, tabbar_html=tabs('seller', 3, {3: '2'})), group='Orders')

def order_items(scale=1):
    return rows(row(thumb('tee', 48, 12), L('Indigo cotton T-shirt', 'អាវយឺតកប្បាសពណ៌ខៀវ'), L('M · Indigo · × 1', 'M · ខៀវ · × ១'), '<span style="font-weight:600">$12.00</span>', chev=False, pad=10),
                row(thumb('bag', 48, 12), L('Rattan round bag', 'កាបូបផ្តៅមូល'), '× 1', '<span style="font-weight:600">$24.00</span>', chev=False, pad=10))

def sm_order_new():
    c = (h1(L('Order #1043', 'ការបញ្ជាទិញ #1043'), L('Bopha · placed 4 minutes ago', 'បុប្ផា · ៤ នាទីមុន')) + f'<div style="display:flex;gap:6px">{tag(T, "brand", L("New", "ថ្មី"))}{tag(T, "neutral", L("Pickup", "មកយកផ្ទាល់"), "pin")}</div>'
         + rows(row(thumb('scarf', 48, 12), L('Silk krama scarf', 'ក្រមាសូត្រ'), L('Red check · × 1', 'ក្រហម · × ១'), '<span style="font-weight:600">$9.50</span>', chev=False, pad=10))
         + f'<div style="display:flex;flex-direction:column;gap:6px">{kv(L("Pickup", "មកយកផ្ទាល់"), L("Free", "ឥតគិតថ្លៃ"))}{kv(L("Total", "សរុប"), "$9.50", True, True)}{kv(L("Payment", "ការទូទាត់"), L("Cash at pickup", "សាច់ប្រាក់ពេលមកយក"))}</div>'
         + alert('info', L('Accept within 2 hours', 'ទទួលយកក្នុងរយៈពេល ២ ម៉ោង'), L('Stock is held for this order until then. If you don\'t answer, the order expires.', 'ស្តុកត្រូវបានរក្សាទុក។ បើមិនឆ្លើយ ការបញ្ជាទិញនឹងផុតកំណត់។'), 'clock'))
    reg(f'SM-14a-OrderNew{"-km" if KM else ""}{"-dark" if T is DARK else ""}.dc.html', f'SM-14 Order · new (accept or decline){" · Khmer" if KM else ""}{" · dark" if T is DARK else ""}',
        mobile(c, back=True, bottom=bb(L('Accept order', 'ទទួលយក'), L('Decline', 'បដិសេធ'))), group='Orders')

def sm_order_payment():
    c = (h1('Order #1042', 'Dara · KHQR · $37.50') + f'<div style="display:flex;gap:6px">{tag(T, "warn", "Check payment")}{tag(T, "neutral", "Delivery", "truck")}</div>'
         + f'<div style="display:flex;gap:12px;padding:12px;border-radius:16px;background:{T["surface"]};box-shadow:0 0 0 1px {T["line"]}"><span style="width:84px;height:120px;border-radius:10px;background:linear-gradient({T["line"]},{T["canvas"]});display:flex;align-items:center;justify-content:center;color:{T["ink3"]};flex:none">{ic("image", 26, 1.5)}</span>'
         + f'<div style="flex:1;display:flex;flex-direction:column;gap:6px"><span style="font-size:14px;font-weight:600">Customer\'s payment proof</span>{kv("Amount shown", "$37.50")}{kv("Reference", "FT2512••84")}<a href="#" style="font-size:13px;color:{T["brandText"]};font-weight:600">View full size</a></div></div>'
         + alert('warn', 'Check your bank app first', 'A screenshot is not proof of payment. Confirm only when $37.50 has arrived in your account.')
         + order_items())
    reg('SM-14b-OrderCheckPayment.dc.html', 'SM-14 Order · check payment', mobile(c, back=True, bottom=bb('Money received', 'Not received')), group='Orders')

def sm_order_progress():
    c = (h1(L('Order #1040', 'ការបញ្ជាទិញ #1040'), L('Sophea · delivery to Toul Kork', 'សុភា · ដឹកជញ្ជូនទៅទួលគោក'))
         + timeline([(L('Order accepted', 'បានទទួលយក'), L('Today 9:02', 'ថ្ងៃនេះ ៩:០២'), 'done'), (L('Payment confirmed', 'បានបញ្ជាក់ការទូទាត់'), L('$41.50 · KHQR · 9:40', '$41.50 · KHQR · ៩:៤០'), 'done'),
                     (L('Prepare the order', 'រៀបចំការបញ្ជាទិញ'), L('Pack 3 items', 'វេចខ្ចប់ទំនិញ ៣'), 'now'), (L('Out for delivery', 'កំពុងដឹកជញ្ជូន'), '', 'todo'), (L('Delivered', 'បានប្រគល់'), '', 'todo')])
         + order_items()
         + f'<div style="display:flex;flex-direction:column;gap:6px">{kv(L("Delivery", "ថ្លៃដឹក"), "$1.50")}{kv(L("Total paid", "បានបង់សរុប"), "$41.50", True, True)}</div>')
    nm = f'SM-14c-OrderPrepare{"-km" if KM else ""}{"-dark" if T is DARK else ""}.dc.html'
    reg(nm, f'SM-14 Order · prepare and dispatch{" · Khmer" if KM else ""}{" · dark" if T is DARK else ""}', mobile(c, back=True, bottom=bb(L('Mark as sent', 'សម្គាល់ថាបានផ្ញើ'), L('Message', 'ផ្ញើសារ'))), group='Orders')

def sm_order_cancel():
    base = mobile(h1('Order #1040'), back=True)
    inner = (label('Reason (customer sees this)') + chips(['Out of stock', 'Customer asked', 'Can\'t deliver to this area', 'Other'], 1)
             + alert('warn', 'Customer paid $41.50 by KHQR', 'Refund it from your bank app, then record it here with the bank reference. TeleCart does not move money.')
             + field('Refund amount', '41.50', prefix='$', hint='Up to the $41.50 you confirmed. Delivery fee follows your refund policy.')
             + field('Bank reference', 'FT2512••19')
             + btn('Cancel order and record refund', 'danger', full=True, h=50, r=14, act='primary'))
    reg('SM-14d-OrderCancelRefund.dc.html', 'SM-14 Cancel order and record refund (sheet)', base[:-6] + sheet('Cancel order #1040?', inner, sub='Stock is returned. The customer is told on Telegram.') + '</div>', group='Orders')

def sm_store_settings():
    it = [('store', 'Store profile', 'Name, link, logo, description'), ('card', 'Payments', 'KHQR · Cash'), ('truck', 'Delivery and pickup', 'Delivery $1.50 · Pickup at Stall 14'),
          ('file', 'Policies', 'Returns 7 days · refunds'), ('shield', 'Business details', 'Shown to customers as required'), ('tag', 'Categories', '5 categories'), ('eye', 'Preview store', 'See it as a customer'),
          ('clock', 'Pause or close store', 'Stop new orders for a while')]
    c = h1('Store settings', 'Sokha Crafts') + rows(*[row(ibox(i, 'neutral', 34), a, b, pad=10) for i, a, b in it])
    reg('SM-15-StoreSettings.dc.html', 'SM-15 Store settings', mobile(c, back=True, gap=16), group='Store and account')

def sm_payment_password():
    base = mobile(h1('Payments') + rows(row(ibox('qr', 'brand', 34), 'KHQR', 'ABA · S. Chan'), row(ibox('bank', 'neutral', 34), 'Bank transfer', 'Off')), back=True)
    inner = (p('Changing where money goes needs your password. This keeps your payments safe if someone else uses your phone.', 14)
             + field('Password', '••••••••', focus=True) + p(f'{link("Forgot password?")} We send a reset link to s•••@example.com.', 12)
             + btn('Continue', full=True, h=50, r=14, act='primary'))
    reg('SM-16-PaymentsPassword.dc.html', 'SM-16 Payment details · password check (sheet)', base[:-6] + sheet('Confirm it\'s you', inner) + '</div>', group='Store and account')

def sm_publish():
    ck = [('Store name and link', True), ('Identity check approved', True), ('A way to pay', True), ('Delivery or pickup', True), ('At least one product in store', True), ('Return and refund policy', True), ('Recovery email confirmed', False)]
    c = (h1('Go live', 'Customers can order as soon as your store is live.')
         + rows(*[row(ibox('check' if ok else 'plus', 'ok' if ok else 'warn', 30), x, '', '' if ok else tag(T, 'warn', 'To do'), chev=not ok, pad=9) for x, ok in ck])
         + alert('warn', 'One step left', 'Confirm your recovery email to go live.'))
    reg('SM-17-Publish.dc.html', 'SM-17 Go live (checklist)', mobile(c, back=True, bottom=bb('Confirm email', note='6 of 7 ready'), gap=16), group='Store setup')

def sm_published():
    c = (f'<div style="flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;text-align:center">'
         + f'<span style="width:72px;height:72px;border-radius:36px;background:{T["succBg"]};color:{T["succ"]};display:flex;align-items:center;justify-content:center">{ic("check", 34, 2.4)}</span>'
         + h1('Sokha Crafts is live', 'Share your link so customers can start ordering.', 28).replace('flex-direction:column', 'flex-direction:column;align-items:center')
         + f'<span style="padding:10px 14px;border-radius:12px;background:{T["surface"]};box-shadow:0 0 0 1px {T["line"]};font-size:14px">t.me/TeleCartBot?start=sokha-crafts</span></div>')
    reg('SM-17b-Live.dc.html', 'SM-17 Store is live', mobile(c, back=True, bottom=bb('Share store', 'Preview store', icon='send')), group='Store setup')

def sm_account():
    c = (f'<div style="display:flex;align-items:center;gap:14px"><span style="width:56px;height:56px;border-radius:28px;background:{T["brandSoft"]};color:{T["brandText"]};display:flex;align-items:center;justify-content:center;font-size:20px;font-weight:700">S</span>'
         + f'<span style="display:flex;flex-direction:column"><span style="font-size:20px;font-weight:700">Sokha Chan</span><span style="font-size:13px;color:{T["ink2"]}">Seller · verified</span></span></div>'
         + rows(*[row(ibox(i, 'neutral', 34), a, b, pad=10) for i, a, b in [('store', 'My stores', 'Sokha Crafts · + create store'), ('mail', 'Recovery email', 's•••@example.com · confirmed'), ('lock', 'Password and website sign-in', 'Used for payments and the website'),
                                                                     ('link', 'Telegram link', 'Linked to this Telegram account'), ('globe', 'Language', 'English · from Telegram'), ('chart', 'Sales summary', 'Last 30 days'), ('help', 'Help and support', 'Guides and contact')]])
         + f'<a href="#" style="display:flex;align-items:center;gap:8px;color:{T["dang"]};font-weight:600;font-size:15px">{ic("logout", 18)}Sign out on this device</a>')
    reg('SM-18-Account.dc.html', 'SM-18 Account', mobile(c, back=True, gap=18), group='Store and account')

def sm_switch_store():
    base = mobile(h1('Home'), tabbar_html=tabs('seller', 0))
    inner = rows(row(thumb('logo', 40, 12), 'Sokha Crafts', 'Live · 2 new orders', f'<span style="color:{T["brandText"]}">{ic("check", 18, 2.4)}</span>', chev=False),
                 row(ibox('store', 'neutral', 40), 'Sokha Tea House', 'Setup · 3 steps to go'),
                 row(ibox('plus', 'brand', 40), 'Create another store', 'Up to your account’s store limit'))
    reg('SM-20-SwitchStore.dc.html', 'SM-20 Switch or create store (sheet)', base[:-6] + sheet('Your stores', inner) + '</div>', group='Store and account')

def sm_sales():
    bars = [22, 35, 18, 40, 28, 55, 47, 30, 62, 38, 44, 70, 52, 58]
    bh = ''.join(f'<span style="flex:1;height:{b * 1.4:.0f}px;border-radius:3px;background:{T["brand"] if i == 13 else T["line"]}"></span>' for i, b in enumerate(bars))
    c = (h1('Sales summary', 'Sokha Crafts') + seg(['7 days', '30 days', '90 days'], 1)
         + f'<div style="display:flex;flex-direction:column;gap:2px"><span style="font-size:13px;color:{T["ink2"]}">Confirmed sales · last 30 days</span><span style="font-size:34px;font-weight:700;letter-spacing:-0.025em;font-variant-numeric:tabular-nums">$842.50</span><span style="font-size:13px;color:{T["ink2"]}">61 orders · average $13.81</span></div>'
         + f'<div role="img" aria-label="Daily confirmed sales, last 14 days" style="display:flex;align-items:flex-end;gap:5px;height:100px">{bh}</div>'
         + label('Top products') + rows(*[row(thumb(k, 40, 10), n, m, f'<span style="font-weight:600;font-variant-numeric:tabular-nums">{v}</span>', chev=False, pad=8) for k, n, m, v in [('tee', 'Indigo cotton T-shirt', '24 sold', '$288.00'), ('scarf', 'Silk krama scarf', '19 sold', '$180.50'), ('bag', 'Rattan round bag', '6 sold', '$144.00')]])
         + p('Counts only orders with confirmed payment or completed cash orders. Refunds are subtracted.', 12))
    reg('SM-21-SalesSummary.dc.html', 'SM-21 Basic sales summary', mobile(c, back=True, gap=16), group='Store and account')

def sm_loading_offline():
    c = (h1('Products') + f'<div style="display:flex;flex-direction:column;border-top:1px solid {T["line"]}">'
         + ''.join(f'<div aria-hidden="true" style="display:flex;align-items:center;gap:14px;padding:12px 0;border-bottom:1px solid {T["line"]}"><span style="width:56px;height:56px;border-radius:14px;background:{T["line"]}"></span><span style="flex:1;display:flex;flex-direction:column;gap:8px">{sk("70%")}{sk("40%", 10)}</span></div>' for _ in range(4))
         + '</div>' + f'<div style="margin-top:auto">' + alert('warn', 'No connection', 'Showing what was loaded before. We retry automatically.', 'wifi') + '</div>')
    reg('SM-06c-ProductsLoadingOffline.dc.html', 'SM-06 Products · loading and offline', mobile(c, tabbar_html=tabs('seller', 1)), group='Products')

def sm_session_error():
    c = empty('lock', 'Please open TeleCart again', 'We couldn\'t confirm your Telegram sign-in. This happens if the app was open for a long time. Close it and open it from the bot.', btn('Close and reopen', act='primary'))
    reg('SM-00-SessionExpired.dc.html', 'SM-00 Telegram sign-in failed or expired', mobile(c), group='Onboarding')

# ================================================================ CUSTOMER MINI APP
def cm_no_store():
    c = empty('store', 'Open a store link to start shopping', 'Sellers share their TeleCart link in chats and channels. Tap it to see their products.', btn('My orders', 'secondary', act='primary'))
    reg('CM-01-NoStore.dc.html', 'CM-01 Opened without a store', mobile(c), pg='customer', group='Store')

def cm_unavailable():
    c = empty('clock', 'This store is taking a break', 'Sokha Crafts is not taking orders right now. Your existing orders continue as normal.', btn('My orders', 'secondary'))
    reg('CM-03-StoreUnavailable.dc.html', 'CM-03 Store unavailable', mobile(c), pg='customer', group='Store')

GRID = [('scarf', 'Silk krama scarf', '$9.50', ''), ('bag', 'Rattan round bag', '$24.00', 'Only 2 left'), ('cup', 'Celadon tea cup', '$7.00', ''), ('tee', 'Indigo cotton T-shirt', '$12.00', ''),
        ('basket', 'Seagrass market basket', '$16.00', ''), ('jar', 'Palm sugar, 500 g', '$4.50', 'Sold out')]
def pcard(k, n, pr, b, act=None):
    col = T['dang'] if b == 'Sold out' else T['warn']
    bd = f'<span style="position:absolute;left:8px;top:8px;height:22px;padding:0 8px;border-radius:11px;background:#fff;color:{col};font-size:11px;font-weight:700;display:flex;align-items:center">{b}</span>' if b else ''
    so = ';filter:grayscale(.5);opacity:.75' if b == 'Sold out' else ''
    return (f'<a href="#"{esc_act(act)} style="display:flex;flex-direction:column;gap:6px;min-width:0"><span style="position:relative;display:block;aspect-ratio:4/5;border-radius:16px;overflow:hidden">'
            f'<img src="{IMG[k]}" alt="{n}" style="width:100%;height:100%;object-fit:cover;display:block{so}">{bd}</span><span style="font-size:14px;line-height:{lh(1.35)};color:{T["ink2"]};overflow:hidden;text-overflow:ellipsis;white-space:nowrap">{n}</span>'
            f'<span style="font-size:16px;font-weight:700;font-variant-numeric:tabular-nums">{pr}</span></a>')

def cm_search():
    c = (f'<div style="display:flex;align-items:center;gap:8px;height:44px;padding:0 14px;border-radius:22px;background:{T["surface"]};box-shadow:0 0 0 2px {T["brand"]}">{ic("search", 18, 2, T["ink3"])}<span style="flex:1;font-size:16px">krama</span>{ic("x", 18, 2, T["ink3"])}</div>'
         + chips(['All', 'Clothes', 'Bags', 'Kitchen'], 1) + p('2 results for “krama” in Clothes')
         + f'<div style="display:grid;grid-template-columns:1fr 1fr;gap:14px 12px">{pcard("scarf", "Silk krama scarf", "$9.50", "", "open")}{pcard("tee", "Krama table runner", "$14.00", "")}</div>')
    reg('CM-02b-SearchResults.dc.html', 'CM-02 Store · search and category', mobile(c, back=True, tabbar_html=tabs('cust', 0), gap=16), pg='customer', group='Store')

def cm_store_info():
    c = (f'<div style="display:flex;align-items:center;gap:12px">{thumb("logo", 52, 14)}<span style="display:flex;flex-direction:column"><span style="font-size:20px;font-weight:700">Sokha Crafts</span><span style="font-size:13px;color:{T["ink2"]}">Handmade goods from Cambodian makers</span></span></div>'
         + rows(row(ibox('truck', 'neutral', 34), 'Delivery', 'Phnom Penh · $1.50 · 1–2 days', chev=False), row(ibox('pin', 'neutral', 34), 'Pickup', 'Stall 14, Russian Market · free · collect within 3 days', chev=False),
                row(ibox('card', 'neutral', 34), 'Payment', 'KHQR · cash on delivery or pickup', chev=False), row(ibox('return', 'neutral', 34), 'Returns and refunds', '7 days for unused items · read policy'),
                row(ibox('shield', 'neutral', 34), 'Business details', 'Seller identity checked by TeleCart'), row(ibox('send', 'brand', 34), 'Message the seller', 'Opens a Telegram chat')))
    reg('CM-13-StoreInfo.dc.html', 'CM-13 Store information', mobile(c, back=True), pg='customer', group='Store')

def cart_line(k, n, v, pr, q, warn=''):
    w = f'<span style="font-size:12px;color:{T["warn"]};font-weight:600">{warn}</span>' if warn else ''
    return (f'<div style="display:flex;gap:12px;padding:12px 0;border-bottom:1px solid {T["line"]}">{thumb(k, 72, 14)}<div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:2px">'
            f'<span style="font-size:15px;font-weight:600;line-height:{lh(1.35)}">{n}</span><span style="font-size:13px;color:{T["ink2"]};line-height:{lh(1.4)}">{v}</span>{w}'
            f'<div style="display:flex;align-items:center;justify-content:space-between;margin-top:6px"><span style="font-size:16px;font-weight:700;font-variant-numeric:tabular-nums">{pr}</span>{stepper(q, True)}</div></div></div>')

def cm_cart():
    c = (h1(L('Cart', 'កន្ត្រក'), L('Sokha Crafts · 2 items', 'សុខា ហត្ថកម្ម · ទំនិញ ២'))
         + f'<div style="display:flex;flex-direction:column;border-top:1px solid {T["line"]}">{cart_line("tee", L("Indigo cotton T-shirt", "អាវយឺតកប្បាស"), L("Indigo · M", "ខៀវ · M"), "$12.00", 1)}'
         + cart_line('bag', L('Rattan round bag', 'កាបូបផ្តៅមូល'), L('One size', 'ទំហំតែមួយ'), '$24.00', 1, L('Only 2 left', 'នៅសល់តែ ២')) + '</div>'
         + alert('warn', L('Palm sugar is sold out', 'ស្ករត្នោតអស់ពីស្តុក'), L('We removed it from your cart.', 'យើងបានដកវាចេញពីកន្ត្រក។'))
         + f'<div style="display:flex;flex-direction:column;gap:6px;margin-top:auto">{kv(L("Items", "ទំនិញ"), "$36.00")}{kv(L("Delivery", "ការដឹក"), L("Chosen at checkout", "ជ្រើសពេលទូទាត់"))}</div>')
    reg('CM-05-Cart.dc.html', 'CM-05 Cart · with availability change', mobile(c, back=True, bottom=bb(L('Checkout · $36.00', 'ទូទាត់ · $36.00'))), pg='customer', group='Cart and checkout')

def cm_cart_empty():
    c = empty('cart', 'Your cart is empty', 'Products you add from Sokha Crafts appear here.', btn('Browse products', act='primary'))
    reg('CM-05b-CartEmpty.dc.html', 'CM-05 Cart · empty', mobile(c, tabbar_html=tabs('cust', 1)), pg='customer', group='Cart and checkout')

def ck_head(n, title):
    return f'<div style="display:flex;flex-direction:column;gap:10px">{progress(n, 4, L(f"Step {n} of 4", f"ជំហាន {n} នៃ ៤"))}<span style="font-size:12px;color:{T["ink2"]}">{L(f"Step {n} of 4", f"ជំហាន {n} នៃ ៤")}</span></div>' + h1(title)

def opt_card(icon, t1, t2, on, right=''):
    return (f'<div role="radio" aria-checked="{str(on).lower()}" style="display:flex;align-items:center;gap:12px;padding:14px;border-radius:16px;background:{T["surface"]};box-shadow:0 0 0 {"2px " + T["brand"] if on else "1px " + T["line"]}">'
            f'{ibox(icon, "brand" if on else "neutral")}<span style="flex:1;display:flex;flex-direction:column"><span style="font-size:15px;font-weight:600;line-height:{lh(1.4)}">{t1}</span><span style="font-size:13px;line-height:{lh(1.45)};color:{T["ink2"]}">{t2}</span></span>'
            f'<span style="font-size:15px;font-weight:600">{right}</span><span style="width:22px;height:22px;border-radius:11px;box-shadow:inset 0 0 0 {"7px " + T["brand"] if on else "1.5px " + T["ink3"]};background:#fff;flex:none"></span></div>')

def cm_ck_delivery():
    c = (ck_head(1, 'How do you want it?') + opt_card('truck', 'Delivery', 'Phnom Penh · 1–2 days', True, '$1.50') + opt_card('pin', 'Pickup', 'Stall 14, Russian Market · collect within 3 days', False, 'Free')
         + field('Delivery address', 'House 21, Street 315, Toul Kork', focus=True) + field('Note for the seller (optional)', '', ph='e.g. call when outside'))
    reg('CM-06-CheckoutDelivery.dc.html', 'CM-06 Checkout · delivery or pickup', mobile(c, back=True, bottom=bb('Continue'), gap=14), pg='customer', group='Cart and checkout')

def cm_ck_contact():
    c = (ck_head(2, 'How can the seller reach you?') + p('Only Sokha Crafts sees your phone number, for this order.')
         + btn('Share my Telegram phone number', 'secondary', full=True, icon='phone', h=50, r=14, act='share')
         + f'<div style="display:flex;align-items:center;gap:10px;color:{T["ink3"]};font-size:12px"><span style="flex:1;height:1px;background:{T["line"]}"></span>or type it<span style="flex:1;height:1px;background:{T["line"]}"></span></div>'
         + field('Name', 'Dara') + field('Phone', '12 345 678', prefix='+855'))
    reg('CM-07-CheckoutContact.dc.html', 'CM-07 Checkout · contact', mobile(c, back=True, bottom=bb('Continue'), gap=14), pg='customer', group='Cart and checkout')

def cm_ck_payment():
    c = (ck_head(3, 'How will you pay?') + opt_card('qr', 'KHQR', 'Scan the seller\'s bank QR after they accept your order', True) + opt_card('cash', 'Cash on delivery', 'Pay when you receive it', False)
         + alert('info', 'You don\'t pay yet', 'Sokha Crafts first confirms your order. Then you get payment instructions here and on Telegram.', 'clock'))
    reg('CM-08-CheckoutPayment.dc.html', 'CM-08 Checkout · payment method', mobile(c, back=True, bottom=bb('Continue'), gap=14), pg='customer', group='Cart and checkout')

def cm_ck_review():
    c = (ck_head(4, L('Check and place order', 'ពិនិត្យ និងបញ្ជាទិញ')) + order_items()
         + rows(row(ibox('truck', 'neutral', 32), L('Delivery · $1.50', 'ដឹកជញ្ជូន · $1.50'), L('House 21, Street 315, Toul Kork', 'ផ្ទះ ២១ ផ្លូវ ៣១៥ ទួលគោក'), pad=8),
                row(ibox('phone', 'neutral', 32), 'Dara', '+855 12 345 678', pad=8), row(ibox('qr', 'neutral', 32), 'KHQR', L('After the seller accepts', 'បន្ទាប់ពីអ្នកលក់ទទួលយក'), pad=8))
         + f'<div style="display:flex;flex-direction:column;gap:4px">{kv(L("Items", "ទំនិញ"), "$36.00")}{kv(L("Delivery", "ការដឹក"), "$1.50")}{kv(L("Total", "សរុប"), "$37.50", True, True)}</div>'
         + p(L(f'By placing the order you agree to the store\'s {link("return and refund policy")}.', f'ការបញ្ជាទិញមានន័យថាអ្នកយល់ព្រមនឹង{link("គោលការណ៍ប្តូរ និងសងប្រាក់")}របស់ហាង។'), 12))
    reg(f'CM-09-CheckoutReview{"-km" if KM else ""}{"-dark" if T is DARK else ""}.dc.html', f'CM-09 Checkout · review and place order{" · Khmer" if KM else ""}{" · dark" if T is DARK else ""}',
        mobile(c, back=True, bottom=bb(L('Place order · $37.50', 'បញ្ជាទិញ · $37.50')), gap=12), pg='customer', group='Cart and checkout')

def cm_placed():
    c = (f'<div style="display:flex;flex-direction:column;align-items:center;gap:12px;text-align:center;padding-top:20px"><span style="width:64px;height:64px;border-radius:32px;background:{T["succBg"]};color:{T["succ"]};display:flex;align-items:center;justify-content:center">{ic("check", 30, 2.4)}</span>'
         + h1('Order sent to Sokha Crafts', 'Order #1042 · $37.50', 26).replace('flex-direction:column', 'flex-direction:column;align-items:center') + '</div>'
         + timeline([('Order sent', 'Just now', 'done'), ('Seller confirms', 'Usually within 2 hours. We hold your items until then.', 'now'), ('You pay by KHQR', 'Instructions appear here', 'todo'), ('Delivery', '', 'todo')])
         + p('You can cancel for free until the seller confirms.', 13))
    reg('CM-10a-OrderPlaced.dc.html', 'CM-10 Order placed · waiting for seller', mobile(c, bottom=bb('Done', 'Cancel order')), pg='customer', group='Orders')

def cm_pay():
    c = (h1('Pay $37.50', 'Order #1042 · Sokha Crafts accepted your order')
         + f'<div style="display:flex;flex-direction:column;align-items:center;gap:10px;padding:18px;border-radius:20px;background:#fff;box-shadow:0 0 0 1px {T["line"]}">{qr(176)}'
         + f'<span style="font-size:12px;color:#5B5B63">Sample only · not a payable code</span><span style="font-size:15px;font-weight:600;color:#111113">S. CHAN · ABA</span></div>'
         + f'<div style="display:flex;gap:8px">{btn("Save QR image", "secondary", full=True, icon="image")}{btn("Copy amount", "secondary", full=True, icon="copy")}</div>'
         + alert('warn', 'Pay by Fri 20 Dec, 18:00', 'Then send a screenshot. The seller checks their bank before confirming.', 'clock'))
    reg('CM-10b-PaymentInstructions.dc.html', 'CM-10 Payment instructions (KHQR)', mobile(c, back=True, bottom=bb('Upload payment screenshot', icon='upload'), gap=14), pg='customer', group='Orders')

def cm_orders():
    o = [('bag', 'Sokha Crafts · #1042', '2 items · $37.50', 'Checking payment', 'warn'), ('cup', 'Kampot Pepper House · #0317', '1 item · $8.00', 'On the way', 'brand'),
         ('scarf', 'Sokha Crafts · #0988', '1 item · $9.50', 'Completed', 'ok'), ('soap', 'Mekong Soap Co. · #0211', '2 items · $12.00', 'Cancelled · refunded', 'neutral')]
    c = h1('My orders') + rows(*[row(thumb(k, 52, 12), a, b, '', act='open' if i == 0 else None, meta2=tag(T, kk, s)) for i, (k, a, b, s, kk) in enumerate(o)])
    reg('CM-11-MyOrders.dc.html', 'CM-11 My orders', mobile(c, tabbar_html=tabs('cust', 2)), pg='customer', group='Orders')

def cm_track():
    c = (h1(L('Order #1042', 'ការបញ្ជាទិញ #1042'), 'Sokha Crafts · $37.50') + f'<div>{tag(T, "warn", L("Checking payment", "កំពុងពិនិត្យការទូទាត់"))}</div>'
         + timeline([(L('Order sent', 'បានផ្ញើការបញ្ជាទិញ'), L('Thu 19 Dec, 14:02', 'ព្រហស្បតិ៍ ១៩ ធ្នូ ១៤:០២'), 'done'), (L('Seller confirmed', 'អ្នកលក់បានបញ្ជាក់'), '14:20', 'done'),
                     (L('Payment screenshot sent', 'បានផ្ញើរូបថតការទូទាត់'), '14:31', 'done'), (L('Seller is checking the payment', 'អ្នកលក់កំពុងពិនិត្យការទូទាត់'), L('Usually within a few hours', 'ជាធម្មតាក្នុងរយៈពេលពីរបីម៉ោង'), 'now'),
                     (L('Preparing', 'កំពុងរៀបចំ'), '', 'todo'), (L('Delivered', 'បានប្រគល់'), '', 'todo')])
         + order_items())
    reg(f'CM-12a-OrderTracking{"-km" if KM else ""}{"-dark" if T is DARK else ""}.dc.html', f'CM-12 Order tracking · checking payment{" · Khmer" if KM else ""}{" · dark" if T is DARK else ""}',
        mobile(c, back=True, bottom=bb(L('Message seller', 'ផ្ញើសារទៅអ្នកលក់'), L('Ask to cancel', 'ស្នើបោះបង់'))), pg='customer', group='Orders')

def cm_cancelled():
    c = (h1('Order #0211', 'Mekong Soap Co.') + f'<div>{tag(T, "neutral", "Cancelled · refunded")}</div>'
         + timeline([('Order sent', 'Mon 9 Dec', 'done'), ('Payment confirmed', '$12.00 · KHQR', 'done'), ('Cancelled by the seller', 'Reason: out of stock', 'stop'), ('Refund recorded', '$12.00 · bank ref FT••19 · Tue 10 Dec', 'done')])
         + alert('info', 'Didn\'t receive the refund?', 'Refunds are sent by the seller from their bank. Message them first. If that doesn\'t help, report a problem.', 'help')
         + f'<div style="display:flex;gap:8px">{btn("Message seller", "secondary", full=True)}{btn("Report a problem", "secondary", full=True)}</div>')
    reg('CM-12b-OrderCancelledRefunded.dc.html', 'CM-12 Order · cancelled and refunded', mobile(c, back=True), pg='customer', group='Orders')

def cm_cancel_request():
    base = mobile(h1('Order #1042'), back=True)
    inner = (p('Sokha Crafts already confirmed this order, so they decide. If you paid, they refund you after approving.', 14)
             + label('Reason') + chips(['Ordered by mistake', 'Found it elsewhere', 'Takes too long', 'Other'], 0)
             + btn('Send cancellation request', 'danger', full=True, h=50, r=14, act='primary') + btn('Keep order', 'secondary', full=True, h=50, r=14))
    reg('CM-12c-CancelRequest.dc.html', 'CM-12 Ask to cancel after confirmation (sheet)', base[:-6] + sheet('Ask to cancel?', inner) + '</div>', pg='customer', group='Orders')

def cm_upload_proof():
    c = (h1('Send payment screenshot', 'Order #1042 · $37.50')
         + f'<div style="display:flex;gap:12px;align-items:center;padding:12px;border-radius:16px;background:{T["surface"]};box-shadow:0 0 0 1px {T["line"]}"><span style="width:64px;height:88px;border-radius:10px;background:linear-gradient({T["line"]},{T["canvas"]});display:flex;align-items:center;justify-content:center;color:{T["ink3"]}">{ic("image", 22, 1.5)}</span>'
         + f'<span style="flex:1;display:flex;flex-direction:column;gap:6px"><span style="font-size:14px;font-weight:600">screenshot.jpg</span><span style="height:6px;border-radius:3px;background:{T["line"]};overflow:hidden"><span style="display:block;width:70%;height:100%;background:{T["brand"]}"></span></span><span style="font-size:12px;color:{T["ink2"]}">Uploading · 70%</span></span></div>'
         + field('Bank reference (optional)', 'FT2512••84', hint='Helps the seller find your payment.')
         + alert('info', 'What happens next', 'The seller checks their bank. Your order shows "Checking payment" until they confirm.', 'clock'))
    reg('CM-10c-UploadProof.dc.html', 'CM-10 Upload payment screenshot', mobile(c, back=True, bottom=bb('Send')), pg='customer', group='Orders')

# ================================================================ WEBSITE AND ADMIN (1440)
def side(items, active, admin=False, counts=None):
    counts = counts or {}
    out = []
    for i, (icon, name) in enumerate(items):
        on = i == active
        cnt = f'<span style="margin-left:auto;min-width:20px;height:20px;padding:0 6px;box-sizing:border-box;border-radius:10px;background:{T["line"]};font-size:11px;font-weight:700;display:flex;align-items:center;justify-content:center">{counts[i]}</span>' if i in counts else ''
        look = f'background:{T["surface"]};box-shadow:0 0 0 1px {T["line"]};color:{T["ink"]};font-weight:600' if on else f'color:{T["ink2"]};font-weight:500'
        out.append(f'<a href="#"{" aria-current=\"page\"" if on else ""} style="display:flex;align-items:center;gap:10px;height:36px;padding:0 10px;border-radius:10px;font-size:14px;{look}">'
                   f'<span style="display:flex;color:{T["brandText"] if on else T["ink3"]}">{ic(icon, 18)}</span>{name}{cnt}</a>')
    mark = ('<svg width="28" height="28" viewBox="0 0 32 32" aria-hidden="true"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1E5AA8"/><stop offset="1" stop-color="#229ED9"/></linearGradient></defs>'
            '<rect width="32" height="32" rx="9" fill="url(#g)"/><path d="M7.5 12.5h17l-1.3 10.2a2 2 0 0 1-2 1.8h-10.4a2 2 0 0 1-2-1.8L7.5 12.5Z" fill="#fff"/><path d="M12.5 13.5V11a3.5 3.5 0 0 1 7 0v2.5" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/></svg>')
    if admin:
        head = f'<div style="display:flex;align-items:center;gap:10px;padding:4px 10px 14px">{mark}<span style="display:flex;flex-direction:column"><span style="font-size:15px;font-weight:700">TeleCart</span><span style="font-size:11px;font-weight:600;color:{T["warn"]}">Admin · staging</span></span></div>'
    else:
        head = (f'<div style="display:flex;align-items:center;gap:10px;padding:4px 10px 10px">{mark}<span style="font-size:15px;font-weight:700">TeleCart</span></div>'
                f'<button type="button" style="display:flex;align-items:center;gap:10px;margin:0 0 12px;padding:8px 10px;border-radius:12px;border:1px solid {T["line"]};background:{T["surface"]};text-align:left">{thumb("logo", 28, 8)}'
                f'<span style="flex:1;display:flex;flex-direction:column"><span style="font-size:13px;font-weight:600">Sokha Crafts</span><span style="font-size:11px;color:{T["succ"]};font-weight:600">● Live</span></span>{ic("chevD", 16, 2, T["ink3"])}</button>')
    foot = (f'<div style="margin-top:auto;display:flex;align-items:center;gap:10px;padding:10px"><span style="width:28px;height:28px;border-radius:14px;background:{T["brandSoft"]};color:{T["brandText"]};font-size:12px;font-weight:700;display:flex;align-items:center;justify-content:center">{"R" if admin else "S"}</span>'
            f'<span style="flex:1;display:flex;flex-direction:column"><span style="font-size:13px;font-weight:600">{"Rith (admin)" if admin else "Sokha Chan"}</span><span style="font-size:11px;color:{T["ink3"]}">{"MFA verified 14:02" if admin else "Account"}</span></span>{ic("more", 16, 2, T["ink3"])}</div>')
    return f'<nav aria-label="Main" style="width:232px;flex:none;display:flex;flex-direction:column;gap:2px;padding:16px 12px">{head}{"".join(out)}{foot}</nav>'

WEB_NAV = [('home', 'Home'), ('box', 'Products'), ('stock', 'Stock'), ('orders', 'Orders'), ('chart', 'Sales summary'), ('sliders', 'Store settings')]
ADMIN_NAV = [('home', 'Overview'), ('shield', 'Seller verification'), ('user', 'Sellers'), ('store', 'Stores'), ('box', 'Products'), ('card', 'Payment issues'), ('scale', 'Legal records'), ('history', 'Audit history'), ('lock', 'Security')]

def desk(nav, content, w=None, h=None, admin=False, counts=None):
    items = ADMIN_NAV if admin else WEB_NAV
    w = w or DW; h = h or DH
    return (f'<div style="width:{w}px;height:{h}px;display:flex;background:{T["canvas"]};color:{T["ink"]};font-family:{fs()};overflow:hidden;font-size:14px">{side(items, nav, admin, counts)}'
            f'<main style="flex:1;min-width:0;margin:8px 8px 8px 0;border-radius:16px;background:{T["surface"]};box-shadow:0 0 0 1px {T["line"]};overflow:hidden;display:flex;flex-direction:column">{content}</main></div>')

def dhead(title, sub='', actions=''):
    s = f'<span style="font-size:13px;color:{T["ink2"]}">{sub}</span>' if sub else ''
    return (f'<header style="display:flex;align-items:center;gap:16px;padding:20px 28px 16px;border-bottom:1px solid {T["line"]}"><div style="flex:1;display:flex;flex-direction:column;gap:2px">'
            f'<h1 style="margin:0;font-size:22px;line-height:1.25;letter-spacing:-0.02em;font-weight:700">{title}</h1>{s}</div><div style="display:flex;gap:8px">{actions}</div></header>')

def dbtn(label_, kind='secondary', icon=None):
    return btn(label_, kind, icon=icon, h=36, size=14, r=10)

def table(cols, data, widths=None):
    widths = widths or [''] * len(cols)
    th = ''.join(f'<th scope="col" style="text-align:{"right" if c.endswith(" ") else "left"};font-size:12px;font-weight:600;color:{T["ink3"]};padding:10px 12px;border-bottom:1px solid {T["line"]};{("width:" + w) if w else ""}">{c.strip()}</th>' for c, w in zip(cols, widths))
    tr = ''.join('<tr>' + ''.join(f'<td style="padding:10px 12px;border-bottom:1px solid {T["line"]};vertical-align:middle;{"text-align:right;font-variant-numeric:tabular-nums;" if cols[i].endswith(" ") else ""}">{v}</td>' for i, v in enumerate(r)) + '</tr>' for r in data)
    return f'<table style="width:100%;border-collapse:collapse;font-size:14px"><thead><tr>{th}</tr></thead><tbody>{tr}</tbody></table>'

def name_cell(k, n, m=''):
    mm = f'<span style="font-size:12px;color:{T["ink2"]}">{m}</span>' if m else ''
    return f'<span style="display:flex;align-items:center;gap:10px">{thumb(k, 36, 8)}<span style="display:flex;flex-direction:column"><span style="font-weight:600">{n}</span>{mm}</span></span>'

def toolbar(search, chips_html=''):
    return (f'<div style="display:flex;align-items:center;gap:10px;padding:14px 28px"><span style="width:280px;display:flex;align-items:center;gap:8px;height:36px;padding:0 12px;border-radius:10px;box-shadow:0 0 0 1px {T["line"]};color:{T["ink3"]}">{ic("search", 16)}{search}</span>{chips_html}</div>')

def mini_chips(items, sel=0):
    return ''.join(f'<span style="height:32px;padding:0 12px;border-radius:16px;display:inline-flex;align-items:center;gap:6px;font-size:13px;font-weight:{600 if i == sel else 500};{("background:" + T["sel"] + ";color:" + T["selText"]) if i == sel else ("box-shadow:0 0 0 1px " + T["line"])}">{x}</span>' for i, x in enumerate(items))

def web_home():
    att = rows(*[row(ibox('orders' if k != 'warn' else 'alert', k), f'#{n} · {nm}', m, tag(T, k, s), pad=10) for n, nm, m, s, k, w in ORD[:3]])
    c = (dhead('Good afternoon, Sokha', 'Sokha Crafts · live since 2 Dec', dbtn('Share store', icon='share') + dbtn('Add product', 'primary', 'plus'))
         + f'<div style="flex:1;display:grid;grid-template-columns:1.4fr 1fr;gap:28px;padding:24px 28px;overflow:hidden"><section style="display:flex;flex-direction:column;gap:12px">'
         + f'<h2 style="margin:0;font-size:16px">Needs your attention · 2</h2>{att}</section><section style="display:flex;flex-direction:column;gap:18px">'
         + f'<div style="display:flex;flex-direction:column;gap:4px"><span style="font-size:13px;color:{T["ink2"]}">Confirmed sales · this week</span><span style="font-size:30px;font-weight:700;letter-spacing:-0.025em">$210.00</span><span style="font-size:13px;color:{T["ink2"]}">14 orders</span></div>'
         + f'<div style="display:flex;flex-direction:column;gap:8px"><span style="font-size:13px;font-weight:600">Store setup · 6 of 6</span>{progress(6, 6, "Complete")}</div>'
         + alert('warn', '3 products running low', 'Rattan round bag (2), Indigo T-shirt S · Sand (0), Lotus soy candle (1)') + '</section></div>')
    reg('SW-01-Home.dc.html', 'SW-01 Seller website · Home', desk(0, c), 1440, 900, 'website', 'Seller website')

def web_product_editor():
    vr = table(['Option', 'Price ', 'In stock ', 'Reserved '], [[v, f'${p_}', str(s), str(r)] for v, p_, s, r in [('S · Indigo', '12.00', 8, 0), ('M · Indigo', '12.00', 15, 2), ('L · Indigo', '12.00', 6, 0), ('S · Sand', '12.00', 0, 0), ('M · Sand', '12.00', 11, 0), ('L · Sand', '12.00', 8, 1)]])
    left = (f'<div style="display:flex;flex-direction:column;gap:18px">{field("Product name", "Indigo cotton T-shirt")}'
            + f'<div style="display:flex;gap:6px;font-size:13px">{mini_chips(["English", "Khmer · added"], 0)}</div>'
            + field('Description', 'Soft hand-dyed cotton, woven in Takeo. Natural indigo; colour may fade slightly after washing.', multiline=True)
            + f'<div style="display:grid;grid-template-columns:1fr 1fr;gap:14px">{field("Category", "Clothes", trail=ic("chevD", 16, 2, T["ink3"]))}{field("Product code (optional)", "TEE-IND")}</div>'
            + f'<div style="display:flex;flex-direction:column;gap:10px"><div style="display:flex;justify-content:space-between;align-items:center"><h2 style="margin:0;font-size:15px">Options · Size × Colour</h2>{dbtn("Edit options", icon="sliders")}</div>{vr}</div></div>')
    photos = ''.join(f'<span style="position:relative;aspect-ratio:1;border-radius:12px;overflow:hidden">{thumb(k, 999, 0).replace("width:999px;height:999px", "width:100%;height:100%")}</span>' for k in ['tee'])
    right = (f'<div style="display:flex;flex-direction:column;gap:18px"><div style="display:flex;flex-direction:column;gap:8px"><span style="font-size:13px;font-weight:600">Photos</span>'
             + f'<div style="display:grid;grid-template-columns:2fr 1fr;gap:8px">{photos}<span style="aspect-ratio:1;border-radius:12px;border:1.5px dashed {T["ink3"]};display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;color:{T["ink2"]};font-size:12px;font-weight:600">{ic("upload", 20)}Add or drop</span></div></div>'
             + f'<div style="display:flex;flex-direction:column;gap:10px;padding:16px;border-radius:14px;background:{T["canvas"]}"><span style="font-size:13px;font-weight:600">In your store</span><span>{tag(T, "ok", "Shown in store")}</span>'
             + f'<span style="font-size:13px;color:{T["ink2"]};line-height:1.5">Customers can see and buy it. 48 in stock across 6 options.</span><div style="display:flex;gap:8px">{dbtn("Hide from store", icon="eyeoff")}{dbtn("Archive…", "danger2")}</div></div></div>')
    c = (dhead('Indigo cotton T-shirt', 'Products › Edit', dbtn('Discard') + dbtn('Save changes', 'primary'))
         + f'<div style="flex:1;display:grid;grid-template-columns:1fr 340px;gap:32px;padding:24px 28px;overflow:hidden">{left}{right}</div>')
    reg('SW-03-ProductEditor.dc.html', 'SW-03 Seller website · Product editor (one page)', desk(1, c), 1440, 900, 'website', 'Seller website')

def web_stock():
    data = [[name_cell(k, n), v, f'<span style="display:inline-flex">{stepper(s, True)}</span>', str(r), (dbtn('Save', 'primary') if t_ == 'SAVE' else t_)] for k, n, v, s, r, t_ in [
        ('tee', 'Indigo cotton T-shirt', 'S · Indigo', 8, 0, ''), ('tee', 'Indigo cotton T-shirt', 'M · Indigo', 15, 2, 'SAVE'), ('tee', 'Indigo cotton T-shirt', 'S · Sand', 0, 0, tag(T, 'dang', 'Sold out')),
        ('bag', 'Rattan round bag', 'One size', 2, 1, tag(T, 'warn', 'Low')), ('scarf', 'Silk krama scarf', 'Red check', 25, 0, ''), ('candle', 'Lotus soy candle', 'One size', 1, 0, tag(T, 'warn', 'Low')),
        ('cup', 'Celadon tea cup', 'One size', 20, 3, ''), ('basket', 'Seagrass market basket', 'Large', 6, 0, '')]]
    c = (dhead('Stock', '13 options across 9 products', dbtn('Stock history', icon='history'))
         + toolbar('Search products', mini_chips(['All', 'Running low · 3', 'Sold out · 2'], 0))
         + f'<div style="padding:0 28px;overflow:hidden">{table(["Product", "Option", "In stock", "Reserved ", ""], data, ["", "", "160px", "", "120px"])}</div>'
         + f'<p style="margin:12px 28px 0;font-size:13px;color:{T["ink2"]}">Change a number, then choose <b>Save</b> on that row. You pick a reason each time (new stock, correction, damaged). Stock can’t go below what is reserved for orders.</p>')
    reg('SW-04-Stock.dc.html', 'SW-04 Seller website · Stock (inline edit)', desk(2, c), 1440, 900, 'website', 'Seller website')

def web_orders():
    data = [[f'<b>#{n}</b>', nm, m.split(' · ')[1], m.split(' · ')[2], tag(T, k, s), w] for n, nm, m, s, k, w in ORD] + [['#1038', 'Rith', '$16.00', 'Delivery', tag(T, 'ok', 'Completed'), 'Wed 18 Dec']]
    detail = (f'<aside style="width:400px;flex:none;border-left:1px solid {T["line"]};padding:20px 24px;display:flex;flex-direction:column;gap:16px;overflow:hidden"><div style="display:flex;justify-content:space-between;align-items:center"><h2 style="margin:0;font-size:18px">#1042 · Dara</h2>{tag(T, "warn", "Check payment")}</div>'
              + alert('warn', 'Check your bank app first', 'A screenshot is not proof of payment.')
              + f'<div style="display:flex;gap:12px"><span style="width:84px;height:116px;border-radius:10px;background:{T["canvas"]};box-shadow:0 0 0 1px {T["line"]};display:flex;align-items:center;justify-content:center;color:{T["ink3"]}">{ic("image", 24, 1.5)}</span><div style="flex:1;display:flex;flex-direction:column;gap:6px">{kv("Amount", "$37.50")}{kv("Reference", "FT2512••84")}{kv("Sent", "14:31")}</div></div>'
              + order_items() + f'<div style="display:flex;gap:8px;margin-top:auto">{dbtn("Not received")}{dbtn("Money received", "primary")}</div></aside>')
    c = (dhead('Orders', 'Sokha Crafts') + f'<div style="flex:1;display:flex;min-height:0"><div style="flex:1;min-width:0;display:flex;flex-direction:column">'
         + toolbar('Search by order or customer', mini_chips(['Needs action · 2', 'In progress · 2', 'Done'], 0))
         + f'<div style="padding:0 28px">{table(["Order", "Customer", "Total ", "Delivery", "Status", "Note"], data)}</div></div>{detail}</div>')
    reg('SW-05-Orders.dc.html', 'SW-05 Seller website · Orders (list and detail)', desk(3, c), 1440, 900, 'website', 'Seller website')

def web_sales():
    bars = [22, 35, 18, 40, 28, 55, 47, 30, 62, 38, 44, 70, 52, 58, 33, 41, 60, 45, 39, 66, 72, 48, 51, 57, 43, 69, 74, 50, 61, 80]
    bh = ''.join(f'<span style="flex:1;height:{b * 2.6:.0f}px;border-radius:3px;background:{T["brand"] if i == 29 else T["line"]}"></span>' for i, b in enumerate(bars))
    stat = lambda a, b, c_: f'<div style="display:flex;flex-direction:column;gap:2px"><span style="font-size:13px;color:{T["ink2"]}">{a}</span><span style="font-size:26px;font-weight:700;letter-spacing:-0.02em;font-variant-numeric:tabular-nums">{b}</span><span style="font-size:12px;color:{T["ink3"]}">{c_}</span></div>'
    c = (dhead('Sales summary', 'Confirmed payments and completed cash orders, minus refunds', f'<span style="display:flex;gap:6px">{mini_chips(["7 days", "30 days", "90 days"], 1)}</span>' )
         + f'<div style="padding:24px 28px;display:flex;flex-direction:column;gap:24px"><div style="display:flex;gap:56px">{stat("Sales", "$842.50", "61 orders")}{stat("Average order", "$13.81", "")}{stat("Refunded", "$12.00", "1 order")}</div>'
         + f'<div role="img" aria-label="Daily confirmed sales, last 30 days" style="display:flex;align-items:flex-end;gap:6px;height:210px;border-bottom:1px solid {T["line"]}">{bh}</div>'
         + table(['Top products', 'Sold ', 'Sales '], [[name_cell('tee', 'Indigo cotton T-shirt'), '24', '$288.00'], [name_cell('scarf', 'Silk krama scarf'), '19', '$180.50'], [name_cell('bag', 'Rattan round bag'), '6', '$144.00']]) + '</div>')
    reg('SW-06-SalesSummary.dc.html', 'SW-06 Seller website · Sales summary', desk(4, c), 1440, 900, 'website', 'Seller website')

def web_settings():
    lst = ''.join(f'<a href="#" style="display:flex;flex-direction:column;padding:10px 12px;border-radius:10px;{("background:" + T["canvas"]) if i == 2 else ""}"><span style="font-weight:600;font-size:14px">{a}</span><span style="font-size:12px;color:{T["ink2"]}">{b}</span></a>'
                  for i, (a, b) in enumerate([('Store profile', 'Name, link, logo'), ('Payments', 'KHQR · Cash'), ('Delivery and pickup', '$1.50 · Stall 14'), ('Policies', 'Returns 7 days'), ('Business details', 'Shown to customers'), ('Categories', '5'), ('Pause or close store', '')]))
    form = (f'<div style="flex:1;max-width:640px;display:flex;flex-direction:column;gap:18px"><h2 style="margin:0;font-size:18px">Delivery and pickup</h2>'
            + f'<div style="display:flex;align-items:center;gap:12px">{ibox("truck", "brand")}<span style="flex:1"><b>I deliver</b><br><span style="font-size:13px;color:{T["ink2"]}">You or your courier bring the order</span></span>{switch(True)}</div>'
            + f'<div style="display:grid;grid-template-columns:1fr 1fr;gap:14px">{field("Delivery fee", "1.50", prefix="$", suffix="USD")}{field("Areas", "Phnom Penh")}</div>'
            + f'<div style="display:flex;align-items:center;gap:12px">{ibox("pin", "brand")}<span style="flex:1"><b>Customers can pick up</b><br><span style="font-size:13px;color:{T["ink2"]}">Free</span></span>{switch(True)}</div>'
            + f'<div style="display:grid;grid-template-columns:1fr 1fr;gap:14px">{field("Pickup place", "Stall 14, Russian Market")}{field("Collect within", "3 days")}</div>'
            + p('Changes apply to new orders. Open orders keep the terms shown when they were placed.') + '</div>')
    c = (dhead('Store settings', 'Sokha Crafts', dbtn('Save changes', 'primary'))
         + f'<div style="flex:1;display:flex;gap:32px;padding:20px 28px"><nav aria-label="Settings" style="width:240px;display:flex;flex-direction:column;gap:2px">{lst}</nav>{form}</div>')
    reg('SW-07-StoreSettings.dc.html', 'SW-07 Seller website · Store settings', desk(5, c), 1440, 900, 'website', 'Seller website')

def web_account():
    c = (dhead('Account', 'Sokha Chan')
         + f'<div style="padding:20px 28px;max-width:720px;display:flex;flex-direction:column;gap:14px">'
         + rows(*[row(ibox(i, 'neutral', 34), a, b, pad=12) for i, a, b in [('mail', 'Recovery email', 's•••@example.com · confirmed'), ('lock', 'Password', 'Changed 2 Dec'), ('link', 'Telegram link', 'Linked · used to sign in to the Mini App'),
                                                                 ('globe', 'Language', 'English'), ('key', 'Signed-in devices', '2 active · sign out others')]])
         + '</div>')
    reg('SW-08-Account.dc.html', 'SW-08 Seller website · Account', desk(-1, c), 1440, 900, 'website', 'Seller website')

# --- admin
def ad_login():
    box = (f'<div style="width:400px;display:flex;flex-direction:column;gap:18px;padding:32px;border-radius:20px;background:{T["surface"]};box-shadow:0 0 0 1px {T["line"]}">'
           + f'<div style="display:flex;align-items:center;gap:10px">{side([], 0, True).split("<span style=\"display:flex;flex-direction:column\">")[0].split("padding:4px 10px 14px\">")[1]}<span style="font-size:17px;font-weight:700">TeleCart admin</span></div>'
           + h1('Enter your 6-digit code', 'From your authenticator app. Step 2 of 2.', 22)
           + f'<div style="display:flex;gap:8px">' + ''.join(f'<span style="flex:1;height:52px;border-radius:12px;box-shadow:0 0 0 {"2px " + T["brand"] if i == 3 else "1px " + T["line"]};display:flex;align-items:center;justify-content:center;font-size:22px;font-weight:600">{d}</span>' for i, d in enumerate("381   ")) + '</div>'
           + btn('Verify', full=True, h=44, r=12) + p(f'{link("Use a recovery code")} · Private address only. Sessions end after 30 minutes idle.', 12) + '</div>')
    c = f'<div style="width:1440px;height:900px;display:flex;align-items:center;justify-content:center;background:{T["canvas"]};color:{T["ink"]};font-family:{fs()}">{box}</div>'
    reg('AD-01-SignInMFA.dc.html', 'AD-01 Admin · sign in, MFA step', c, 1440, 900, 'admin', 'Administrator')

def ad_overview():
    q = [('Seller verification', '6 waiting · oldest 70 min', 'shield'), ('Payment issues', '2 open', 'card'), ('Product reports', '1 to review', 'flag'), ('Legal records', '1 needs second approval', 'scale')]
    cards = ''.join(f'<a href="#" style="display:flex;flex-direction:column;gap:10px;padding:18px;border-radius:14px;box-shadow:0 0 0 1px {T["line"]}">{ibox(i, "neutral", 34)}<span style="font-weight:600">{a}</span><span style="font-size:13px;color:{T["ink2"]}">{b}</span></a>' for a, b, i in q)
    rec = table(['When', 'Administrator', 'Action', 'Target'], [['14:10', 'Rith', 'Approved verification', 'Dara Tea Corner'], ['13:52', 'Rith', 'Hid product (reason recorded)', 'Bopha Pepper Stall · listing'], ['11:03', 'Mealea', 'Restored store as paused', 'Vanna Weaving']])
    c = (dhead('Overview', 'Work queues · synthetic data') + f'<div style="padding:24px 28px;display:flex;flex-direction:column;gap:24px"><div style="display:grid;grid-template-columns:repeat(4,1fr);gap:14px">{cards}</div>'
         + f'<h2 style="margin:0;font-size:16px">Recent administrator actions</h2>{rec}</div>')
    reg('AD-02-Overview.dc.html', 'AD-02 Admin · Overview with queues', desk(0, c, admin=True, counts={1: 6, 5: 2, 6: 1}), 1440, 900, 'admin', 'Administrator')

def ad_business_profile():
    masked = lambda k, v: f'<div style="display:flex;justify-content:space-between;align-items:center;padding:10px 0;border-bottom:1px solid {T["line"]}"><span style="color:{T["ink2"]}">{k}</span><span style="display:flex;align-items:center;gap:10px"><span style="font-family:ui-monospace,Menlo,monospace">{v}</span>{dbtn("Reveal", icon="eye")}</span></div>'
    c = (dhead('Dara Tea Corner', 'Stores › Business profile', dbtn('Suspend store…', 'danger2'))
         + f'<div style="flex:1;display:grid;grid-template-columns:1fr 380px;gap:32px;padding:24px 28px"><div style="display:flex;flex-direction:column">'
         + kv('Store status', tag(T, 'ok', 'Live')) + kv('Owner', 'Seller #S-0192 · verified') + masked('Registration number', '•••• •• 4417') + masked('Business address', '•••••, Phnom Penh') + masked('ID document', 'Private file')
         + f'<p style="font-size:13px;color:{T["ink2"]};margin-top:12px">Revealing a field asks for a reason and your MFA code. The reveal is recorded in audit history.</p></div>'
         + f'<div style="display:flex;flex-direction:column;gap:14px;padding:20px;border-radius:14px;background:{T["canvas"]}"><span style="font-weight:600">Reveal registration number</span>'
         + field('Reason (required)', 'Customer complaint #C-0031 needs business identity check', multiline=True) + field('MFA code', '••• •••', focus=True)
         + f'<div style="display:flex;gap:8px">{dbtn("Cancel")}{dbtn("Reveal for 5 minutes", "primary")}</div></div></div>')
    reg('AD-04-BusinessProfile.dc.html', 'AD-04 Admin · Business profile, masked with reveal reason', desk(3, c, admin=True), 1440, 900, 'admin', 'Administrator')

def ad_products():
    data = [[name_cell(k, n, s_), r, tag(T, kk, st), dbtn('Review')] for k, n, s_, r, st, kk in [('jar', 'Herbal slimming tea', 'Rith Leaf Goods', 'Health claim reported by 2 customers', 'Reported', 'warn'), ('soap', 'Coconut soap set', 'Chanthy Clay', 'Wrong category', 'Reported', 'warn'), ('bag', 'Rattan round bag', 'Vanna Weaving', 'Hidden 13:52 · copyright photo', 'Hidden by TeleCart', 'neutral')]]
    c = (dhead('Products', 'Moderation · reports and hidden listings') + toolbar('Search by store or product', mini_chips(['To review · 2', 'Hidden by TeleCart · 1', 'All'], 0))
         + f'<div style="padding:0 28px">{table(["Product", "Report", "Status", ""], data, ["", "", "", "100px"])}</div>'
         + f'<div style="margin:20px 28px;padding:18px;border-radius:14px;background:{T["canvas"]};display:flex;flex-direction:column;gap:12px;max-width:640px"><span style="font-weight:600">Hide “Herbal slimming tea” from customers?</span>'
         + p('The seller is told the reason and can ask for a review. Open orders continue. Needs your MFA code.') + field('Reason shown to the seller', 'Health claims that need approval are not allowed', multiline=True)
         + f'<div style="display:flex;gap:8px">{dbtn("Dismiss report")}{dbtn("Hide product", "danger")}</div></div>')
    reg('AD-05-ProductModeration.dc.html', 'AD-05 Admin · Product moderation', desk(4, c, admin=True, counts={1: 6, 4: 2}), 1440, 900, 'admin', 'Administrator')

def ad_payment_issues():
    data = [['#1031', 'Bopha Pepper Stall', 'Customer says paid; seller says not received', tag(T, 'warn', 'Open · 2 days'), dbtn('Open')], ['#0987', 'Vanna Weaving', 'Refund recorded but customer disputes', tag(T, 'warn', 'Open · 5 h'), dbtn('Open')],
            ['PC-21', 'Chanthy Clay', 'New KHQR image to check', tag(T, 'neutral', 'Payment details'), dbtn('Open')]]
    c = (dhead('Payment issues', 'TeleCart never holds money. Reviews decide what the records say, not who is paid.') + toolbar('Search', mini_chips(['Open · 2', 'Payment details · 1', 'Closed'], 0))
         + f'<div style="padding:0 28px">{table(["Ref", "Store", "Issue", "Status", ""], data, ["90px", "", "", "", "90px"])}</div>')
    reg('AD-06-PaymentIssues.dc.html', 'AD-06 Admin · Payment issues', desk(5, c, admin=True, counts={1: 6, 5: 2}), 1440, 900, 'admin', 'Administrator')

def ad_legal():
    data = [['Customer terms v1.0', 'Disclosure gate (OI-019)', 'Mealea · 18 Dec · ref LGL-2026-07', tag(T, 'warn', 'Needs second approval'), dbtn('Review')], ['Seller terms v1.0', 'Seller onboarding', '—', tag(T, 'neutral', 'Not recorded'), dbtn('Record…')]]
    c = (dhead('Legal records', 'Approvals come only from actual legal review. Two different administrators. MFA for each.') + f'<div style="padding:16px 28px">{table(["Document", "Controls", "First approval", "Status", ""], data)}</div>'
         + f'<div style="margin:0 28px;padding:18px;border-radius:14px;background:{T["canvas"]};display:flex;flex-direction:column;gap:12px;max-width:680px"><span style="font-weight:600">Second approval · Customer terms v1.0</span>'
         + alert('info', 'First approval by Mealea', 'You can\'t give the second approval for a record you approved first.', 'shield')
         + field('Legal review reference', 'LGL-2026-07 · external counsel memo') + field('MFA code', '', ph='6 digits')
         + f'<div style="display:flex;gap:8px">{dbtn("Cancel")}{dbtn("Record second approval", "primary")}</div></div>')
    reg('AD-07-LegalRecords.dc.html', 'AD-07 Admin · Legal approval records (dual approval)', desk(6, c, admin=True), 1440, 900, 'admin', 'Administrator')

def ad_audit():
    data = [['19 Dec 14:10:22', 'Rith', 'verification.approved', 'Seller S-0192', '10.0.•.•'], ['19 Dec 13:52:08', 'Rith', 'product.hidden', 'Product P-8841', '10.0.•.•'], ['19 Dec 13:50:41', 'Rith', 'profile.field.revealed', 'Store ST-033 · reg. number', '10.0.•.•'],
            ['19 Dec 11:03:15', 'Mealea', 'store.restored_paused', 'Store ST-027', '10.0.•.•'], ['18 Dec 17:22:09', 'Mealea', 'legal.approval.first', 'LGL-2026-07', '10.0.•.•'], ['18 Dec 09:01:55', 'system', 'order.expired', 'Order #1019', '—']]
    c = (dhead('Audit history', 'Read-only · cannot be edited or deleted') + toolbar('Search actor, action or target', mini_chips(['Last 7 days', 'Administrators', 'System'], 0))
         + f'<div style="padding:0 28px">{table(["Time", "Actor", "Action", "Target", "Address"], [[d[0], d[1], "<code style=\"font-size:13px\">" + d[2] + "</code>", d[3], d[4]] for d in data])}</div>')
    reg('AD-08-AuditHistory.dc.html', 'AD-08 Admin · Audit history', desk(7, c, admin=True), 1440, 900, 'admin', 'Administrator')

def ad_security():
    data = [['This browser', 'Phnom Penh · today 14:02', tag(T, 'ok', 'Current')], ['Firefox · Linux', 'Phnom Penh · yesterday', dbtn('Sign out')]]
    c = (dhead('Security', 'Your administrator account') + f'<div style="padding:20px 28px;max-width:760px;display:flex;flex-direction:column;gap:20px">'
         + rows(row(ibox('key', 'ok', 34), 'Authenticator app', 'On · set up 2 Dec', chev=False), row(ibox('file', 'neutral', 34), 'Recovery codes', '8 of 10 left · create new codes'))
         + f'<h2 style="margin:0;font-size:16px">Signed-in sessions</h2>{table(["Device", "Last active", ""], data)}</div>')
    reg('AD-09-Security.dc.html', 'AD-09 Admin · Security (MFA and sessions)', desk(8, c, admin=True), 1440, 900, 'admin', 'Administrator')

def ad_stores():
    data = [[name_cell('logo', n, o), tag(T, k, s), d, dbtn('Open')] for n, o, s, k, d in [('Dara Tea Corner', 'Seller S-0192', 'Live', 'ok', '12 products'), ('Vanna Weaving', 'Seller S-0174', 'Paused by TeleCart', 'warn', 'Restored as paused 11:03'),
                                                                                      ('Bopha Pepper Stall', 'Seller S-0201', 'Draft', 'neutral', 'Setup 4 of 6'), ('Chanthy Clay', 'Seller S-0166', 'Suspended', 'dang', 'Reason recorded 12 Dec')]]
    c = (dhead('Stores', 'Status uses the same colours and words as the seller app') + toolbar('Search stores', mini_chips(['All', 'Live', 'Paused', 'Suspended'], 0)) + f'<div style="padding:0 28px">{table(["Store", "Status", "Note", ""], data, ["", "", "", "90px"])}</div>')
    reg('AD-03-Stores.dc.html', 'AD-03 Admin · Stores', desk(3, c, admin=True), 1440, 900, 'admin', 'Administrator')

# ================================================================ BUILD
def build_all():
    use(LIGHT)
    for f in [sm_session_error, sm_welcome, sm_link, sm_verification, sm_home_new, sm_setup_name, sm_setup_pay, sm_setup_delivery, sm_setup_email, sm_publish, sm_published, sm_share,
              sm_products_empty, sm_products_filter, sm_loading_offline, sm_add_error, sm_add_variants, sm_product_edit, sm_archive, sm_stock, sm_set_stock, sm_stock_history,
              sm_orders, sm_order_new, sm_order_payment, sm_order_progress, sm_order_cancel, sm_store_settings, sm_payment_password, sm_account, sm_switch_store, sm_sales,
              cm_no_store, cm_unavailable, cm_search, cm_store_info, cm_cart, cm_cart_empty, cm_ck_delivery, cm_ck_contact, cm_ck_payment, cm_ck_review, cm_placed, cm_pay, cm_upload_proof,
              cm_orders, cm_track, cm_cancelled, cm_cancel_request,
              web_home, web_product_editor, web_stock, web_orders, web_sales, web_settings, web_account,
              ad_login, ad_overview, ad_stores, ad_business_profile, ad_products, ad_payment_issues, ad_legal, ad_audit, ad_security]:
        f()
    # localisation and theme samples (page "Responsive and localisation")
    for th, km in [(DARK, False), (LIGHT, True), (DARK, True)]:
        use(th, km)
        n0 = len(BOARDS)
        sm_order_new(); sm_order_progress(); cm_ck_review(); cm_track()
        for i in range(n0, len(BOARDS)):
            f_, t_, w_, h_, _, _ = BOARDS[i]
            BOARDS[i] = (f_, t_, w_, h_, 'l10n', 'Khmer and dark' if km else 'English dark')
    use(LIGHT)

build_all()
exec(open(os.path.join(HERE, 'ds2_extra.py'), encoding='utf-8').read())

os.makedirs(OUT, exist_ok=True)
for n, s in FILES.items():
    open(os.path.join(OUT, n), 'w', encoding='utf-8').write(s)
json.dump(BOARDS, open(os.path.join(OUT, '_boards.json'), 'w'), ensure_ascii=False, indent=0)
print(len(FILES), 'files')
