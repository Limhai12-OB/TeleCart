#!/usr/bin/env python3
"""Generates Concept C artboards (.dc.html) for the TeleCart design canvas."""
import os, sys
OUT = sys.argv[1]

IMG = {
 'tee': '/_blob/3f037d27edb7a9e7d5d44d9ee6ed4bb9', 'bag': '/_blob/1a56d98eed1465238609579e10e840b8',
 'scarf': '/_blob/330e8e977f25c0dc1fac357cecefe66d', 'cup': '/_blob/1524803de9375f63cf621bf1e59c37b2',
 'jar': '/_blob/56bb41409b2c773362281bb48ed28505', 'soap': '/_blob/b4f91b931c7662b7fcd09627de549bb7',
 'candle': '/_blob/2ebf291bd15897d77860940d1d7c9d42', 'basket': '/_blob/dd5ecd2c6b37a43dbc5f8d56a81dcd9a',
 'cover': '/_blob/ea883f52fc952d2d21e3df7d5b44202e', 'logo': '/_blob/11b502b4545ebc275d1425510918ed79',
}
LIGHT = dict(canvas='#F6F6F4', surface='#FFFFFF', raised='#FFFFFF', line='#E7E7E4', ink='#111113', ink2='#5B5B63',
             ink3='#6E6E77', brand='#1E5AA8', brandText='#1E5AA8', brandSoft='#EAF1FB', onBrand='#FFFFFF',
             succ='#127A3D', succBg='#E9F6EE', warn='#A65A00', warnBg='#FDF3E3', dang='#B42318', dangBg='#FDECEA',
             sel='#111113', selText='#FFFFFF', tgLink='#2481CC', field='#FFFFFF',
             shadow='0 10px 30px rgb(17 17 19 / 10%), 0 0 0 1px rgb(17 17 19 / 6%)')
DARK = dict(canvas='#0C0C0F', surface='#15151A', raised='#1D1D24', line='#2A2A33', ink='#F2F2F4', ink2='#A6A6B0',
            ink3='#8A8A95', brand='#2D6CD2', brandText='#8CB6FF', brandSoft='#1A2236', onBrand='#FFFFFF',
            succ='#6EE7A0', succBg='#14231A', warn='#F5C451', warnBg='#2A2112', dang='#F87171', dangBg='#2A1517',
            sel='#F2F2F4', selText='#0C0C0F', tgLink='#6AB2F2', field='#15151A',
            shadow='0 10px 30px rgb(0 0 0 / 55%), 0 0 0 1px rgb(255 255 255 / 7%)')

I = {  # 24px stroke icons (Lucide-style, drawn for TeleCart)
 'home': '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
 'box': '<path d="M21 8 12 3 3 8v8l9 5 9-5z"/><path d="m3 8 9 5 9-5M12 13v8"/>',
 'stock': '<path d="M3 21V9l9-6 9 6v12"/><path d="M7 21v-8h10v8M7 17h10"/>',
 'orders': '<path d="M6 2h12v20l-3-2-3 2-3-2-3 2z"/><path d="M9 7h6M9 11h6M9 15h4"/>',
 'share': '<path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7"/><path d="M12 3v12M7 8l5-5 5 5"/>',
 'gear': '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M2 12h3M19 12h3M4.9 19.1 7 17M17 7l2.1-2.1"/>',
 'search': '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
 'plus': '<path d="M12 5v14M5 12h14"/>',
 'camera': '<path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="3.5"/>',
 'chevR': '<path d="m9 6 6 6-6 6"/>', 'chevD': '<path d="m6 9 6 6 6-6"/>', 'back': '<path d="m15 6-6 6 6 6"/>',
 'store': '<path d="M3 9l1.5-5h15L21 9v11H3zM3 9h18"/><path d="M9 20v-6h6v6"/>',
 'cart': '<circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M2 3h3l2.5 12h11L21 7H6"/>',
 'check': '<path d="m5 12 5 5 9-10"/>', 'more': '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
 'filter': '<path d="M4 6h16M7 12h10M10 18h4"/>', 'eyeoff': '<path d="M3 3l18 18M10.6 5.1A9.8 9.8 0 0 1 12 5c6 0 9.5 7 9.5 7a17 17 0 0 1-3 3.8M6.6 6.6C3.9 8.4 2.5 12 2.5 12s3.5 7 9.5 7a9 9 0 0 0 4.4-1.1"/>',
 'alert': '<path d="M12 3 2 20h20z"/><path d="M12 10v4M12 17h.01"/>', 'clock': '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
 'truck': '<path d="M3 6h11v10H3zM14 9h4l3 3v4h-7"/><circle cx="7" cy="18" r="2"/><circle cx="17" cy="18" r="2"/>',
 'return': '<path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>', 'shield': '<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z"/>',
 'user': '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>', 'help': '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14M12 17h.01"/>',
 'file': '<path d="M6 2h9l5 5v15H6z"/><path d="M14 2v6h6"/>', 'lock': '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
 'flag': '<path d="M5 21V4h11l-2 4 2 4H5"/>', 'sliders': '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
 'list': '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
}
def ic(name, size=22, sw=1.75, color='currentColor', extra=''):
    return (f'<svg width="{size}" height="{size}" viewBox="0 0 24 24" fill="none" stroke="{color}" stroke-width="{sw}" '
            f'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"{extra}>{I[name]}</svg>')

FONTS = '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&amp;family=Noto+Sans+Khmer:wght@400;500;600;700&amp;display=swap">'

def page(title, lang, w, h, body, extra_css='', script_state=None, renderer='return {};'):
    logic = script_state or ('class Component extends DCLogic {\n  renderVals() { ' + renderer + ' }\n}')
    return f'''<!doctype html>
<html lang="{lang}">
<head>
<meta charset="utf-8">
<title>{title}</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
{FONTS}
<style>
body{{margin:0}}
a{{text-decoration:none;color:inherit}}
button,input{{font:inherit;color:inherit}}
button{{cursor:pointer;transition:transform 120ms cubic-bezier(.2,0,0,1),background-color 120ms,box-shadow 120ms}}
button:active{{transform:scale(.97)}}
:focus-visible{{outline:2px solid #229ED9;outline-offset:2px}}
@media (prefers-reduced-motion: reduce){{button{{transition:none}}button:active{{transform:none}}}}
{extra_css}
</style>
</helmet>
{body}
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{{"$preview":{{"width":{w},"height":{h}}}}}'>
{logic}
</script>
</body>
</html>
'''

def font_stack(km):
    return "'Noto Sans Khmer',Inter,system-ui,sans-serif" if km else "Inter,'Noto Sans Khmer',system-ui,sans-serif"

def tg_header(t, back=False, title='TeleCart'):
    left = (f'<span style="display:flex;align-items:center;gap:2px;color:{t["tgLink"]};font-size:16px">{ic("back",20,2.2)}Back</span>'
            if back else f'<span style="color:{t["tgLink"]};font-size:16px">Close</span>')
    return f'''<div style="height:56px;flex:none;display:flex;align-items:center;justify-content:space-between;padding:0 16px;background:{t['canvas']};font-family:Inter,system-ui,sans-serif">
  {left}
  <div style="display:flex;flex-direction:column;align-items:center"><span style="font-weight:600;font-size:16px;color:{t['ink']}">{title}</span><span style="font-size:12px;color:{t['ink3']}">mini app</span></div>
  <span aria-hidden="true" style="width:28px;height:28px;border-radius:14px;border:1.5px solid {t['tgLink']};display:flex;align-items:center;justify-content:center;color:{t['tgLink']};font-size:13px">···</span>
</div>'''

