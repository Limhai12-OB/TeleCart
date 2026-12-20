# Loaded by genc.py via exec(): Concept C foundations board and interactions demo.

def foundations():
    t, d = LIGHT, DARK
    note = lambda txt: f'<p style="margin:0;font-size:13px;line-height:1.55;color:{t["ink2"]};max-width:980px">{txt}</p>'

    def sec(title, sub, inner):
        return (f'<section style="display:flex;flex-direction:column;gap:16px;padding:28px 0;border-top:1px solid {t["line"]}">'
                f'<div style="display:flex;align-items:baseline;gap:12px"><h2 style="margin:0;font-size:20px;letter-spacing:-0.015em;font-weight:700">{title}</h2>'
                f'<span style="font-size:13px;color:{t["ink2"]}">{sub}</span></div>{inner}</section>')

    toks = [('canvas', 'App background'), ('surface', 'Surface'), ('raised', 'Elevated surface'), ('line', 'Borders, dividers'),
            ('ink', 'Primary text'), ('ink2', 'Secondary text'), ('ink3', 'Muted text'), ('brand', 'Primary action'),
            ('brandText', 'Links, selected text'), ('brandSoft', 'Selection background'), ('succ', 'Success'), ('warn', 'Warning'), ('dang', 'Error')]

    def swatches(th, label):
        cells = ''.join(
            f'<div style="display:flex;align-items:center;gap:10px"><span style="width:40px;height:40px;border-radius:10px;background:{th[k]};box-shadow:inset 0 0 0 1px rgb(127 127 127 / 25%);flex:none"></span>'
            f'<span style="display:flex;flex-direction:column"><span style="font-size:13px;font-weight:600;color:{th["ink"]}">{k}</span>'
            f'<span style="font-size:12px;color:{th["ink2"]};font-family:ui-monospace,Menlo,monospace">{th[k]}</span>'
            f'<span style="font-size:11px;color:{th["ink3"]}">{u}</span></span></div>' for k, u in toks)
        return (f'<div style="flex:1;padding:20px;border-radius:16px;background:{th["canvas"]};box-shadow:0 0 0 1px {th["line"]};display:flex;flex-direction:column;gap:14px">'
                f'<span style="font-size:13px;font-weight:700;color:{th["ink"]}">{label}</span>'
                f'<div style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px">{cells}</div></div>')

    colour = (f'<div style="display:flex;gap:16px">{swatches(t, "Light")}{swatches(d, "Dark — its own palette, not an inversion")}</div>'
              + note('Measured (WCAG formula): ink on canvas 17.4:1 · ink-2 on canvas 6.2:1 · ink-3 on surface 5.05:1 · white on brand 6.81:1. '
                     'Dark: white on brand 5.02:1 · brand-text on surface 8.9:1 · ink-2 on surface 7.5:1. Brand blue appears only on primary actions, '
                     'selection and key highlights; the sky accent #229ED9 is used only for focus rings.'))

    ty = [('Display', '30 / 36 · 700 · −2.5%', '2 new orders', 'ការបញ្ជាទិញថ្មី ២', '30px', '700', '-0.025em'),
          ('Title', '24 / 30 · 700 · −2%', 'Indigo cotton T-shirt', 'អាវយឺតកប្បាស', '24px', '700', '-0.02em'),
          ('Heading', '18 / 24 · 700', 'New this week', 'ថ្មីសប្តាហ៍នេះ', '18px', '700', '-0.01em'),
          ('Body', '16 / 24 · 400', 'Turn on if customers must choose a size.', 'បើកប្រសិនបើអតិថិជនត្រូវជ្រើសទំហំ។', '16px', '400', '0'),
          ('Label', '13 / 18 · 600', 'Product name', 'ឈ្មោះផលិតផល', '13px', '600', '0'),
          ('Caption', '12 / 16 · 500', 'The oldest has waited 25 minutes', 'ចាស់ជាងគេបានរង់ចាំ ២៥ នាទី', '12px', '500', '0'),
          ('Price', '22 / 28 · 700 · tabular', '$12.00', '$12.00', '22px', '700', '-0.01em')]
    rows = ''.join(
        f'<div style="display:grid;grid-template-columns:150px 200px minmax(0,1fr) minmax(0,1fr);gap:16px;align-items:center;padding:10px 0;border-bottom:1px solid {t["line"]}">'
        f'<span style="font-size:13px;font-weight:700">{a}</span><span style="font-size:12px;color:{t["ink2"]};font-family:ui-monospace,Menlo,monospace">{b}</span>'
        f'<span style="font-family:Inter,sans-serif;font-size:{fs};font-weight:{fw};letter-spacing:{ls};line-height:1.25;font-variant-numeric:tabular-nums">{c}</span>'
        f'<span lang="km" style="font-family:\'Noto Sans Khmer\',sans-serif;font-size:{fs};font-weight:{fw};line-height:1.6">{k}</span></div>'
        for a, b, c, k, fs, fw, ls in ty)
    typo = (f'<div style="display:flex;flex-direction:column">{rows}</div>'
            + note('Inter (Latin) and Noto Sans Khmer, both already bundled. Khmer uses line height of at least 1.6 and no negative letter spacing; '
                   'Khmer headings are set 2–4 px smaller than English where space is tight. Prices and quantities use tabular figures.'))

    sp = ''.join(f'<div style="display:flex;flex-direction:column;align-items:center;gap:6px"><span style="width:{v}px;height:{v}px;background:{t["brandSoft"]};box-shadow:inset 0 0 0 1px {t["brand"]}"></span><span style="font-size:12px;color:{t["ink2"]}">{v}</span></div>' for v in [4, 8, 12, 16, 20, 24, 32, 40])
    rd = ''.join(f'<div style="display:flex;flex-direction:column;align-items:center;gap:6px"><span style="width:56px;height:56px;border-radius:{v}px;background:{t["surface"]};box-shadow:0 0 0 1px {t["line"]}"></span><span style="font-size:12px;color:{t["ink2"]}">{n}</span></div>' for v, n in [(8, '8 small'), (10, '10 control'), (14, '14 field'), (16, '16 image'), (18, '18 tile'), (22, '22 hero'), (28, 'pill')])
    elev = (f'<div style="display:flex;gap:16px"><div style="width:120px;height:56px;border-radius:14px;background:{t["surface"]};box-shadow:0 0 0 1px {t["line"]};display:flex;align-items:center;justify-content:center;font-size:12px;color:{t["ink2"]}">Flat + hairline</div>'
            f'<div style="width:120px;height:56px;border-radius:14px;background:{t["raised"]};box-shadow:{t["shadow"]};display:flex;align-items:center;justify-content:center;font-size:12px;color:{t["ink2"]}">Floating only</div></div>')
    space = (f'<div style="display:flex;gap:48px;align-items:flex-end;flex-wrap:wrap"><div style="display:flex;gap:16px;align-items:flex-end">{sp}</div><div style="display:flex;gap:14px">{rd}</div>{elev}</div>'
             + note('Mobile page margin 20 · section gap 22–28 · field gap 14–18 · touch targets at least 44 × 44 · forms up to 640 wide · desktop workspace inset 8 px from the window with a 16 px radius.'))

    def btn(kind, state, label):
        bg, fg, bd = {'Primary': (t['brand'], '#fff', '0'), 'Secondary': (t['surface'], t['ink'], '1px solid ' + t['line']),
                      'Quiet': ('transparent', t['brandText'], '0'), 'Destructive': (t['surface'], t['dang'], '1px solid ' + t['line'])}[kind]
        extra = ''
        if state == 'Pressed':
            extra = 'transform:scale(.97);filter:brightness(.92);'
        if state == 'Disabled':
            bg, fg = (t['line'] if kind == 'Primary' else bg), t['ink3']
        inner = label
        if state == 'Loading':
            inner = '<span aria-label="Saving" style="width:16px;height:16px;border-radius:8px;border:2px solid currentColor;border-right-color:transparent;display:inline-block"></span>'
        dis = ' disabled' if state == 'Disabled' else ''
        return (f'<button{dis} style="height:46px;min-width:120px;padding:0 18px;border-radius:23px;border:{bd};background:{bg};color:{fg};'
                f'font-size:15px;font-weight:600;display:flex;align-items:center;justify-content:center;{extra}">{inner}</button>')

    states = ['Default', 'Pressed', 'Disabled', 'Loading']
    labels = {'Primary': 'Add to store', 'Secondary': 'Save as draft', 'Quiet': 'See all', 'Destructive': 'Archive'}
    head = ''.join(f'<span>{x}</span>' for x in states)
    brow = ''.join(
        f'<div style="display:grid;grid-template-columns:120px repeat(4,150px);gap:12px;align-items:center"><span style="font-size:13px;font-weight:700">{k}</span>'
        + ''.join(btn(k, st, labels[k]) for st in states) + '</div>' for k in labels)
    buttons = (f'<div style="display:grid;grid-template-columns:120px repeat(4,150px);gap:12px;font-size:12px;color:{t["ink3"]}"><span></span>{head}</div>{brow}'
               + note('Sizes: 50 Telegram bottom button (radius 14) · 46 mobile pill · 36 desktop (radius 10) · 30 compact. Press: scale .97 in 120 ms; '
                      'no scale with reduced motion. One primary action per screen.'))

    def fld(label, val, st):
        ring = {'focus': '2px ' + t['brand'], 'err': '2px ' + t['dang']}.get(st, '1px ' + t['line'])
        lab_col = t['ink3'] if st == 'dis' else t['ink']
        bg = t['canvas'] if st == 'dis' else t['surface']
        err = (f'<span style="font-size:12px;color:{t["dang"]};display:flex;align-items:center;gap:4px">{ic("alert", 13, 2.2)}Enter a price above $0</span>' if st == 'err' else '')
        return (f'<label style="display:flex;flex-direction:column;gap:6px;width:250px"><span style="font-size:13px;font-weight:600;color:{lab_col}">{label}</span>'
                f'<span style="display:flex;align-items:center;height:48px;padding:0 14px;border-radius:14px;background:{bg};box-shadow:0 0 0 {ring};font-size:16px;color:{lab_col}">{val}</span>{err}</label>')

    sel = (f'<label style="display:flex;flex-direction:column;gap:6px;width:250px"><span style="font-size:13px;font-weight:600">Category</span>'
           f'<span style="display:flex;align-items:center;height:48px;padding:0 14px;border-radius:14px;background:{t["surface"]};box-shadow:0 0 0 1px {t["line"]};font-size:16px">'
           f'<span style="flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">Clothes and accessories</span>'
           f'<span style="margin-left:10px;color:{t["ink3"]};display:flex">{ic("chevD", 18, 2)}</span></span></label>')
    sw = lambda on: (f'<span role="switch" aria-checked="{str(on).lower()}" style="width:50px;height:30px;border-radius:15px;background:{t["brand"] if on else t["line"]};padding:3px;box-sizing:border-box;display:flex;justify-content:{"flex-end" if on else "flex-start"}">'
                     f'<span style="width:24px;height:24px;border-radius:12px;background:#fff;box-shadow:0 1px 3px rgb(0 0 0 / 25%)"></span></span>')
    cb = lambda on: (f'<span role="checkbox" aria-checked="{str(on).lower()}" style="width:22px;height:22px;border-radius:7px;background:{t["brand"] if on else t["surface"]};'
                     f'box-shadow:0 0 0 {"0" if on else "1.5px " + t["ink3"]};color:#fff;display:flex;align-items:center;justify-content:center">{ic("check", 15, 3) if on else ""}</span>')
    rb = lambda on: f'<span role="radio" aria-checked="{str(on).lower()}" style="width:22px;height:22px;border-radius:11px;box-shadow:inset 0 0 0 {"7px " + t["brand"] if on else "1.5px " + t["ink3"]};background:#fff"></span>'
    seg = (f'<span style="display:flex;padding:3px;border-radius:12px;background:{t["line"]};width:250px">'
           f'<span style="flex:1;height:36px;border-radius:9px;background:{t["surface"]};box-shadow:0 1px 2px rgb(17 17 19 / 10%);display:flex;align-items:center;justify-content:center;font-size:14px;font-weight:600">Delivery</span>'
           f'<span style="flex:1;height:36px;display:flex;align-items:center;justify-content:center;font-size:14px;color:{t["ink2"]}">Pickup</span></span>')
    step = (f'<span style="display:flex;align-items:center;gap:14px;height:48px;padding:0 6px;border-radius:24px;box-shadow:0 0 0 1px {t["line"]};background:{t["surface"]}">'
            f'<button aria-label="Decrease" style="width:36px;height:36px;border-radius:18px;border:0;background:{t["canvas"]};font-size:18px">−</button>'
            f'<span style="font-size:17px;font-weight:600;font-variant-numeric:tabular-nums;min-width:24px;text-align:center">12</span>'
            f'<button aria-label="Increase" style="width:36px;height:36px;border-radius:18px;border:0;background:{t["canvas"]};font-size:18px">+</button></span>')
    search = (f'<label style="display:flex;align-items:center;gap:8px;width:250px;height:44px;padding:0 14px;border-radius:22px;background:{t["surface"]};'
              f'box-shadow:0 0 0 1px {t["line"]};color:{t["ink3"]};font-size:16px">{ic("search", 18, 2)}Search products</label>')
    forms = (f'<div style="display:flex;gap:24px;flex-wrap:wrap">{fld("Product name", "Indigo cotton T-shirt", "def")}{fld("Price", "$ 12.00", "focus")}'
             f'{fld("Price", "$ 0.00", "err")}{fld("Product code", "Optional", "dis")}{sel}</div>'
             f'<div style="display:flex;gap:32px;align-items:center;flex-wrap:wrap">{search}{seg}{step}'
             f'<span style="display:flex;gap:10px">{sw(True)}{sw(False)}</span><span style="display:flex;gap:10px">{cb(True)}{cb(False)}</span>'
             f'<span style="display:flex;gap:10px">{rb(True)}{rb(False)}</span></div>'
             + note('Labels sit above or inside the field, never placeholder-only. Errors combine colour, icon and text. Icons and select arrows have reserved padding, '
                    'so they never overlap text. Single choices with up to five values use a segmented control or chips (DS2-05).'))

    side_items = ''
    for i, x, s in [('home', 'Home', 'Default'), ('box', 'Products', 'Active'), ('stock', 'Stock', 'Hover')]:
        look = {'Active': f'background:{t["surface"]};box-shadow:0 0 0 1px {t["line"]};', 'Hover': 'background:rgb(17 17 19 / 4%);'}.get(s, '')
        side_items += (f'<span style="display:flex;align-items:center;gap:10px;height:36px;padding:0 10px;border-radius:10px;font-size:14px;font-weight:{600 if s == "Active" else 500};'
                       f'color:{t["ink"] if s != "Default" else t["ink2"]};{look}"><span style="display:flex;color:{t["brandText"] if s == "Active" else t["ink3"]}">{ic(i, 18)}</span>{x}'
                       f'<span style="margin-left:auto;font-size:11px;color:{t["ink3"]}">{s}</span></span>')
    nav = (f'<div style="display:flex;gap:32px;align-items:flex-start;flex-wrap:wrap"><div style="position:relative;width:390px;height:106px;border-radius:16px;background:{t["canvas"]};box-shadow:0 0 0 1px {t["line"]}">'
           f'{tabbar(t, [("home", "Home", ""), ("box", "Products", ""), ("stock", "Stock", ""), ("orders", "Orders", "2")], 0)}</div>'
           f'<div style="width:240px;display:flex;flex-direction:column;gap:2px;padding:10px;border-radius:16px;background:{t["canvas"]};box-shadow:0 0 0 1px {t["line"]}">{side_items}</div>'
           f'<p style="margin:0;max-width:440px;font-size:13px;line-height:1.55;color:{t["ink2"]}">Mobile: a floating tab bar with at most four items; the active item gets a tinted pill, a bolder icon and a coloured label. '
           f'Badges only for counts that need action. On tab roots the Telegram bottom button is hidden (proposal DD-07), so the bar and the bottom button never stack. '
           f'Desktop: a light sidebar on the canvas colour; the active item is lifted onto the surface.</p></div>')

    def pcard(key, name, price, badge, col, sold=False):
        flt = ';filter:grayscale(.5);opacity:.75' if sold else ''
        return (f'<a href="#" style="width:172px;display:flex;flex-direction:column;gap:8px"><span style="position:relative;display:block;aspect-ratio:4/5;border-radius:16px;overflow:hidden">'
                f'<img src="{IMG[key]}" alt="{name}" style="width:100%;height:100%;object-fit:cover;display:block{flt}">'
                f'<span style="position:absolute;left:8px;top:8px;height:22px;padding:0 8px;border-radius:11px;background:#fff;color:{col};font-size:11px;font-weight:700;display:flex;align-items:center">{badge}</span></span>'
                f'<span style="font-size:14px;color:{t["ink2"]}">{name}</span><span style="font-size:16px;font-weight:700">{price}</span></a>')
    listrow = (f'<div style="width:360px;display:flex;flex-direction:column;border-top:1px solid {t["line"]}">'
               f'<a href="#" style="display:flex;align-items:center;gap:14px;padding:10px 0;border-bottom:1px solid {t["line"]}"><img src="{IMG["scarf"]}" alt="" style="width:60px;height:60px;border-radius:14px;object-fit:cover">'
               f'<span style="flex:1;display:flex;flex-direction:column;gap:3px"><span style="font-size:15px;font-weight:600">Silk krama scarf</span><span style="font-size:13px;color:{t["ink2"]}"><b style="color:{t["ink"]}">$9.50</b> · 3 colours</span>'
               f'<span style="font-size:13px;color:{t["ink2"]}">25 in stock</span></span>{ic("chevR", 18, 2, t["ink3"])}</a>'
               f'<div aria-hidden="true" style="display:flex;align-items:center;gap:14px;padding:10px 0;border-bottom:1px solid {t["line"]}"><span style="width:60px;height:60px;border-radius:14px;background:{t["line"]}"></span>'
               f'<span style="flex:1;display:flex;flex-direction:column;gap:8px"><span style="width:70%;height:12px;border-radius:6px;background:{t["line"]}"></span><span style="width:40%;height:10px;border-radius:5px;background:{t["line"]}"></span></span></div>'
               f'<span style="font-size:12px;color:{t["ink3"]};padding-top:6px">List row and its loading skeleton</span></div>')
    prices = (f'<div style="display:flex;flex-direction:column;gap:6px"><span style="font-size:12px;color:{t["ink3"]}">Price display</span><span style="font-size:30px;font-weight:700;letter-spacing:-0.02em">$24.00</span>'
              f'<span style="font-size:16px;font-weight:700">$12.00 <span style="font-size:13px;font-weight:500;color:{t["ink2"]}">· 6 options</span></span><span style="font-size:13px;color:{t["ink2"]}">From $9.50</span></div>')
    card = f'<div style="display:flex;gap:24px;align-items:flex-start;flex-wrap:wrap">{pcard("bag", "Rattan round bag", "$24.00", "Only 2 left", t["warn"])}{pcard("jar", "Palm sugar, 500 g", "$4.50", "Sold out", t["dang"], True)}{listrow}{prices}</div>'

    tags = ''.join(tag(t, k, x, i) for k, x, i in [('ok', 'In store', None), ('neutral', 'Draft', 'file'), ('neutral', 'Hidden', 'eyeoff'), ('warn', 'Only 2 left', None),
                                                   ('dang', 'Sold out', None), ('warn', 'Check payment', None), ('brand', 'New', None), ('neutral', 'Waiting for TeleCart', 'clock'),
                                                   ('ok', 'Approved', 'check'), ('dang', 'Rejected', None)])
    status = f'<div style="display:flex;gap:10px;flex-wrap:wrap">{tags}</div>' + note('Every status has words plus a dot or icon, so meaning never depends on colour alone. Wording follows the terminology guide (PRV-014).')

    reasons = ''.join(
        f'<span style="height:32px;padding:0 12px;border-radius:16px;font-size:13px;font-weight:600;display:flex;align-items:center;'
        f'{("background:" + t["sel"] + ";color:" + t["selText"]) if i == 0 else ("box-shadow:0 0 0 1px " + t["line"])}">{x}</span>'
        for i, x in enumerate(['New stock arrived', 'Sold outside TeleCart', 'Damaged or lost', 'Correction']))
    toast = (f'<span role="status" style="display:flex;align-items:center;gap:10px;padding:12px 14px;border-radius:14px;background:#111113;color:#fff;font-size:14px;font-weight:500;box-shadow:0 10px 30px rgb(17 17 19 / 18%)">'
             f'<span style="width:22px;height:22px;border-radius:11px;background:#127A3D;display:flex;align-items:center;justify-content:center">{ic("check", 14, 3)}</span>Added to cart'
             f'<span style="margin-left:auto;color:#8CB6FF;font-weight:600">View cart</span></span>')
    alert = (f'<div role="alert" style="display:flex;gap:10px;padding:12px 14px;border-radius:14px;background:{t["warnBg"]};color:{t["ink"]};font-size:13px;line-height:1.5">'
             f'<span style="color:{t["warn"]};display:flex;padding-top:1px">{ic("alert", 16, 2)}</span><span><b>Check this payment in your bank app</b><br>A screenshot is not proof of payment.</span></div>')
    empty = (f'<div style="padding:22px;border-radius:16px;box-shadow:0 0 0 1px {t["line"]};display:flex;flex-direction:column;align-items:center;gap:10px;text-align:center">'
             f'<span style="width:56px;height:56px;border-radius:18px;background:{t["brandSoft"]};color:{t["brandText"]};display:flex;align-items:center;justify-content:center">{ic("box", 26, 1.6)}</span>'
             f'<span style="font-size:16px;font-weight:700">No products yet</span><span style="font-size:13px;color:{t["ink2"]};line-height:1.5">Add your first product. A photo, a name and a price are enough.</span>'
             f'<button style="height:40px;padding:0 16px;border:0;border-radius:20px;background:{t["brand"]};color:#fff;font-size:14px;font-weight:600">Add product</button></div>')
    sheet = (f'<div style="width:360px;height:430px;position:relative;border-radius:22px;overflow:hidden;background:rgb(17 17 19 / 40%)">'
             f'<div role="dialog" aria-label="Set stock" style="position:absolute;left:0;right:0;bottom:0;padding:10px 20px 24px;border-radius:22px 22px 0 0;background:{t["surface"]};display:flex;flex-direction:column;gap:14px">'
             f'<span style="align-self:center;width:36px;height:5px;border-radius:3px;background:{t["line"]}"></span><span style="font-size:18px;font-weight:700">Set stock · Indigo / M</span>'
             f'<span style="display:flex;align-items:center;justify-content:space-between"><span style="font-size:14px;color:{t["ink2"]}">15 → <b style="color:{t["ink"]}">25</b></span>{step}</span>'
             f'<span style="display:flex;flex-wrap:wrap;gap:6px">{reasons}</span><span style="font-size:12px;color:{t["ink2"]}">A reason is always recorded in stock history.</span>'
             f'<button style="height:50px;border:0;border-radius:14px;background:{t["brand"]};color:#fff;font-size:16px;font-weight:600">Save stock</button></div></div>')
    dialog = (f'<div role="dialog" aria-label="Archive product" style="width:320px;padding:22px;border-radius:18px;background:{t["surface"]};box-shadow:{t["shadow"]};display:flex;flex-direction:column;gap:12px">'
              f'<span style="width:40px;height:40px;border-radius:20px;background:{t["dangBg"]};color:{t["dang"]};display:flex;align-items:center;justify-content:center">{ic("alert", 20, 2)}</span>'
              f'<span style="font-size:17px;font-weight:700">Archive “Lotus soy candle” permanently?</span>'
              f'<span style="font-size:13px;line-height:1.5;color:{t["ink2"]}">It leaves your store for good and cannot be shown again. Past orders keep their records.</span>'
              f'<span style="display:flex;gap:8px;justify-content:flex-end"><button style="height:38px;padding:0 14px;border-radius:10px;border:1px solid {t["line"]};background:{t["surface"]};font-size:14px;font-weight:600">Keep product</button>'
              f'<button style="height:38px;padding:0 14px;border:0;border-radius:10px;background:{t["dang"]};color:#fff;font-size:14px;font-weight:600">Archive permanently</button></span></div>')
    feedback = (f'<div style="display:flex;gap:24px;align-items:flex-start;flex-wrap:wrap"><div style="display:flex;flex-direction:column;gap:12px;width:340px">{toast}{alert}{empty}</div>{sheet}{dialog}</div>'
                + note('Mobile uses bottom sheets; desktop uses dialogs. Confirmation only for permanent or risky actions (RD-L05); low-risk actions get a toast and no confirmation.'))

    mo = [('Button press', 'Scale .97 and darken', '120 ms', 'Standard (0.2, 0, 0, 1)', 'Colour change only'),
          ('Selection (chip, option, swatch)', 'Fill and border cross-fade', '150 ms', 'Standard', 'Instant'),
          ('Add to cart', 'Label becomes “Added”, cart badge +1 with one small bump, toast', '200 ms; toast 2 s', 'Standard', 'No bump; toast stays'),
          ('Update stock', 'Number changes; row shows “Saved” for 2 s', '240 ms', 'Decelerate', 'Instant swap'),
          ('Save product', 'Bottom button shows progress, then a check, then returns to the list', 'Until the server replies, then 600 ms', 'Standard', 'Static check icon'),
          ('Switch tab', 'Active pill moves to the new item; content does not animate', '180 ms', 'Standard', 'Pill jumps'),
          ('Bottom sheet', 'Slides up from the bottom; backdrop fades', '240 ms in, 180 ms out', 'Decelerate / accelerate', 'Fade only'),
          ('Loading', 'Skeleton rows for lists; no shimmer', '—', '—', 'Same')]
    mrows = ''.join('<tr>' + ''.join(f'<td>{c}</td>' for c in r) + '</tr>' for r in mo)
    motion = (f'<table class="t" style="width:100%"><thead><tr><th scope="col" style="width:18%">Interaction</th><th scope="col" style="width:34%">Behaviour</th>'
              f'<th scope="col" style="width:14%">Duration</th><th scope="col" style="width:14%">Easing</th><th scope="col" style="width:20%">Reduced motion</th></tr></thead><tbody>{mrows}</tbody></table>'
              + note('Try them on the “Interactions” artboard. Telegram haptic feedback can accompany add to cart and save; it is documented by Telegram but not yet checked on devices.'))

    css = (f'.t{{border-collapse:separate;border-spacing:0;overflow:clip;font-size:13px}}'
           f'.t th{{font-size:12px;font-weight:600;color:{t["ink3"]};text-align:left;padding:8px 10px;border-bottom:1px solid {t["line"]}}}'
           f'.t td{{padding:9px 10px;border-bottom:1px solid {t["line"]};vertical-align:top}}')
    mark = ('<svg width="56" height="56" viewBox="0 0 32 32" aria-hidden="true"><defs><linearGradient id="fm" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1E5AA8"/>'
            '<stop offset="1" stop-color="#229ED9"/></linearGradient></defs><rect width="32" height="32" rx="9" fill="url(#fm)"/>'
            '<path d="M7.5 12.5h17l-1.3 10.2a2 2 0 0 1-2 1.8h-10.4a2 2 0 0 1-2-1.8L7.5 12.5Z" fill="#fff"/>'
            '<path d="M12.5 13.5V11a3.5 3.5 0 0 1 7 0v2.5" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/></svg>')
    body = (f'<div data-h="4120" style="width:1440px;box-sizing:border-box;padding:56px 72px 64px;background:#FFFFFF;color:{t["ink"]};font-family:Inter,\'Noto Sans Khmer\',system-ui,sans-serif">'
            f'<header style="display:flex;align-items:flex-end;justify-content:space-between;padding-bottom:28px"><div style="display:flex;flex-direction:column;gap:8px">'
            f'<span style="font-size:13px;font-weight:600;color:{t["brandText"]}">Concept C · preliminary foundations</span>'
            f'<h1 style="margin:0;font-size:44px;line-height:1.05;letter-spacing:-0.03em;font-weight:700">Modern premium commerce</h1>'
            f'<span style="font-size:16px;color:{t["ink2"]};max-width:720px;line-height:1.5">Neutral surfaces, product photography first, and TeleCart blue only where it means “act here”. '
            f'A draft for Checkpoint A, not an approved design system.</span></div>{mark}</header>'
            + sec('Colour', 'Semantic tokens, light and dark', colour)
            + sec('Typography', 'English and Khmer side by side', typo)
            + sec('Spacing, radius, elevation', 'A restrained scale', space)
            + sec('Buttons', 'Kinds × states', buttons)
            + sec('Form controls', 'Default · focus · error · disabled', forms)
            + sec('Navigation', 'Mobile tab bar and desktop sidebar', nav)
            + sec('Commerce', 'Product card, list row, price', card)
            + sec('Status indicators', 'Words and a symbol, never colour alone', status)
            + sec('Feedback', 'Toast, alert, empty state, bottom sheet, dialog', feedback)
            + sec('Motion', 'Purposeful micro-interactions', motion)
            + '</div>')
    FILES['C-Foundations.dc.html'] = page('Concept C — Preliminary foundations', 'en', 1440, 4120, body, css)


