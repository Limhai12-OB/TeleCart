# Loaded by ds2.py via exec(): component sheet, responsive samples and clickable prototypes.

def genc_body(name):
    s = GENC[name]
    return s.split('</helmet>\n', 1)[1].split('\n</x-dc>', 1)[0]

def add_act(html, marker, act, nth=0):
    """Insert data-act on the nearest opening tag before the nth occurrence of marker."""
    pos = -1
    for _ in range(nth + 1):
        pos = html.find(marker, pos + 1)
    assert pos >= 0, marker
    starts = [html.rfind(tg, 0, pos) for tg in ('<div ', '<button ', '<a ')]
    st = max(starts)
    sp = html.find(' ', st)
    return html[:sp] + f' data-act="{act}"' + html[sp:]

def with_toast(body, text, action=''):
    return body[:-6] + toast(text, action) + '</div>'

# ---------------------------------------------------------------- component sheet
def components_board():
    use(LIGHT)
    sec = lambda title, sub, inner: (f'<section style="display:flex;flex-direction:column;gap:16px;padding:28px 0;border-top:1px solid {T["line"]}"><div style="display:flex;align-items:baseline;gap:12px">'
                                     f'<h2 style="margin:0;font-size:20px;letter-spacing:-0.015em">{title}</h2><span style="font-size:13px;color:{T["ink2"]}">{sub}</span></div>{inner}</section>')
    box = lambda inner, w=360, name='': (f'<figure style="margin:0;display:flex;flex-direction:column;gap:8px;width:{w}px"><div style="padding:16px;border-radius:16px;background:{T["canvas"]};box-shadow:0 0 0 1px {T["line"]};display:flex;flex-direction:column;gap:12px;position:relative;overflow:hidden">{inner}</div>'
                                         f'<figcaption style="font-size:12px;color:{T["ink2"]};font-family:ui-monospace,Menlo,monospace">{name}</figcaption></figure>')
    wrap = lambda *xs: f'<div style="display:flex;gap:24px;flex-wrap:wrap;align-items:flex-start">{"".join(xs)}</div>'
    photo_states = ''.join(f'<div style="display:flex;flex-direction:column;gap:6px;align-items:center"><span style="position:relative;width:76px;height:96px;border-radius:14px;overflow:hidden;{bg}">{inner}</span><span style="font-size:11px;color:{T["ink2"]}">{n}</span></div>' for n, bg, inner in [
        ('Empty', f'border:1.5px dashed {T["ink3"]};box-sizing:border-box;display:flex;align-items:center;justify-content:center;color:{T["brandText"]}', ic('camera', 22)),
        ('Uploading', '', thumb('tee', 76, 0).replace('height:76px', 'height:96px') + f'<span style="position:absolute;left:8px;right:8px;bottom:8px;height:4px;border-radius:2px;background:rgb(255 255 255 / 50%)"><span style="display:block;width:60%;height:100%;border-radius:2px;background:#fff"></span></span>'),
        ('Failed', '', thumb('cup', 76, 0).replace('height:76px', 'height:96px') + f'<span style="position:absolute;inset:0;background:rgb(0 0 0 / 50%);color:#fff;display:flex;align-items:center;justify-content:center">{ic("refresh", 20, 2)}</span>'),
        ('Cover', '', thumb('bag', 76, 0).replace('height:76px', 'height:96px') + '<span style="position:absolute;left:6px;bottom:6px;height:18px;padding:0 6px;border-radius:9px;background:rgb(17 17 19 / 72%);color:#fff;font-size:10px;font-weight:600;display:flex;align-items:center">Cover</span>')])
    lp = (field('Product name · English', 'Indigo cotton T-shirt') + f'<span style="display:flex;gap:6px">{mini_chips(["English", "+ Add Khmer"], 0)}</span>')
    more = (f'<button type="button" aria-expanded="false" style="display:flex;align-items:center;gap:12px;padding:12px 0;border:0;border-top:1px solid {T["line"]};background:none;text-align:left"><span style="flex:1;display:flex;flex-direction:column;gap:6px"><span style="font-size:15px;font-weight:600">More details</span>'
            f'<span style="display:flex;gap:6px">{"".join(f"<span style=\"height:22px;padding:0 8px;border-radius:11px;border:1px solid {T["line"]};font-size:12px;color:{T["ink2"]};display:inline-flex;align-items:center\">{x}</span>" for x in ["Description", "Category", "Khmer name"])}</span></span>{ic("chevD", 18, 2, T["ink3"])}</button>')
    store_header = (f'<div style="position:relative;height:96px;border-radius:14px;overflow:hidden"><img src="{IMG["cover"]}" alt="" style="width:100%;height:100%;object-fit:cover"></div><div style="display:flex;align-items:center;gap:10px;margin-top:-30px;padding-left:10px">'
                    f'<span style="width:52px;height:52px;border-radius:14px;box-shadow:0 0 0 3px {T["canvas"]};overflow:hidden">{thumb("logo", 52, 14)}</span><span style="display:flex;flex-direction:column;padding-top:24px"><b>Sokha Crafts</b><span style="font-size:12px;color:{T["ink2"]}">Delivery $1.50 · Pickup free</span></span></div>')
    tg_btns = (f'<div style="display:flex;flex-direction:column;gap:6px;font-size:12px;color:{T["ink2"]}"><span>BottomButton (main) + SecondaryButton</span></div>' + bb('Add to store', 'Save as draft').replace('padding:10px 16px 28px', 'padding:10px 0 0').replace(f'border-top:1px solid {T["line"]}', '')
               + f'<span style="font-size:12px;color:{T["ink2"]}">Disabled · with note</span>' + bb('Confirm email', note='6 of 7 ready', pdis=True).replace('padding:10px 16px 28px', 'padding:4px 0 0').replace(f'border-top:1px solid {T["line"]}', ''))
    data_tbl = table(['Product', 'Price ', 'Stock ', 'Status'], [[name_cell('scarf', 'Silk krama scarf', '3 colours'), '$9.50', '25', tag(T, 'ok', 'In store')], [name_cell('soap', 'Coconut soap set'), '$6.00', '30', tag(T, 'neutral', 'Draft', 'file')]])
    pag = f'<div style="display:flex;align-items:center;justify-content:space-between;font-size:13px;color:{T["ink2"]}"><span>Showing 1–20 of 64</span><span style="display:flex;gap:6px">{dbtn("Previous")}{dbtn("Next")}</span></div>'
    audit = f'<div style="display:flex;gap:12px;padding:12px 0;border-bottom:1px solid {T["line"]}">{ibox("history", "neutral", 32)}<span style="display:flex;flex-direction:column"><span style="font-size:14px"><b>Rith</b> hid product <b>Herbal slimming tea</b></span><span style="font-size:12px;color:{T["ink2"]}">19 Dec 13:52 · reason: health claim · MFA verified</span></span></div>'
    metric = f'<div style="display:flex;gap:32px">{"".join(f"<span style=\"display:flex;flex-direction:column\"><span style=\"font-size:12px;color:{T["ink2"]}\">{a}</span><span style=\"font-size:22px;font-weight:700;font-variant-numeric:tabular-nums\">{b}</span></span>" for a, b in [("Sales", "$842.50"), ("Orders", "61"), ("Refunded", "$12.00")])}</div>'
    offline = alert('warn', 'No connection', 'Showing saved data. Retrying…', 'wifi')
    err_state = f'<div style="display:flex;flex-direction:column;align-items:center;gap:8px;text-align:center;padding:8px">{ibox("alert", "dang", 44)}<b>Couldn\'t load orders</b><span style="font-size:13px;color:{T["ink2"]}">Check your connection and try again.</span>{btn("Try again", "secondary", h=38, size=14)}</div>'
    order_item = rows(row(ibox('alert', 'warn'), '#1042 · Dara', '2 items · $37.50 · KHQR', tag(T, 'warn', 'Check payment'), meta2='Proof sent 12 min ago'))
    summary = f'<div style="display:flex;flex-direction:column;gap:4px">{kv("Items", "$36.00")}{kv("Delivery", "$1.50")}{kv("Total", "$37.50", True, True)}</div>'
    pay_status = f'<div style="display:flex;gap:6px;flex-wrap:wrap">{tag(T, "neutral", "Waiting for seller", "clock")}{tag(T, "brand", "Pay now")}{tag(T, "warn", "Checking payment")}{tag(T, "ok", "Paid")}{tag(T, "neutral", "Refunded")}{tag(T, "dang", "Not received")}</div>'
    variant = (f'<span style="font-size:13px;font-weight:600">Colour: Indigo</span><span style="display:flex;gap:10px">' + ''.join(f'<span style="width:40px;height:40px;border-radius:20px;background:{c};box-shadow:0 0 0 {w}"></span>' for c, w in [('#2E3E74', f'2px {T["canvas"]},0 0 0 4px {T["ink"]}'), ('#E5DCC8', f'1px {T["line"]}'), ('#3A3A3C', f'1px {T["line"]}')]) + '</span>'
               + f'<span style="font-size:13px;font-weight:600">Size</span><span style="display:flex;gap:8px">' + ''.join(f'<span style="min-width:44px;height:40px;border-radius:10px;display:flex;align-items:center;justify-content:center;font-weight:600;{st}">{x}</span>' for x, st in [('S', f'border:1px solid {T["line"]}'), ('M', f'border:2px solid {T["ink"]}'), ('L', f'border:1px solid {T["line"]}'), ('XL', f'border:1px solid {T["line"]};color:{T["ink3"]};text-decoration:line-through')]) + '</span>')
    body = (f'<div style="width:1440px;box-sizing:border-box;padding:56px 72px 64px;background:#fff;color:{T["ink"]};font-family:{fs()}">'
            f'<header style="display:flex;flex-direction:column;gap:6px;padding-bottom:28px"><span style="font-size:13px;font-weight:600;color:{T["brandText"]}">Design System V2 · approved direction (Concept C)</span>'
            f'<h1 style="margin:0;font-size:40px;letter-spacing:-0.03em">Component library</h1><span style="font-size:16px;color:{T["ink2"]};max-width:820px;line-height:1.5">Every screen on the other pages is built from these parts by one generator, so a change here changes every screen. Names match the component specification (PDV2-012). Foundations, buttons, inputs and feedback are on the “Foundations” board.</span></header>'
            + sec('Mobile structure', 'Telegram chrome, navigation, sheets', wrap(box(tg_btns, 360, 'TelegramBottomButton · SecondaryButton'), box(f'<div style="position:relative;height:96px">{tabs("seller", 0, {3: "2"})}</div>', 400, 'TabBar · seller (4 items)'), box(f'<div style="position:relative;height:96px">{tabs("cust", 1, {1: "2"})}</div>', 400, 'TabBar · customer (3 items)'),
                                                                                  box(seg(['Needs action · 2', 'In progress', 'Done']), 360, 'SegmentedControl'), box(chips(['All', 'In store', 'Drafts', 'Hidden'], 1), 360, 'ChipGroup (single / multi)'), box(progress(4, 6, 'Setup') + f'<span style="font-size:12px;color:{T["ink2"]}">Step 4 of 6</span>', 360, 'SetupProgress')))
            + sec('Lists and forms', 'Compact layout pieces', wrap(box(rows(row(thumb('scarf', 56, 14), 'Silk krama scarf', '<b>$9.50</b> · 3 colours', '', meta2='25 in stock'), row(ibox('truck', 'neutral', 34), 'Delivery and pickup', '$1.50 · Stall 14')), 360, 'ListRow · media / icon'),
                                                               box(f'<div style="display:flex;gap:12px">{photo_states}</div>', 400, 'PhotoPickerTile · states'), box(lp, 360, 'LanguagePairField'), box(more, 360, 'MoreDetails (disclosure)'), box(stepper(12) + stepper(3, True), 360, 'Stepper · regular / compact'),
                                                               box(field('Price', '', prefix='$', suffix='USD', err='Enter a price above $0'), 360, 'FormField · error')))
            + sec('Commerce', 'Store, product, cart, order', wrap(box(store_header, 360, 'StoreHeader'), box(f'<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">{pcard("bag", "Rattan round bag", "$24.00", "Only 2 left")}{pcard("jar", "Palm sugar, 500 g", "$4.50", "Sold out")}</div>', 360, 'ProductCard · stock badge'),
                                                                 box(variant, 360, 'VariantSelector · swatch + size'), box(f'<div style="border-top:1px solid {T["line"]}">{cart_line("tee", "Indigo cotton T-shirt", "Indigo · M", "$12.00", 1)}</div>', 360, 'CartItem'),
                                                                 box(order_item, 360, 'OrderListItem'), box(summary, 360, 'OrderSummary'), box(pay_status, 360, 'PaymentStatus tags'), box(opt_card('truck', 'Delivery', 'Phnom Penh · 1–2 days', True, '$1.50'), 360, 'DeliveryOption (radio card)'),
                                                                 box(timeline([('Order sent', '14:02', 'done'), ('Checking payment', 'Usually a few hours', 'now'), ('Delivered', '', 'todo')]), 360, 'OrderTimeline'), box(f'<div style="display:flex;justify-content:center;background:#fff;padding:8px;border-radius:12px">{qr(120)}</div>', 360, 'PaymentQR (sample, not payable)')))
            + sec('Feedback and states', 'Never colour alone', wrap(box(offline, 360, 'OfflineBanner'), box(err_state, 360, 'ErrorState · retry'), box(''.join(f'<div aria-hidden="true" style="display:flex;gap:12px;align-items:center">{sk("56px", 56)}<span style="flex:1;display:flex;flex-direction:column;gap:8px">{sk("70%")}{sk("40%", 10)}</span></div>' for _ in range(2)), 360, 'ListRowSkeleton'),
                                                                      box(f'<div style="height:150px">{empty("box", "No products yet", "Add your first product.", "")}</div>', 360, 'EmptyState')))
            + sec('Desktop management', 'Website and administrator', wrap(box(data_tbl, 620, 'DataTable · compact rows'), box(toolbar('Search products', mini_chips(['All', 'Low · 3'], 0)).replace('padding:14px 28px', 'padding:0'), 620, 'TableToolbar'), box(pag, 620, 'Pagination'),
                                                                            box(metric, 420, 'MetricSummary (compact)'), box(audit, 520, 'AuditRecord'), box(f'<div style="height:330px;overflow:hidden;border-radius:12px;background:{T["canvas"]}">{side(WEB_NAV, 1)}</div>', 260, 'Sidebar · seller website')))
            + '</div>')
    reg('DS2-Components.dc.html', 'Design System V2 · Component library', body, 1440, 3990, 'system', 'Design System V2')