def tabbar(t, items, active, km=False, label='Main'):
    out = []
    for i, (icon, text, badge) in enumerate(items):
        on = i == active
        b = (f'<span style="position:absolute;top:-4px;right:-8px;min-width:18px;height:18px;padding:0 5px;box-sizing:border-box;border-radius:9px;background:{t["brand"]};color:#fff;font-size:11px;font-weight:700;display:flex;align-items:center;justify-content:center;font-family:Inter,sans-serif">{badge}</span>' if badge else '')
        pill = f'background:{t["brandSoft"]};color:{t["brandText"]}' if on else f'color:{t["ink2"]}'
        out.append(f'''<a href="#"{' aria-current="page"' if on else ''} style="flex:1;min-width:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;font-size:{12 if km else 11}px;line-height:{1.5 if km else 1.3};font-weight:{600 if on else 500};color:{t['brandText'] if on else t['ink2']}">
      <span style="position:relative;width:52px;height:30px;border-radius:15px;display:flex;align-items:center;justify-content:center;{pill}">{ic(icon,21,2 if on else 1.75)}{b}</span>{text}</a>''')
    return f'''<nav aria-label="{label}" style="position:absolute;left:12px;right:12px;bottom:20px;height:66px;display:flex;align-items:center;padding:0 6px;border-radius:24px;background:{t['raised']};box-shadow:{t['shadow']}">
    {''.join(out)}
  </nav>'''

def tag(t, kind, text, icon=None):
    col, bg = {'ok': (t['succ'], t['succBg']), 'warn': (t['warn'], t['warnBg']), 'dang': (t['dang'], t['dangBg']),
               'neutral': (t['ink2'], t['canvas']), 'brand': (t['brandText'], t['brandSoft'])}[kind]
    mark = ic(icon, 13, 2.2) if icon else f'<span style="width:6px;height:6px;border-radius:3px;background:{col}"></span>'
    return f'<span style="display:inline-flex;align-items:center;gap:5px;height:22px;padding:0 8px;border-radius:11px;background:{bg};color:{col};font-size:12px;font-weight:600;white-space:nowrap">{mark}{text}</span>'

FILES = {}

# ---------------- Seller home (4 variants) ----------------
EN = dict(lang='en', greet='Good afternoon, Sokha', store='Sokha Crafts', live='Live', h1='2 new orders', h2='need your attention',
          sub='The oldest has waited 25 minutes', review='Review orders', share='Share store',
          o1='#1042 · Dara', o1m='2 items · $36.00 · KHQR', o1t='Check payment', o2='#1041 · Vanna', o2m='1 item · $12.00 · Cash on delivery', o2t='New',
          ready='Store setup', readyN='4 of 6', next='Next: add a pickup place', add='Add a product', addSub='Start with a photo — takes about 30 seconds',
          week='This week', weekV='$210.00', weekN='14 orders', tabs=['Home', 'Products', 'Stock', 'Orders'], days='MTWTFSS')
KM = dict(lang='km', greet='ទិវាសួស្តី សុខា', store='សុខា ហត្ថកម្ម', live='កំពុងលក់', h1='ការបញ្ជាទិញថ្មី ២', h2='កំពុងរង់ចាំអ្នក',
          sub='ចាស់ជាងគេបានរង់ចាំ ២៥ នាទី', review='មើលការបញ្ជាទិញ', share='ចែករំលែកហាង',
          o1='#1042 · ដារ៉ា', o1m='ទំនិញ ២ · $36.00 · KHQR', o1t='ពិនិត្យការទូទាត់', o2='#1041 · វណ្ណា', o2m='ទំនិញ ១ · $12.00 · បង់ពេលទទួល', o2t='ថ្មី',
          ready='ការរៀបចំហាង', readyN='៤ ក្នុង ៦', next='បន្ទាប់៖ បន្ថែមទីតាំងមកយកទំនិញ', add='បន្ថែមផលិតផល', addSub='ចាប់ផ្តើមដោយរូបថត — ប្រហែល ៣០ វិនាទី',
          week='សប្តាហ៍នេះ', weekV='$210.00', weekN='ការបញ្ជាទិញ ១៤', tabs=['ទំព័រដើម', 'ផលិតផល', 'ស្តុក', 'ការបញ្ជាទិញ'], days='       ')

def seller_home(t, s, name, title):
    km = s['lang'] == 'km'
    lh = 1.6 if km else 1.25
    track = '0' if km else '-0.025em'
    bars = [40, 62, 35, 80, 55, 92, 70]
    bar_html = ''.join(f'<span style="flex:1;display:flex;flex-direction:column;align-items:center;gap:4px"><span style="width:100%;height:{b*0.42:.0f}px;border-radius:4px;background:{t["brand"] if i==5 else t["line"]}"></span><span style="font-size:10px;color:{t["ink3"]}">{s["days"][i]}</span></span>' for i, b in enumerate(bars))
    segs = ''.join(f'<span style="flex:1;height:6px;border-radius:3px;background:{t["brand"] if i<4 else t["line"]}"></span>' for i in range(6))
    body = f'''<div style="width:390px;height:844px;position:relative;display:flex;flex-direction:column;background:{t['canvas']};color:{t['ink']};font-family:{font_stack(km)};overflow:hidden">
  {tg_header(t)}
  <main style="flex:1;display:flex;flex-direction:column;padding:4px 20px 0;gap:22px">
    <div style="display:flex;align-items:center;gap:12px">
      <img src="{IMG['logo']}" alt="" style="width:40px;height:40px;border-radius:12px;flex:none">
      <div style="flex:1;min-width:0;display:flex;flex-direction:column">
        <span style="font-size:12px;line-height:1.5;color:{t['ink2']}">{s['greet']}</span>
        <button aria-label="Switch store" style="display:flex;align-items:center;gap:4px;padding:0;border:0;background:none;font-size:17px;line-height:{1.6 if km else 1.35};font-weight:600;text-align:left">{s['store']}<span style="color:{t['ink3']};display:flex">{ic('chevD',16,2)}</span>
          <span style="margin-left:6px;display:inline-flex;align-items:center;gap:5px;font-size:12px;font-weight:600;color:{t['succ']}"><span style="width:7px;height:7px;border-radius:4px;background:{t['succ']};box-shadow:0 0 0 3px {t['succBg']}"></span>{s['live']}</span></button>
      </div>
      <button aria-label="Store settings" style="width:40px;height:40px;border-radius:20px;border:1px solid {t['line']};background:{t['surface']};color:{t['ink2']};display:flex;align-items:center;justify-content:center;flex:none">{ic('sliders',19)}</button>
    </div>

    <section aria-labelledby="att" style="display:flex;flex-direction:column;gap:14px">
      <h1 id="att" style="margin:0;font-size:{26 if km else 30}px;line-height:{lh};letter-spacing:{track};font-weight:700">{s['h1']}<br><span style="color:{t['ink3']};font-weight:600">{s['h2']}</span></h1>
      <span style="display:flex;align-items:center;gap:6px;font-size:13px;line-height:1.5;color:{t['ink2']};margin-top:-6px">{ic('clock',15)}{s['sub']}</span>
      <div style="display:flex;gap:8px">
        <button style="flex:1.25;height:46px;border:0;border-radius:23px;background:{t['brand']};color:{t['onBrand']};font-size:15px;font-weight:600;line-height:1.3">{s['review']}</button>
        <button style="flex:1;height:46px;border-radius:23px;border:1px solid {t['line']};background:{t['surface']};font-size:15px;font-weight:600;display:flex;align-items:center;justify-content:center;gap:6px;line-height:1.3">{ic('share',17,2)}{s['share']}</button>
      </div>
      <div style="display:flex;flex-direction:column;border-top:1px solid {t['line']}">
        <a href="#" style="display:flex;align-items:center;gap:12px;padding:12px 0;border-bottom:1px solid {t['line']}"><span style="width:38px;height:38px;border-radius:19px;background:{t['warnBg']};color:{t['warn']};display:flex;align-items:center;justify-content:center;flex:none">{ic('alert',18,2)}</span><span style="flex:1;min-width:0;display:flex;flex-direction:column"><span style="font-size:15px;line-height:1.45;font-weight:600">{s['o1']}</span><span style="font-size:13px;line-height:1.45;color:{t['ink2']};white-space:nowrap;overflow:hidden;text-overflow:ellipsis">{s['o1m']}</span></span>{tag(t,'warn',s['o1t'])}</a>
        <a href="#" style="display:flex;align-items:center;gap:12px;padding:12px 0;border-bottom:1px solid {t['line']}"><span style="width:38px;height:38px;border-radius:19px;background:{t['brandSoft']};color:{t['brandText']};display:flex;align-items:center;justify-content:center;flex:none">{ic('orders',18,2)}</span><span style="flex:1;min-width:0;display:flex;flex-direction:column"><span style="font-size:15px;line-height:1.45;font-weight:600">{s['o2']}</span><span style="font-size:13px;line-height:1.45;color:{t['ink2']};white-space:nowrap;overflow:hidden;text-overflow:ellipsis">{s['o2m']}</span></span>{tag(t,'brand',s['o2t'])}</a>
      </div>
    </section>

    <a href="#" style="display:flex;flex-direction:column;gap:8px">
      <span style="display:flex;justify-content:space-between;align-items:baseline;font-size:13px;line-height:1.5"><span style="font-weight:600">{s['ready']}</span><span style="color:{t['ink2']}">{s['readyN']}</span></span>
      <span role="img" aria-label="{s['readyN']}" style="display:flex;gap:4px">{segs}</span>
      <span style="display:flex;align-items:center;justify-content:space-between;font-size:14px;line-height:1.5;color:{t['brandText']};font-weight:600">{s['next']}{ic('chevR',16,2)}</span>
    </a>

    <a href="#" style="display:flex;align-items:center;gap:14px;padding:14px;border-radius:18px;background:{t['surface']};border:1px solid {t['line']}">
      <span style="width:48px;height:48px;border-radius:14px;background:{t['brand']};color:#fff;display:flex;align-items:center;justify-content:center;flex:none">{ic('camera',22,1.9)}</span>
      <span style="flex:1;min-width:0;display:flex;flex-direction:column"><span style="font-size:16px;line-height:1.45;font-weight:600">{s['add']}</span><span style="font-size:13px;line-height:1.45;color:{t['ink2']}">{s['addSub']}</span></span>
      <span style="color:{t['ink3']}">{ic('plus',20,2)}</span>
    </a>

    <section style="display:flex;align-items:flex-end;gap:18px">
      <div style="display:flex;flex-direction:column;gap:2px;flex:none">
        <span style="font-size:13px;line-height:1.5;color:{t['ink2']}">{s['week']}</span>
        <span style="font-size:24px;line-height:1.2;font-weight:700;letter-spacing:-0.02em;font-variant-numeric:tabular-nums;font-family:Inter,sans-serif">{s['weekV']}</span>
        <span style="font-size:13px;line-height:1.5;color:{t['ink2']}">{s['weekN']}</span>
      </div>
      <div role="img" aria-label="Sales by day this week" style="flex:1;display:flex;align-items:flex-end;gap:6px;height:58px">{bar_html}</div>
    </section>
  </main>
  {tabbar(t, [('home', s['tabs'][0], ''), ('box', s['tabs'][1], ''), ('stock', s['tabs'][2], ''), ('orders', s['tabs'][3], '2')], 0, km)}
</div>'''
    FILES[name] = page(title, s['lang'], 390, 844, body)