def interactions():
    t = LIGHT
    logic = r'''class Component extends DCLogic {
  constructor(props) { super(props); this.state = { added: false, cart: 1, bump: false, size: 'M', stock: 15, saved: false, tab: 0 }; }
  renderVals() {
    const s = this.state;
    const sizes = ['S', 'M', 'L', 'XL'].map((x) => ({
      label: x, disabled: x === 'XL', selected: s.size === x,
      border: s.size === x ? '2px solid #111113' : '1px solid #E7E7E4',
      color: x === 'XL' ? '#6E6E77' : '#111113', deco: x === 'XL' ? 'line-through' : 'none',
      pick: () => { if (x !== 'XL') this.setState({ size: x }); }
    }));
    const tabs = ['Home', 'Products', 'Stock', 'Orders'].map((x, i) => ({
      label: x, current: s.tab === i ? 'page' : undefined,
      bg: s.tab === i ? '#EAF1FB' : 'transparent', color: s.tab === i ? '#1E5AA8' : '#5B5B63', weight: s.tab === i ? 600 : 500,
      pick: () => this.setState({ tab: i })
    }));
    return {
      sizes, tabs,
      addLabel: s.added ? 'Added to cart' : 'Add to cart · $12.00',
      addBg: s.added ? '#127A3D' : '#1E5AA8',
      cart: s.cart, badgeScale: s.bump ? 'scale(1.25)' : 'scale(1)',
      toast: s.added,
      add: () => {
        if (this.state.added) return;
        const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        this.setState({ added: true, cart: this.state.cart + 1, bump: !reduce });
        setTimeout(() => this.setState({ bump: false }), 200);
        setTimeout(() => this.setState({ added: false }), 2200);
      },
      stock: s.stock, saved: s.saved,
      dec: () => this.setState({ stock: Math.max(0, this.state.stock - 1), saved: false }),
      inc: () => this.setState({ stock: this.state.stock + 1, saved: false }),
      save: () => { this.setState({ saved: true }); setTimeout(() => this.setState({ saved: false }), 2000); }
    };
  }
}'''
    css = ('.sz{transition:border-color 150ms,background-color 150ms}'
           '.bd{transition:transform 200ms cubic-bezier(.2,0,0,1)}'
           '.tb{transition:background-color 180ms,color 180ms}'
           '@media (prefers-reduced-motion: reduce){.sz,.bd,.tb{transition:none}}')
    body = f'''<div style="width:390px;height:844px;position:relative;display:flex;flex-direction:column;gap:22px;padding:28px 20px;box-sizing:border-box;background:{t['canvas']};color:{t['ink']};font-family:Inter,system-ui,sans-serif;overflow:hidden">
  <div style="display:flex;flex-direction:column;gap:4px"><span style="font-size:12px;font-weight:600;color:{t['brandText']}">Concept C · try it</span><h1 style="margin:0;font-size:26px;letter-spacing:-0.025em;font-weight:700">Micro-interactions</h1><span style="font-size:13px;color:{t['ink2']}">Tap the controls. Motion is reduced when your device asks for it.</span></div>

  <section style="display:flex;flex-direction:column;gap:10px">
    <span style="font-size:13px;font-weight:600">1 · Choose an option</span>
    <div role="group" aria-label="Size" style="display:flex;gap:8px">
      <sc-for list="{{{{sizes}}}}" as="z" hint-placeholder-count="4"><button class="sz" aria-pressed="{{{{z.selected}}}}" disabled="{{{{z.disabled}}}}" onClick="{{{{z.pick}}}}" style="min-width:56px;height:44px;padding:0 12px;border-radius:12px;background:#fff;font-size:15px;font-weight:600;border:{{{{z.border}}}};color:{{{{z.color}}}};text-decoration:{{{{z.deco}}}}">{{{{z.label}}}}</button></sc-for>
    </div>
  </section>

  <section style="display:flex;flex-direction:column;gap:10px">
    <span style="font-size:13px;font-weight:600">2 · Add to cart</span>
    <div style="display:flex;align-items:center;gap:12px">
      <button onClick="{{{{add}}}}" style="flex:1;height:52px;border:0;border-radius:14px;background:{{{{addBg}}}};color:#fff;font-size:16px;font-weight:600">{{{{addLabel}}}}</button>
      <span style="position:relative;width:48px;height:48px;border-radius:24px;background:#fff;box-shadow:0 0 0 1px {t['line']};display:flex;align-items:center;justify-content:center" aria-label="Cart">{ic('cart',22,1.9)}<span class="bd" style="position:absolute;top:-4px;right:-4px;min-width:20px;height:20px;border-radius:10px;background:{t['brand']};color:#fff;font-size:11px;font-weight:700;display:flex;align-items:center;justify-content:center;transform:{{{{badgeScale}}}}">{{{{cart}}}}</span></span>
    </div>
  </section>

  <section style="display:flex;flex-direction:column;gap:10px">
    <span style="font-size:13px;font-weight:600">3 · Update stock and save</span>
    <div style="display:flex;align-items:center;gap:12px">
      <span style="display:flex;align-items:center;gap:14px;height:48px;padding:0 6px;border-radius:24px;box-shadow:0 0 0 1px {t['line']};background:#fff"><button aria-label="Decrease stock" onClick="{{{{dec}}}}" style="width:36px;height:36px;border-radius:18px;border:0;background:{t['canvas']};font-size:18px">−</button><span aria-live="polite" style="font-size:17px;font-weight:600;font-variant-numeric:tabular-nums;min-width:28px;text-align:center">{{{{stock}}}}</span><button aria-label="Increase stock" onClick="{{{{inc}}}}" style="width:36px;height:36px;border-radius:18px;border:0;background:{t['canvas']};font-size:18px">+</button></span>
      <button onClick="{{{{save}}}}" style="height:44px;padding:0 16px;border-radius:22px;border:1px solid {t['line']};background:#fff;font-size:14px;font-weight:600">Save stock</button>
      <sc-if value="{{{{saved}}}}" hint-placeholder-val="{{{{ false }}}}"><span role="status" style="display:flex;align-items:center;gap:4px;font-size:13px;font-weight:600;color:{t['succ']}">{ic('check',15,2.6)}Saved</span></sc-if>
    </div>
  </section>

  <section style="display:flex;flex-direction:column;gap:10px">
    <span style="font-size:13px;font-weight:600">4 · Switch sections</span>
    <nav aria-label="Demo tabs" style="height:66px;display:flex;align-items:center;padding:0 6px;border-radius:24px;background:#fff;box-shadow:{t['shadow']}">
      <sc-for list="{{{{tabs}}}}" as="b" hint-placeholder-count="4"><button class="tb" aria-current="{{{{b.current}}}}" onClick="{{{{b.pick}}}}" style="flex:1;height:52px;border:0;border-radius:16px;background:{{{{b.bg}}}};color:{{{{b.color}}}};font-size:12px;font-weight:{{{{b.weight}}}}">{{{{b.label}}}}</button></sc-for>
    </nav>
  </section>

  <sc-if value="{{{{toast}}}}" hint-placeholder-val="{{{{ false }}}}">
    <span role="status" style="position:absolute;left:20px;right:20px;bottom:28px;display:flex;align-items:center;gap:10px;padding:12px 14px;border-radius:14px;background:#111113;color:#fff;font-size:14px;font-weight:500;box-shadow:0 10px 30px rgb(17 17 19 / 18%)"><span style="width:22px;height:22px;border-radius:11px;background:#127A3D;display:flex;align-items:center;justify-content:center">{ic('check',14,3)}</span>Added to cart<span style="margin-left:auto;color:#8CB6FF;font-weight:600">View cart</span></span>
  </sc-if>
</div>'''
    FILES['C-Interactions.dc.html'] = page('Concept C — Micro-interactions', 'en', 390, 844, body, css, script_state=logic)


foundations()
interactions()