# ---------------------------------------------------------------- responsive
def responsive():
    global MW, MH, DW, DH
    n0 = len(BOARDS)
    snap = {k: (FILES[k], BODIES[k]) for k in list(FILES)}
    use(LIGHT)
    MW, MH = 320, 568; sm_orders(); sm_add_error()
    MW, MH = 360, 800; cm_cart()
    MW, MH = 430, 932; cm_ck_review()
    MW, MH = 390, 844
    DW, DH = 1024, 768; web_stock()
    DW, DH = 1920, 1080; web_orders()
    DW, DH = 1440, 900
    use(DARK); ad_overview(); use(LIGHT)
    for i in range(n0, len(BOARDS)):
        f_, t_, w_, h_, _, _ = BOARDS[i]
        nf = f_.replace('.dc.html', f'-{w_}.dc.html' if f_ != 'AD-02-Overview.dc.html' else '-dark.dc.html')
        FILES[nf] = FILES.pop(f_); BODIES[nf] = BODIES.pop(f_)
        BOARDS[i] = (nf, f'{t_} · {w_}×{h_}' + (' · dark' if 'dark' in nf else ''), w_, h_, 'l10n', 'Responsive')
    for k, (f_, b_) in snap.items():
        FILES[k] = f_; BODIES[k] = b_
    # 768 tablet: seller website in compact mode (bottom bar, single column) per PRV-012C
    top = (f'<header style="height:60px;display:flex;align-items:center;gap:12px;padding:0 24px;border-bottom:1px solid {T["line"]};background:{T["surface"]}">{thumb("logo", 30, 8)}<b>Sokha Crafts</b>{ic("chevD", 16, 2, T["ink3"])}'
           f'<span style="margin-left:auto;display:flex;gap:10px;align-items:center;font-size:13px;color:{T["ink2"]}">English<span style="width:30px;height:30px;border-radius:15px;background:{T["brandSoft"]};color:{T["brandText"]};font-weight:700;display:flex;align-items:center;justify-content:center">S</span></span></header>')
    grid = ''.join(f'<div style="display:flex;gap:14px;padding:12px 0;border-bottom:1px solid {T["line"]};align-items:center">{thumb(k, 64, 14)}<span style="flex:1;display:flex;flex-direction:column"><b>{n}</b><span style="font-size:13px;color:{T["ink2"]}">{pr} · {st}</span></span>{tg}</div>'
                   for k, n, pr, st, tg in [('tee', 'Indigo cotton T-shirt', '$12.00', '48 in stock · 6 options', tag(T, 'ok', 'In store')), ('bag', 'Rattan round bag', '$24.00', '2 in stock', tag(T, 'warn', 'Low')), ('scarf', 'Silk krama scarf', '$9.50', '25 in stock', tag(T, 'ok', 'In store')),
                                            ('soap', 'Coconut soap set', '$6.00', '30 in stock', tag(T, 'neutral', 'Draft', 'file')), ('candle', 'Lotus soy candle', '$11.00', '9 in stock', tag(T, 'neutral', 'Hidden', 'eyeoff')), ('cup', 'Celadon tea cup', '$7.00', '20 in stock', tag(T, 'ok', 'In store'))])
    body = (f'<div style="width:768px;height:1024px;position:relative;display:flex;flex-direction:column;background:{T["canvas"]};color:{T["ink"]};font-family:{fs()};overflow:hidden">{top}'
            f'<main style="flex:1;padding:24px 32px 120px;display:flex;flex-direction:column;gap:16px;max-width:704px"><div style="display:flex;align-items:center;justify-content:space-between">{h1("Products")}{btn("Add product", icon="plus", h=40, r=12, size=14)}</div>'
            f'<div style="display:flex;gap:10px"><span style="flex:1;display:flex;align-items:center;gap:8px;height:42px;padding:0 14px;border-radius:21px;background:{T["surface"]};box-shadow:0 0 0 1px {T["line"]};color:{T["ink3"]}">{ic("search", 18)}Search products</span>{btn("Filter", "secondary", icon="filter", h=42)}</div>'
            f'<div style="border-top:1px solid {T["line"]}">{grid}</div></main><div style="position:absolute;left:0;right:0;bottom:0;height:96px">{tabs("seller", 1).replace("left:12px;right:12px", "left:140px;right:140px")}</div></div>')
    reg('SW-02-Products-768.dc.html', 'SW-02 Seller website · Products · tablet 768 (compact mode)', body, 768, 1024, 'l10n', 'Responsive')