seller_home(LIGHT, EN, 'C-SellerHome.dc.html', 'Concept C — Seller home')
seller_home(DARK, EN, 'C-SellerHome-dark.dc.html', 'Concept C — Seller home, dark')
seller_home(LIGHT, KM, 'C-SellerHome-km.dc.html', 'Concept C — Seller home, Khmer')
seller_home(DARK, KM, 'C-SellerHome-km-dark.dc.html', 'Concept C — Seller home, Khmer, dark')

# ---------------- Add product ----------------
def add_product(t):
    body = f'''<div style="width:390px;height:844px;display:flex;flex-direction:column;background:{t['canvas']};color:{t['ink']};font-family:{font_stack(False)};overflow:hidden">
  {tg_header(t, back=True)}
  <form style="flex:1;display:flex;flex-direction:column;gap:18px;padding:4px 20px 0">
    <h1 style="margin:0;font-size:26px;line-height:1.2;letter-spacing:-0.025em;font-weight:700">New product</h1>
    <div style="display:flex;gap:10px;align-items:stretch">
      <div style="position:relative;width:150px;height:188px;flex:none;border-radius:18px;overflow:hidden">
        <img src="{IMG['tee']}" alt="Photo 1 of 1: indigo T-shirt" style="width:100%;height:100%;object-fit:cover;display:block">
        <span style="position:absolute;left:8px;bottom:8px;height:22px;padding:0 8px;border-radius:11px;background:rgb(17 17 19 / 72%);color:#fff;font-size:11px;font-weight:600;display:flex;align-items:center">Cover</span>
      </div>
      <button type="button" style="flex:1;border-radius:18px;border:1.5px dashed {t['ink3']};background:{t['surface']};display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;padding:12px">
        <span style="width:44px;height:44px;border-radius:22px;background:{t['brandSoft']};color:{t['brandText']};display:flex;align-items:center;justify-content:center">{ic('camera',22,1.9)}</span>
        <span style="font-size:14px;font-weight:600">Add photos</span>
        <span style="font-size:12px;line-height:1.4;color:{t['ink2']};text-align:center">Camera or gallery<br>up to 8 · JPEG or PNG</span>
      </button>
    </div>
    <p style="margin:-8px 0 0;font-size:12px;line-height:1.5;color:{t['ink2']}">Photo won’t open? <a href="#" style="color:{t['brandText']};font-weight:600">Send it to the TeleCart bot</a> and pick it here.</p>

    <div style="display:flex;flex-direction:column;border-radius:16px;background:{t['field']};border:1px solid {t['line']};overflow:hidden">
      <label style="display:flex;flex-direction:column;padding:10px 14px;border-bottom:1px solid {t['line']}"><span style="font-size:12px;font-weight:500;color:{t['ink2']}">Product name</span><input value="Indigo cotton T-shirt" style="border:0;background:transparent;padding:2px 0 0;font-size:17px;font-weight:500;outline:none"></label>
      <div style="display:flex">
        <label style="flex:1;display:flex;flex-direction:column;padding:10px 14px;border-right:1px solid {t['line']}"><span style="font-size:12px;font-weight:500;color:{t['ink2']}">Price</span><span style="display:flex;align-items:baseline;gap:4px;padding-top:2px"><span style="font-size:17px;color:{t['ink3']}">$</span><input value="12.00" inputmode="decimal" style="width:100%;border:0;background:transparent;padding:0;font-size:17px;font-weight:600;font-variant-numeric:tabular-nums;outline:none"><span style="font-size:11px;font-weight:600;color:{t['ink3']}">USD</span></span></label>
        <div style="flex:1;display:flex;flex-direction:column;padding:10px 14px"><span id="stl" style="font-size:12px;font-weight:500;color:{t['ink2']}">Stock</span>
          <span role="group" aria-labelledby="stl" style="display:flex;align-items:center;justify-content:space-between;padding-top:2px"><button type="button" aria-label="Decrease stock" style="width:30px;height:30px;border-radius:15px;border:1px solid {t['line']};background:{t['canvas']};font-size:18px;line-height:1">−</button><span style="font-size:17px;font-weight:600;font-variant-numeric:tabular-nums">12</span><button type="button" aria-label="Increase stock" style="width:30px;height:30px;border-radius:15px;border:1px solid {t['line']};background:{t['canvas']};font-size:18px;line-height:1">+</button></span></div>
      </div>
    </div>

    <label style="display:flex;align-items:center;gap:12px;padding:2px 0">
      <span style="flex:1;display:flex;flex-direction:column"><span style="font-size:15px;font-weight:600">Sizes, colours or other options</span><span style="font-size:13px;line-height:1.45;color:{t['ink2']}">Turn on if customers must choose, for example S, M, L</span></span>
      <span role="switch" aria-checked="false" tabindex="0" style="width:50px;height:30px;border-radius:15px;background:{t['line']};padding:3px;box-sizing:border-box;flex:none"><span style="display:block;width:24px;height:24px;border-radius:12px;background:#fff;box-shadow:0 1px 3px rgb(0 0 0 / 25%)"></span></span>
    </label>

    <button type="button" aria-expanded="false" style="display:flex;align-items:center;gap:12px;padding:14px 0;border:0;border-top:1px solid {t['line']};background:none;text-align:left">
      <span style="flex:1;display:flex;flex-direction:column;gap:6px"><span style="font-size:15px;font-weight:600">More details</span>
        <span style="display:flex;flex-wrap:wrap;gap:6px">{''.join(f'<span style="height:24px;padding:0 9px;border-radius:12px;background:{t["surface"]};border:1px solid {t["line"]};font-size:12px;color:{t["ink2"]};display:inline-flex;align-items:center">{x}</span>' for x in ['Description','Category','Khmer name','Product code'])}</span></span>
      <span style="color:{t['ink3']}">{ic('chevD',18,2)}</span>
    </button>
  </form>
  <div style="flex:none;display:flex;gap:8px;padding:10px 16px 28px;background:{t['canvas']};border-top:1px solid {t['line']}">
    <div style="flex:1;height:50px;border-radius:14px;background:{t['surface']};border:1px solid {t['line']};box-sizing:border-box;font-size:16px;font-weight:600;display:flex;align-items:center;justify-content:center">Save as draft</div>
    <div style="flex:1.3;height:50px;border-radius:14px;background:{t['brand']};color:#fff;font-size:16px;font-weight:600;display:flex;align-items:center;justify-content:center;gap:6px">{ic('check',18,2.2)}Add to store</div>
  </div>
</div>'''
    FILES['C-AddProduct.dc.html'] = page('Concept C — Add product', 'en', 390, 844, body)
add_product(LIGHT)

# ---------------- Product list (seller) ----------------
PRODUCTS = [
 ('tee', 'Indigo cotton T-shirt', 'Clothes', '$12.00', '6 options', ('neutral', '48 in stock'), None),
 ('bag', 'Rattan round bag', 'Bags', '$24.00', '', ('warn', 'Only 2 left'), None),
 ('scarf', 'Silk krama scarf', 'Scarves', '$9.50', '3 colours', ('neutral', '25 in stock'), None),
 ('jar', 'Palm sugar, 500 g', 'Food', '$4.50', '', ('dang', 'Sold out'), None),
 ('cup', 'Celadon tea cup', 'Home', '$7.00', '', ('neutral', '18 in stock'), None),
 ('soap', 'Coconut soap, set of 3', 'Beauty', '$6.00', '', ('neutral', '60 in stock'), 'Draft'),
 ('candle', 'Lotus soy candle', 'Home', '$11.00', '', ('neutral', '14 in stock'), 'Hidden'),
]
def product_list(t):
    rows = []
    for key, name, cat, price, opts, (sk, st), state in PRODUCTS:
        stock = (f'<span style="font-size:13px;color:{t["ink2"]}">{st}</span>' if sk == 'neutral' else tag(t, sk, st))
        stt = ''
        if state == 'Draft': stt = tag(t, 'neutral', 'Draft', 'file')
        if state == 'Hidden': stt = tag(t, 'neutral', 'Hidden', 'eyeoff')
        rows.append(f'''<a href="#" style="display:flex;align-items:center;gap:14px;padding:10px 0;border-bottom:1px solid {t['line']}">
        <img src="{IMG[key]}" alt="" style="width:60px;height:60px;border-radius:14px;object-fit:cover;flex:none{';opacity:.55' if state else ''}">
        <span style="flex:1;min-width:0;display:flex;flex-direction:column;gap:3px">
          <span style="font-size:15px;line-height:1.35;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">{name}</span>
          <span style="display:flex;align-items:center;gap:8px;font-size:13px;color:{t['ink2']}"><b style="color:{t['ink']};font-weight:600;font-variant-numeric:tabular-nums">{price}</b>{'· ' + opts if opts else ''}</span>
          <span style="display:flex;gap:6px;align-items:center">{stock}{stt}</span>
        </span>
        <span style="color:{t['ink3']}">{ic('chevR',18,2)}</span></a>''')
    chips = [('All', '27', True), ('In store', '22', False), ('Drafts', '2', False), ('Hidden', '3', False), ('Low stock', '3', False)]
    chip_html = ''.join(f'<button aria-pressed="{str(on).lower()}" style="height:34px;padding:0 13px;border-radius:17px;flex:none;font-size:13px;font-weight:600;border:{"0" if on else "1px solid " + t["line"]};background:{t["sel"] if on else t["surface"]};color:{t["selText"] if on else t["ink"]}">{n} <span style="opacity:.6;font-weight:500">{c}</span></button>' for n, c, on in chips)
    body = f'''<div style="width:390px;height:844px;position:relative;display:flex;flex-direction:column;background:{t['canvas']};color:{t['ink']};font-family:{font_stack(False)};overflow:hidden">
  {tg_header(t)}
  <main style="flex:1;display:flex;flex-direction:column;gap:14px;padding:4px 20px 0">
    <div style="display:flex;align-items:center;gap:10px"><h1 style="margin:0;font-size:28px;line-height:1.2;letter-spacing:-0.025em;font-weight:700;flex:1">Products</h1>
      <button style="height:38px;padding:0 14px 0 10px;border:0;border-radius:19px;background:{t['brand']};color:#fff;font-size:14px;font-weight:600;display:flex;align-items:center;gap:4px">{ic('plus',18,2.2)}Add</button></div>
    <label style="display:flex;align-items:center;gap:8px;height:44px;padding:0 14px;border-radius:14px;background:{t['surface']};border:1px solid {t['line']};color:{t['ink3']}">{ic('search',18,2)}<input aria-label="Search products" placeholder="Search 27 products" style="flex:1;border:0;background:transparent;font-size:16px;outline:none"></label>
    <div role="toolbar" aria-label="Filter" style="display:flex;gap:6px;overflow:hidden;margin-right:-20px">{chip_html}</div>
    <div style="display:flex;flex-direction:column;border-top:1px solid {t['line']}">{''.join(rows)}</div>
  </main>
  {tabbar(t, [('home', 'Home', ''), ('box', 'Products', ''), ('stock', 'Stock', ''), ('orders', 'Orders', '2')], 1)}
</div>'''
    FILES['C-ProductList.dc.html'] = page('Concept C — Product list', 'en', 390, 844, body)
product_list(LIGHT)

# ---------------- Storefront ----------------
GRID = [('scarf', 'Silk krama scarf', '$9.50', ''), ('bag', 'Rattan round bag', '$24.00', 'Only 2 left'),
        ('cup', 'Celadon tea cup', '$7.00', ''), ('jar', 'Palm sugar, 500 g', '$4.50', 'Sold out')]