# ---------------------------------------------------------------- prototypes
def proto(file, title, steps, note):
    """steps: list of (body_html, {act: target}); 'back' defaults to previous step."""
    parts, vals = [], []
    for i, (body, acts) in enumerate(steps):
        acts = dict(acts)
        if i > 0:
            acts.setdefault('back', i - 1)
        b = body
        for a, tgt in acts.items():
            b = b.replace(f'data-act="{a}"', f'data-act="{a}" onClick="{{{{a{i}_{a}}}}}" style-cursor=""')
            vals.append(f'a{i}_{a}: () => this.go({tgt})')
        b = re.sub(r' data-act="[^"]*"(?! onClick)', '', b)
        b = b.replace(' style-cursor=""', '')
        parts.append(f'<sc-if value="{{{{s{i}}}}}" hint-placeholder-val="{{{{ {"true" if i == 0 else "false"} }}}}">{b}</sc-if>')
        vals.append(f's{i}: this.state.step === {i}')
    n = len(steps)
    chip = (f'<div style="position:absolute;top:12px;right:56px;z-index:9;display:flex;align-items:center;gap:6px;height:30px;padding:0 4px 0 10px;border-radius:15px;background:rgb(17 17 19 / 78%);color:#fff;font:600 12px Inter,sans-serif">'
            f'<span>{{{{stepLabel}}}}</span><button type="button" onClick="{{{{restart}}}}" aria-label="Restart prototype" style="height:24px;padding:0 8px;border:0;border-radius:12px;background:rgb(255 255 255 / 18%);color:#fff;font:600 11px Inter,sans-serif">Restart</button></div>')
    logic = ('class Component extends DCLogic {\n  constructor(props) { super(props); this.state = { step: 0 }; }\n'
             '  go(n) { this.setState({ step: n }); }\n'
             f'  renderVals() {{\n    return {{ stepLabel: "Step " + (this.state.step + 1) + " of {n}", restart: () => this.go(0),\n      ' + ',\n      '.join(vals) + '\n    };\n  }\n}')
    css = '[onClick]{cursor:pointer}[onClick]:hover{outline:2px solid rgb(34 158 217 / 55%);outline-offset:2px}'
    body = f'<div style="width:390px;height:844px;position:relative;overflow:hidden">{chip}{"".join(parts)}</div>'
    FILES[file] = page(title, 'en', 390, 844, body, css, script_state=logic)
    BOARDS.append((file, title, 390, 844, 'proto', note))