def storefront(t, name, title):
    cats = [('All', True), ('Clothes', False), ('Bags', False), ('Home', False), ('Food', False), ('Beauty', False)]
    cat_html = ''.join(f'<button role="tab" aria-selected="{str(on).lower()}" style="height:34px;padding:0 14px;border-radius:17px;flex:none;font-size:14px;font-weight:{600 if on else 500};border:{"0" if on else "1px solid " + t["line"]};background:{t["sel"] if on else "transparent"};color:{t["selText"] if on else t["ink"]}">{c}</button>' for c, on in cats)
    grid = ''.join(f'''<a href="#" style="display:flex;flex-direction:column;gap:8px">
        <span style="position:relative;display:block;aspect-ratio:4/5;border-radius:16px;overflow:hidden"><img src="{IMG[k]}" alt="{n}" style="width:100%;height:100%;object-fit:cover;display:block{';filter:grayscale(.5);opacity:.75' if b=='Sold out' else ''}">
          {f'<span style="position:absolute;left:8px;top:8px;height:22px;padding:0 8px;border-radius:11px;background:{t["raised"]};color:{t["dang"] if b=="Sold out" else t["warn"]};font-size:11px;font-weight:700;display:flex;align-items:center">{b}</span>' if b else ''}</span>
        <span style="display:flex;flex-direction:column;gap:1px;padding:0 2px"><span style="font-size:14px;line-height:1.35;color:{t['ink2']}">{n}</span><span style="font-size:16px;font-weight:700;font-variant-numeric:tabular-nums">{p}</span></span></a>''' for k, n, p, b in GRID)
    body = f'''<div style="width:390px;height:844px;position:relative;display:flex;flex-direction:column;background:{t['canvas']};color:{t['ink']};font-family:{font_stack(False)};overflow:hidden">
  {tg_header(t)}
  <main style="flex:1;display:flex;flex-direction:column;gap:16px;overflow:hidden">
    <div style="position:relative;margin:0 12px;height:150px;flex:none;border-radius:20px;overflow:hidden"><img src="{IMG['cover']}" alt="Sokha Crafts shop shelf" style="width:100%;height:100%;object-fit:cover;display:block"></div>
    <div style="display:flex;align-items:flex-start;gap:12px;padding:0 20px;margin-top:-44px;position:relative">
      <img src="{IMG['logo']}" alt="" style="width:64px;height:64px;border-radius:18px;border:4px solid {t['canvas']};flex:none">
      <div style="flex:1"></div>
      <button aria-label="Store information" style="margin-top:36px;height:34px;padding:0 12px;border-radius:17px;border:1px solid {t['line']};background:{t['surface']};font-size:13px;font-weight:600">About</button>
    </div>
    <div style="display:flex;flex-direction:column;gap:4px;padding:0 20px;margin-top:-10px">
      <h1 style="margin:0;font-size:26px;line-height:1.15;letter-spacing:-0.025em;font-weight:700">Sokha Crafts</h1>
      <span style="font-size:14px;line-height:1.45;color:{t['ink2']}">Handmade goods from Cambodian makers</span>
      <span style="display:flex;gap:14px;font-size:12px;color:{t['ink2']};padding-top:2px"><span style="display:flex;align-items:center;gap:4px">{ic('truck',14,2)}Delivery in Phnom Penh</span><span style="display:flex;align-items:center;gap:4px">{ic('store',14,2)}Pickup</span></span>
    </div>
    <label style="margin:0 20px;display:flex;align-items:center;gap:8px;height:44px;padding:0 14px;border-radius:22px;background:{t['surface']};border:1px solid {t['line']};color:{t['ink3']}">{ic('search',18,2)}<input aria-label="Search this store" placeholder="Search this store" style="flex:1;border:0;background:transparent;font-size:16px;outline:none"></label>
    <div role="tablist" aria-label="Categories" style="display:flex;gap:6px;padding:0 20px;overflow:hidden">{cat_html}</div>
    <div style="display:flex;justify-content:space-between;align-items:baseline;padding:2px 20px 0"><h2 style="margin:0;font-size:18px;letter-spacing:-0.01em;font-weight:700">New this week</h2><a href="#" style="font-size:13px;font-weight:600;color:{t['brandText']}">See all</a></div>
    <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:18px 12px;padding:0 20px">{grid}</div>
  </main>
  {tabbar(t, [('store', 'Store', ''), ('cart', 'Cart', '2'), ('orders', 'My orders', '')], 0, label='Store')}
</div>'''
    FILES[name] = page(title, 'en', 390, 844, body)
storefront(LIGHT, 'C-Storefront.dc.html', 'Concept C — Customer store home')
storefront(DARK, 'C-Storefront-dark.dc.html', 'Concept C — Customer store home, dark')

# ---------------- Product detail (customer) ----------------
def product_detail(t):
    sizes = [('S', False, False), ('M', True, False), ('L', False, False), ('XL', False, True)]
    size_html = ''.join(f'<button aria-pressed="{str(sel).lower()}"{" disabled aria-label=\"XL, sold out\"" if dis else ""} style="min-width:56px;height:44px;padding:0 12px;border-radius:12px;font-size:15px;font-weight:600;border:{"2px solid " + t["ink"] if sel else "1px solid " + t["line"]};background:{t["surface"]};color:{t["ink3"] if dis else t["ink"]};{"text-decoration:line-through;" if dis else ""}">{s}</button>' for s, sel, dis in sizes)
    body = f'''<div style="width:390px;height:844px;display:flex;flex-direction:column;background:{t['canvas']};color:{t['ink']};font-family:{font_stack(False)};overflow:hidden">
  {tg_header(t, back=True)}
  <main style="flex:1;display:flex;flex-direction:column;overflow:hidden">
    <div style="position:relative;height:336px;flex:none;margin:0 12px;border-radius:22px;overflow:hidden">
      <img src="{IMG['tee']}" alt="Indigo cotton T-shirt, front" style="width:100%;height:100%;object-fit:cover;display:block">
      <span aria-hidden="true" style="position:absolute;left:50%;bottom:12px;transform:translateX(-50%);display:flex;gap:6px;padding:6px 8px;border-radius:10px;background:rgb(17 17 19 / 45%)"><span style="width:16px;height:6px;border-radius:3px;background:#fff"></span><span style="width:6px;height:6px;border-radius:3px;background:rgb(255 255 255 / 60%)"></span><span style="width:6px;height:6px;border-radius:3px;background:rgb(255 255 255 / 60%)"></span></span>
    </div>
    <div style="display:flex;flex-direction:column;gap:16px;padding:16px 20px 0">
      <div style="display:flex;flex-direction:column;gap:4px">
        <span style="font-size:12px;font-weight:600;color:{t['ink3']}">Sokha Crafts · Clothes</span>
        <h1 style="margin:0;font-size:24px;line-height:1.2;letter-spacing:-0.02em;font-weight:700">Indigo cotton T-shirt</h1>
        <span style="display:flex;align-items:center;gap:10px;padding-top:2px"><span style="font-size:22px;font-weight:700;font-variant-numeric:tabular-nums">$12.00</span>{tag(t,'ok','In stock')}</span>
      </div>
      <fieldset style="border:0;margin:0;padding:0;display:flex;flex-direction:column;gap:8px"><legend style="padding:0 0 8px;font-size:14px;font-weight:600">Colour: <span style="font-weight:500;color:{t['ink2']}">Indigo</span></legend>
        <span style="display:flex;gap:10px"><button aria-pressed="true" aria-label="Indigo" style="width:40px;height:40px;border-radius:20px;border:2px solid {t['ink']};padding:3px;background:none"><span style="display:block;width:100%;height:100%;border-radius:50%;background:#2E3F6E"></span></button><button aria-pressed="false" aria-label="Natural" style="width:40px;height:40px;border-radius:20px;border:1px solid {t['line']};padding:4px;background:none"><span style="display:block;width:100%;height:100%;border-radius:50%;background:#E8DFCC"></span></button><button aria-pressed="false" aria-label="Charcoal" style="width:40px;height:40px;border-radius:20px;border:1px solid {t['line']};padding:4px;background:none"><span style="display:block;width:100%;height:100%;border-radius:50%;background:#3A3A3F"></span></button></span></fieldset>
      <fieldset style="border:0;margin:0;padding:0"><legend style="padding:0 0 8px;font-size:14px;font-weight:600">Size</legend><span style="display:flex;gap:8px">{size_html}</span></fieldset>
      <div style="display:flex;flex-direction:column;border-top:1px solid {t['line']}">
        <a href="#" style="display:flex;align-items:center;gap:10px;min-height:48px;border-bottom:1px solid {t['line']};font-size:14px"><span style="color:{t['ink2']}">{ic('truck',18)}</span><span style="flex:1">Delivery $1.50 · Pickup free</span>{ic('chevR',16,2,t['ink3'])}</a>
      </div>
    </div>
  </main>
  <div style="flex:none;padding:10px 16px 28px;background:{t['canvas']}">
    <div style="height:52px;border-radius:14px;background:{t['brand']};color:#fff;font-size:16px;font-weight:600;display:flex;align-items:center;justify-content:center;gap:8px">{ic('cart',19,2)}Add to cart · $12.00</div>
  </div>
</div>'''
    FILES['C-ProductDetail.dc.html'] = page('Concept C — Customer product details', 'en', 390, 844, body)
product_detail(LIGHT)

# ---------------- Seller website: products ----------------
DESK = [
 ('tee', 'Indigo cotton T-shirt', 'Clothes', '6', '$12.00', ('n', '48'), ('ok', 'In store'), '2 h ago', True),
 ('bag', 'Rattan round bag', 'Bags', '—', '$24.00', ('warn', '2 · low'), ('ok', 'In store'), 'Yesterday', False),
 ('scarf', 'Silk krama scarf', 'Scarves', '3', '$9.50', ('n', '25'), ('ok', 'In store'), 'Yesterday', False),
 ('jar', 'Palm sugar, 500 g', 'Food', '—', '$4.50', ('dang', 'Sold out'), ('ok', 'In store'), '3 d ago', False),
 ('cup', 'Celadon tea cup', 'Home', '—', '$7.00', ('n', '18'), ('ok', 'In store'), '4 d ago', False),
 ('basket', 'Seagrass market basket', 'Bags', '—', '$16.00', ('n', '9'), ('ok', 'In store'), '5 d ago', False),
 ('soap', 'Coconut soap, set of 3', 'Beauty', '—', '$6.00', ('n', '60'), ('neutral', 'Draft'), '6 d ago', False),
 ('candle', 'Lotus soy candle', 'Home', '—', '$11.00', ('n', '14'), ('neutral', 'Hidden'), '1 w ago', False),
 ('tee', 'Natural cotton T-shirt', 'Clothes', '4', '$12.00', ('n', '31'), ('ok', 'In store'), '1 w ago', False),
 ('scarf', 'Krama table runner', 'Home', '—', '$14.00', ('n', '7'), ('ok', 'In store'), '2 w ago', False),
 ('bag', 'Mini rattan clutch', 'Bags', '—', '$15.00', ('warn', '1 · low'), ('ok', 'In store'), '2 w ago', False),
]
def desktop(t):
    rows = []
    for k, n, c, o, p, (sk, sv), (tk, tv), upd, sel in DESK:
        stock = f'<span style="font-variant-numeric:tabular-nums">{sv}</span>' if sk == 'n' else tag(t, sk, sv)
        st = tag(t, tk, tv, 'eyeoff' if tv == 'Hidden' else ('file' if tv == 'Draft' else None))
        bg = f'background:{t["brandSoft"]};' if sel else ''
        rows.append(f'<tr><td style="{bg}"><div style="display:flex;align-items:center;gap:12px"><img src="{IMG[k]}" alt="" style="width:40px;height:40px;border-radius:10px;object-fit:cover;flex:none"><span style="display:flex;flex-direction:column"><span style="font-weight:600;color:{t["ink"]}">{n}</span><span style="font-size:12px;color:{t["ink2"]}">{c}</span></span></div></td><td style="{bg}color:{t["ink2"]}">{o}</td><td style="{bg}text-align:right;font-variant-numeric:tabular-nums;font-weight:600">{p}</td><td style="{bg}text-align:right">{stock}</td><td style="{bg}">{st}</td><td style="{bg}color:{t["ink2"]}">{upd}</td></tr>')
    nav = [('home', 'Home', False, ''), ('box', 'Products', True, ''), ('stock', 'Stock', False, ''), ('orders', 'Orders', False, '2'), ('store', 'Store settings', False, '')]
    nav_html = ''.join(f'<a href="#"{" aria-current=\"page\"" if on else ""} style="display:flex;align-items:center;gap:10px;height:36px;padding:0 10px;border-radius:10px;font-size:14px;font-weight:{600 if on else 500};color:{t["ink"] if on else t["ink2"]};{"background:" + t["surface"] + ";box-shadow:0 1px 2px rgb(17 17 19 / 6%),0 0 0 1px " + t["line"] if on else ""}"><span style="display:flex;color:{t["brandText"] if on else t["ink3"]}">{ic(i,18)}</span><span style="flex:1">{x}</span>{f"<span style=\"font-size:12px;font-weight:600;color:{t['brandText']}\">{b}</span>" if b else ""}</a>' for i, x, on, b in nav)
    sel_opts = ''.join(f'<div style="display:flex;align-items:center;gap:10px;padding:8px 0;border-bottom:1px solid {t["line"]};font-size:13px"><span style="flex:1">{v}</span>{q}</div>' for v, q in [
        ('Indigo / S', '<span style="font-variant-numeric:tabular-nums">12</span>'), ('Indigo / M', '<span style="font-variant-numeric:tabular-nums">15</span>'),
        ('Indigo / L', tag(t, 'warn', '3 · low')), ('Indigo / XL', tag(t, 'dang', 'Sold out')), ('Natural / M', '<span style="font-variant-numeric:tabular-nums">10</span>'), ('Natural / L', '<span style="font-variant-numeric:tabular-nums">8</span>')])
    css = f'''.t{{border-collapse:separate;border-spacing:0;overflow:clip;font-size:14px;color:{t['ink']}}}
.t th{{font-size:12px;font-weight:500;color:{t['ink3']};text-align:left;padding:10px 12px;border-bottom:1px solid {t['line']}}}
.t td{{padding:9px 12px;border-bottom:1px solid {t['line']};vertical-align:middle}}
.t tbody tr:last-child td{{border-bottom:0}}'''
    body = f'''<div style="width:1440px;height:900px;display:flex;background:{t['canvas']};color:{t['ink']};font-family:Inter,system-ui,sans-serif;overflow:hidden">
  <nav aria-label="Main" style="width:236px;flex:none;padding:18px 14px;display:flex;flex-direction:column;gap:2px;box-sizing:border-box">
    <div style="display:flex;align-items:center;gap:9px;padding:0 8px 18px"><svg width="26" height="26" viewBox="0 0 32 32" aria-hidden="true"><defs><linearGradient id="cm" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1E5AA8"/><stop offset="1" stop-color="#229ED9"/></linearGradient></defs><rect width="32" height="32" rx="9" fill="url(#cm)"/><path d="M7.5 12.5h17l-1.3 10.2a2 2 0 0 1-2 1.8h-10.4a2 2 0 0 1-2-1.8L7.5 12.5Z" fill="#fff"/><path d="M12.5 13.5V11a3.5 3.5 0 0 1 7 0v2.5" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/></svg><span style="font-weight:700;font-size:15px;letter-spacing:-0.01em">TeleCart</span></div>
    <button style="display:flex;align-items:center;gap:10px;padding:8px;margin-bottom:14px;border:0;border-radius:12px;background:transparent;text-align:left"><img src="{IMG['logo']}" alt="" style="width:30px;height:30px;border-radius:9px"><span style="flex:1;display:flex;flex-direction:column"><span style="font-size:14px;font-weight:600">Sokha Crafts</span><span style="font-size:12px;color:{t['succ']};font-weight:500">● Live</span></span><span style="color:{t['ink3']}">{ic('chevD',16,2)}</span></button>
    {nav_html}
    <div style="flex:1"></div>
    <a href="#" style="display:flex;align-items:center;gap:10px;height:36px;padding:0 10px;font-size:14px;color:{t['ink2']}">{ic('help',18,1.75,t['ink3'])}Help</a>
    <a href="#" style="display:flex;align-items:center;gap:10px;height:40px;padding:0 10px;font-size:14px;color:{t['ink2']}"><span style="width:26px;height:26px;border-radius:13px;background:{t['brandSoft']};color:{t['brandText']};font-size:11px;font-weight:700;display:flex;align-items:center;justify-content:center">SK</span>Sokha · English</a>
  </nav>
  <div style="flex:1;min-width:0;margin:8px 8px 8px 0;border-radius:16px;background:{t['surface']};box-shadow:0 0 0 1px {t['line']};display:flex;overflow:hidden">
    <main style="flex:1;min-width:0;padding:22px 28px;display:flex;flex-direction:column;gap:16px">
      <div style="display:flex;align-items:center;gap:10px"><h1 style="margin:0;font-size:22px;line-height:1.25;letter-spacing:-0.02em;font-weight:700">Products</h1><span style="font-size:14px;color:{t['ink3']}">27</span><div style="flex:1"></div>
        <button style="height:36px;padding:0 14px 0 10px;border:0;border-radius:10px;background:{t['brand']};color:#fff;font-size:14px;font-weight:600;display:flex;align-items:center;gap:6px">{ic('plus',17,2.2)}Add product</button></div>
      <div style="display:flex;align-items:center;gap:8px">
        <label style="display:flex;align-items:center;gap:8px;height:34px;width:260px;padding:0 10px;border-radius:10px;background:{t['canvas']};color:{t['ink3']}">{ic('search',16,2)}<input aria-label="Search products" placeholder="Search products" style="flex:1;border:0;background:transparent;font-size:14px;outline:none"></label>
        <div role="tablist" aria-label="Status" style="display:flex;gap:2px;padding:3px;border-radius:10px;background:{t['canvas']}">{''.join(f'<button role="tab" aria-selected="{str(i==0).lower()}" style="height:28px;padding:0 10px;border:0;border-radius:8px;font-size:13px;font-weight:{600 if i==0 else 500};background:{t["surface"] if i==0 else "transparent"};{"box-shadow:0 1px 2px rgb(17 17 19 / 8%);" if i==0 else ""}color:{t["ink"] if i==0 else t["ink2"]}">{x}</button>' for i, x in enumerate(['All', 'In store', 'Drafts', 'Hidden']))}</div>
        <button style="height:34px;padding:0 10px;border-radius:10px;border:1px dashed {t['line']};background:none;font-size:13px;color:{t['ink2']};display:flex;align-items:center;gap:6px">{ic('plus',14,2)}Category</button>
        <button style="height:34px;padding:0 10px;border-radius:10px;border:1px dashed {t['line']};background:none;font-size:13px;color:{t['ink2']};display:flex;align-items:center;gap:6px">{ic('plus',14,2)}Stock</button>
      </div>
      <table class="t" style="width:100%">
        <thead><tr><th scope="col" style="width:38%">Product</th><th scope="col" style="width:9%">Options</th><th scope="col" style="width:11%;text-align:right">Price</th><th scope="col" style="width:13%;text-align:right">Stock</th><th scope="col" style="width:15%">Status</th><th scope="col" style="width:14%">Updated</th></tr></thead>
        <tbody>{''.join(rows)}</tbody>
      </table>
      <div style="display:flex;align-items:center;justify-content:space-between;font-size:13px;color:{t['ink2']}"><span>Showing 1–11 of 27</span><span style="display:flex;gap:6px"><button disabled style="height:30px;padding:0 10px;border-radius:8px;border:1px solid {t['line']};background:none;color:{t['ink3']};font-size:13px">Previous</button><button style="height:30px;padding:0 10px;border-radius:8px;border:1px solid {t['line']};background:{t['surface']};font-size:13px;font-weight:600">Next</button></span></div>
    </main>
    <aside aria-label="Indigo cotton T-shirt" style="width:340px;flex:none;border-left:1px solid {t['line']};padding:22px 22px;display:flex;flex-direction:column;gap:14px;box-sizing:border-box">
      <div style="display:flex;align-items:center;gap:8px"><span style="flex:1;font-size:12px;color:{t['ink3']}">Product</span><button aria-label="More actions" style="width:30px;height:30px;border:0;border-radius:8px;background:{t['canvas']};color:{t['ink2']};display:flex;align-items:center;justify-content:center">{ic('more',16,2.4)}</button></div>
      <img src="{IMG['tee']}" alt="Indigo cotton T-shirt" style="width:100%;height:220px;object-fit:cover;border-radius:14px;display:block">
      <div style="display:flex;flex-direction:column;gap:6px"><h2 style="margin:0;font-size:18px;letter-spacing:-0.015em;font-weight:700">Indigo cotton T-shirt</h2><span style="display:flex;align-items:center;gap:10px"><span style="font-size:18px;font-weight:700">$12.00</span>{tag(t,'ok','In store')}</span></div>
      <div style="display:flex;flex-direction:column"><span style="font-size:12px;font-weight:600;color:{t['ink3']};padding-bottom:4px">Stock by option · 48 can sell</span>{sel_opts}</div>
      <div style="display:flex;gap:8px;margin-top:auto"><button style="flex:1;height:36px;border-radius:10px;border:1px solid {t['line']};background:{t['surface']};font-size:14px;font-weight:600">Edit product</button><button style="flex:1;height:36px;border-radius:10px;border:1px solid {t['line']};background:{t['surface']};font-size:14px;font-weight:600">Update stock</button></div>
    </aside>
  </div>
</div>'''
    FILES['C-ProductsDesktop.dc.html'] = page('Concept C — Seller website products', 'en', 1440, 900, body, css)