def prototypes():
    use(LIGHT)
    B = BODIES
    add = genc_body('C-AddProduct.dc.html')
    add = add_act(add, 'Add to store</div>', 'primary')
    add = add_act(add, 'Save as draft</div>', 'secondary')
    add = add_act(add, '>Back</span>', 'back')
    add = add.replace('role="switch" aria-checked="false"', 'data-act="opts" role="switch" aria-checked="false"')
    plist = genc_body('C-ProductList.dc.html')
    sh = (f'<div style="margin:-4px -20px 0;height:150px;position:relative"><img src="{IMG["cover"]}" alt="Sokha Crafts shop shelf" style="width:100%;height:100%;object-fit:cover"></div>'
          f'<div style="display:flex;align-items:flex-end;gap:12px;margin-top:-44px;position:relative"><span style="width:64px;height:64px;border-radius:18px;overflow:hidden;box-shadow:0 0 0 3px {T["canvas"]}">{thumb("logo", 64, 18)}</span>'
          f'<span style="display:flex;flex-direction:column;padding-bottom:2px"><b style="font-size:20px">Sokha Crafts</b><span style="font-size:13px;color:{T["ink2"]}">Delivery $1.50 · Pickup free</span></span></div>')
    grid = ''.join(pcard(k, n, pr, b_, 'open' if k == 'tee' else None) for k, n, pr, b_ in [GRID[3], GRID[1], GRID[0], GRID[2]])
    store = mobile(sh + f'<div style="display:flex;align-items:center;gap:8px;height:44px;padding:0 14px;border-radius:22px;background:{T["surface"]};box-shadow:0 0 0 1px {T["line"]};color:{T["ink3"]}">{ic("search", 18)}Search Sokha Crafts</div>'
                   + chips(['All', 'Clothes', 'Bags', 'Kitchen'], 0) + f'<div style="display:grid;grid-template-columns:1fr 1fr;gap:14px 12px">{grid}</div>', tabbar_html=tabs('cust', 0), gap=14)
    detail = genc_body('C-ProductDetail.dc.html')
    detail = add_act(detail, 'Add to cart', 'primary', 0)
    detail = add_act(detail, '>Back</span>', 'back')
    P = []
    proto('PR-01-SellerOnboarding.dc.html', 'Prototype 1 · Seller onboarding and store setup', [
        (B['SM-01-Welcome.dc.html'], {'primary': 1, 'secondary': 1}), (B['SM-19-Verification.dc.html'], {'primary': 2}),
        (B['SM-04a-SetupName.dc.html'], {'primary': 3, 'secondary': 3}), (B['SM-04b-SetupPayments.dc.html'], {'primary': 4, 'secondary': 4}),
        (B['SM-04c-SetupDelivery.dc.html'], {'primary': 5, 'secondary': 5}), (B['SM-04d-SetupRecoveryEmail.dc.html'], {'primary': 6}),
        (B['SM-03a-HomeNewSeller.dc.html'], {})], 'Seller flows')
    proto('PR-02-AddFirstProduct.dc.html', 'Prototype 2 · Add first product (with validation recovery)', [
        (B['SM-06a-ProductsEmpty.dc.html'], {'primary': 1}), (add, {'primary': 2, 'secondary': 2}), (B['SM-07b-AddProductErrors.dc.html'], {'primary': 3, 'secondary': 3}),
        (with_toast(plist, 'Added to your store', 'Share'), {})], 'Seller flows')
    proto('PR-03-AddVariableProduct.dc.html', 'Prototype 3 · Add variable product', [
        (add, {'opts': 1, 'primary': 1}), (B['SM-09-ProductOptions.dc.html'], {'primary': 2}), (with_toast(plist, 'Added with 6 options'), {})], 'Seller flows')
    proto('PR-04-UpdateStock.dc.html', 'Prototype 4 · Update stock', [
        (B['SM-10-Stock.dc.html'], {'open': 1}), (B['SM-11-SetStock.dc.html'], {'primary': 2}), (with_toast(B['SM-10-Stock.dc.html'], 'Stock saved · 15 → 25', 'Undo'), {'open': 3}),
        (B['SM-12-StockHistory.dc.html'], {})], 'Seller flows')
    proto('PR-05-PublishAndShare.dc.html', 'Prototype 5 · Publish and share store', [
        (B['SM-17-Publish.dc.html'], {'primary': 1}), (B['SM-04d-SetupRecoveryEmail.dc.html'], {'primary': 2}), (B['SM-17b-Live.dc.html'], {'primary': 3}), (B['SM-05-ShareSheet.dc.html'], {'primary': 2})], 'Seller flows')
    proto('PR-06-CustomerBrowse.dc.html', 'Prototype 6 · Customer browsing and product selection', [
        (store, {'open': 1}), (detail, {'primary': 2}), (B['CM-05-Cart.dc.html'], {})], 'Customer flows')
    proto('PR-07-CartCheckout.dc.html', 'Prototype 7 · Cart and checkout', [
        (B['CM-05-Cart.dc.html'], {'primary': 1}), (B['CM-06-CheckoutDelivery.dc.html'], {'primary': 2}), (B['CM-07-CheckoutContact.dc.html'], {'primary': 3, 'share': 3}),
        (B['CM-08-CheckoutPayment.dc.html'], {'primary': 4}), (B['CM-09-CheckoutReview.dc.html'], {'primary': 5}), (B['CM-10a-OrderPlaced.dc.html'], {'primary': 0})], 'Customer flows')
    proto('PR-08-SellerOrderProcessing.dc.html', 'Prototype 8 · Seller receives and processes orders', [
        (B['SM-13-Orders.dc.html'], {'new': 1, 'open': 3}), (B['SM-14a-OrderNew.dc.html'], {'primary': 2, 'secondary': 2}), (with_toast(B['SM-13-Orders.dc.html'], 'Order #1043 accepted · Bopha is told'), {'open': 3, 'new': 1}),
        (B['SM-14b-OrderCheckPayment.dc.html'], {'primary': 4}), (B['SM-14c-OrderPrepare.dc.html'], {'primary': 5, 'back': 3}), (with_toast(B['SM-14c-OrderPrepare.dc.html'], 'Marked as sent · Sophea is told'), {})], 'Seller flows')
    proto('PR-09-CustomerTracking.dc.html', 'Prototype 9 · Customer pays and tracks an order', [
        (B['CM-11-MyOrders.dc.html'], {'open': 1}), (B['CM-10b-PaymentInstructions.dc.html'], {'primary': 2}), (B['CM-10c-UploadProof.dc.html'], {'primary': 3}),
        (B['CM-12a-OrderTracking.dc.html'], {'secondary': 4}), (B['CM-12c-CancelRequest.dc.html'], {'primary': 3})], 'Customer flows')

components_board()
responsive()
prototypes()