desktop(LIGHT)

# ---------------- Administrator: seller verification ----------------
def admin(t):
    q = [('VR-0142', 'Sokha Crafts', 'Phnom Penh', '25 min', ('warn', 'Waiting'), True),
         ('VR-0141', 'Dara Tea Corner', 'Siem Reap', '70 min', ('warn', 'Waiting'), False),
         ('VR-0139', 'Bopha Pepper Stall', 'Kampot', '3 h', ('brand', 'Changes asked'), False),
         ('VR-0137', 'Vanna Weaving', 'Siem Reap', '5 h', ('warn', 'Waiting'), False),
         ('VR-0136', 'Rith Leaf Goods', 'Battambang', '1 d', ('ok', 'Approved'), False),
         ('VR-0133', 'Chanthy Clay', 'Kampong Chhnang', '2 d', ('dang', 'Rejected'), False)]
    rows = ''.join(f'<tr><td style="{"background:" + t["brandSoft"] + ";" if s else ""}font-family:ui-monospace,Menlo,monospace;font-size:12px;color:{t["ink2"]}">{r}</td><td style="{"background:" + t["brandSoft"] + ";" if s else ""}"><span style="display:flex;flex-direction:column"><span style="font-weight:600">{n}</span><span style="font-size:12px;color:{t["ink2"]}">{loc}</span></span></td><td style="{"background:" + t["brandSoft"] + ";" if s else ""}text-align:right;font-variant-numeric:tabular-nums">{w}</td><td style="{"background:" + t["brandSoft"] + ";" if s else ""}">{tag(t, k, v)}</td></tr>' for r, n, loc, w, (k, v), s in q)
    checks = [('ok', 'check', 'Telegram account linked'), ('ok', 'check', 'Phone verified by contact sharing'), ('ok', 'check', 'Business details provided'),
              ('warn', 'clock', 'Payment account ownership — review pending'), ('neutral', 'file', 'Identity document — 1 file')]
    check_html = ''.join(f'<div style="display:flex;align-items:center;gap:10px;padding:8px 0;border-bottom:1px solid {t["line"]};font-size:13px"><span style="width:22px;height:22px;border-radius:11px;display:flex;align-items:center;justify-content:center;background:{t[{"ok":"succBg","warn":"warnBg","neutral":"canvas"}[k]]};color:{t[{"ok":"succ","warn":"warn","neutral":"ink2"}[k]]}">{ic(i,13,2.4)}</span><span style="flex:1">{x}</span>{"<a href=\"#\" style=\"font-size:12px;font-weight:600;color:" + t["brandText"] + ";display:flex;align-items:center;gap:4px\">" + ic("lock",12,2.2) + "View securely</a>" if k=="neutral" else ""}</div>' for k, i, x in checks)
    nav = [('list', 'Verification', True, '4'), ('store', 'Stores', False, ''), ('box', 'Product review', False, '7'), ('alert', 'Payment issues', False, '1'), ('flag', 'Legal approvals', False, ''), ('file', 'Audit log', False, '')]
    nav_html = ''.join(f'<a href="#"{" aria-current=\"page\"" if on else ""} style="display:flex;align-items:center;gap:10px;height:34px;padding:0 10px;border-radius:8px;font-size:13px;font-weight:{600 if on else 500};color:{t["ink"] if on else t["ink2"]};{"background:" + t["surface"] + ";box-shadow:0 0 0 1px " + t["line"] if on else ""}"><span style="display:flex;color:{t["ink"] if on else t["ink3"]}">{ic(i,16)}</span><span style="flex:1">{x}</span><span style="font-size:12px;color:{t["ink3"]};font-variant-numeric:tabular-nums">{b}</span></a>' for i, x, on, b in nav)
    css = f'''.t{{border-collapse:separate;border-spacing:0;overflow:clip;font-size:13px;color:{t['ink']}}}
.t th{{font-size:11px;font-weight:600;color:{t['ink3']};text-align:left;padding:8px 12px;border-bottom:1px solid {t['line']}}}
.t td{{padding:8px 12px;border-bottom:1px solid {t['line']};vertical-align:middle}}'''
    body = f'''<div style="width:1440px;height:900px;display:flex;flex-direction:column;background:{t['canvas']};color:{t['ink']};font-family:Inter,system-ui,sans-serif;overflow:hidden">
  <header style="height:48px;flex:none;display:flex;align-items:center;gap:12px;padding:0 16px;border-bottom:1px solid {t['line']}">
    <span style="display:flex;align-items:center;gap:8px;font-size:14px;font-weight:700"><span style="width:22px;height:22px;border-radius:6px;background:{t['ink']};color:{t['canvas']};display:flex;align-items:center;justify-content:center">{ic('shield',14,2.2)}</span>TeleCart Admin</span>
    <span style="height:20px;padding:0 8px;border-radius:10px;border:1px solid {t['line']};font-size:11px;font-weight:600;color:{t['ink2']};display:flex;align-items:center">Development</span>
    <div style="flex:1"></div>
    <span style="font-size:12px;color:{t['ink2']};display:flex;align-items:center;gap:6px">{ic('lock',13,2)}MFA verified · 14 min left</span>
    <span style="width:28px;height:28px;border-radius:14px;background:{t['surface']};box-shadow:0 0 0 1px {t['line']};font-size:11px;font-weight:700;display:flex;align-items:center;justify-content:center">AD</span>
  </header>
  <div style="flex:1;display:flex;min-height:0">
    <nav aria-label="Admin" style="width:220px;flex:none;padding:14px 12px;display:flex;flex-direction:column;gap:2px;box-sizing:border-box">{nav_html}</nav>
    <div style="flex:1;min-width:0;display:flex;margin:0 8px 8px 0;border-radius:14px;background:{t['surface']};box-shadow:0 0 0 1px {t['line']};overflow:hidden">
      <main style="width:560px;flex:none;padding:18px 20px;display:flex;flex-direction:column;gap:12px;border-right:1px solid {t['line']};box-sizing:border-box">
        <div style="display:flex;align-items:baseline;gap:8px"><h1 style="margin:0;font-size:18px;letter-spacing:-0.01em;font-weight:700">Seller verification</h1><span style="font-size:13px;color:{t['ink3']}">4 waiting · oldest 5 h · 6 of 23 shown</span></div>
        <div role="tablist" aria-label="Queue" style="display:flex;gap:2px;padding:3px;border-radius:8px;background:{t['canvas']};align-self:flex-start">{''.join(f'<button role="tab" aria-selected="{str(i==0).lower()}" style="height:26px;padding:0 10px;border:0;border-radius:6px;font-size:12px;font-weight:{600 if i==0 else 500};background:{t["surface"] if i==0 else "transparent"};color:{t["ink"] if i==0 else t["ink2"]}">{x}</button>' for i, x in enumerate(['All', 'Waiting', 'Changes asked', 'Decided']))}</div>
        <table class="t" style="width:100%"><thead><tr><th scope="col" style="width:18%">Ref</th><th scope="col" style="width:44%">Seller</th><th scope="col" style="width:16%;text-align:right">Waiting</th><th scope="col" style="width:22%">Status</th></tr></thead><tbody>{rows}</tbody></table>
        <p style="margin:auto 0 0;font-size:12px;color:{t['ink3']}">All names and references are synthetic sample data.</p>
      </main>
      <section aria-label="VR-0142 details" style="flex:1;min-width:0;padding:18px 24px;display:flex;flex-direction:column;gap:16px;overflow:hidden">
        <div style="display:flex;align-items:center;gap:12px"><img src="{IMG['logo']}" alt="" style="width:40px;height:40px;border-radius:10px"><div style="flex:1;display:flex;flex-direction:column"><h2 style="margin:0;font-size:18px;font-weight:700;letter-spacing:-0.01em">Sokha Crafts</h2><span style="font-size:12px;color:{t['ink2']}">VR-0142 · submitted today 13:05 · owner since 3 d</span></div>{tag(t,'warn','Waiting')}</div>
        <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:0;border-top:1px solid {t['line']};border-bottom:1px solid {t['line']}">
          {''.join(f'<div style="padding:10px 0;display:flex;flex-direction:column;gap:2px"><span style="font-size:11px;font-weight:600;color:{t["ink3"]}">{a}</span><span style="font-size:13px;font-weight:500">{b}</span></div>' for a, b in [('Owner', 'S••••a K••'), ('Phone', '+855 •• ••• 482'), ('Recovery email', 's•••@e•••.com'), ('Business type', 'Individual seller'), ('Province', 'Phnom Penh'), ('Stores', '1 · not published')])}
        </div>
        <div style="display:flex;flex-direction:column"><span style="font-size:11px;font-weight:600;color:{t['ink3']};padding-bottom:2px">Checks</span>{check_html}</div>
        <div style="display:flex;flex-direction:column;gap:6px"><span style="font-size:11px;font-weight:600;color:{t['ink3']}">History</span>
          {''.join(f'<div style="display:flex;gap:10px;font-size:12px;color:{t["ink2"]}"><span style="width:84px;flex:none;font-variant-numeric:tabular-nums">{a}</span><span>{b}</span></div>' for a, b in [('Today 13:05', 'Seller submitted verification'), ('Today 12:58', 'Phone verified (contact shared)'), ('17 Dec 09:12', 'Account created from Telegram')])}
        </div>
        <div style="margin-top:auto;display:flex;flex-direction:column;gap:10px;padding-top:12px;border-top:1px solid {t['line']}">
          <span style="font-size:12px;color:{t['ink2']};display:flex;align-items:center;gap:6px">{ic('shield',13,2)}Decisions need a fresh MFA check and a reason. They are recorded in the audit log.</span>
          <div style="display:flex;gap:8px"><button style="height:34px;padding:0 14px;border:0;border-radius:8px;background:{t['ink']};color:{t['canvas']};font-size:13px;font-weight:600">Approve</button><button style="height:34px;padding:0 14px;border-radius:8px;border:1px solid {t['line']};background:{t['surface']};font-size:13px;font-weight:600">Ask for changes</button><div style="flex:1"></div><button style="height:34px;padding:0 14px;border-radius:8px;border:1px solid {t['line']};background:{t['surface']};color:{t['dang']};font-size:13px;font-weight:600">Reject…</button></div>
        </div>
      </section>
    </div>
  </div>
</div>'''
    FILES['C-AdminVerification.dc.html'] = page('Concept C — Administrator seller verification', 'en', 1440, 900, body, css)
admin(LIGHT)

exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'found_part.py'), encoding='utf-8').read())
os.makedirs(OUT, exist_ok=True)
for n, s in FILES.items():
    open(os.path.join(OUT, n), 'w', encoding='utf-8').write(s)
    print(n, len(s))
