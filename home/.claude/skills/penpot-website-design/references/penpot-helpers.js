// Helper library for building website designs through the Penpot MCP `execute_code` tool.
// Paste this into ONE execute_code call at the start of a design session, after setting
// storage.C (palette) and the two font names. Afterwards use storage.L.* in later calls.
//
// Rules that keep it working across calls:
//  - Always call helpers as L.Box(...), L.Btn(...) at call time. Do not keep destructured
//    copies from an earlier call inside other stored helpers: they go stale if you redefine one.
//  - Every helper RETURNS the shape; a shape that is never appended stays on the page root as
//    an orphan. Run L.cleanOrphans() at the end of each building call.

const C = storage.C // e.g. { bg, surface, ink, primary, accent, soft, line, muted }
const fonts = {
    serif: penpot.fonts.findByName(storage.headingFont), // check it exists first
    sans: penpot.fonts.findByName(storage.bodyFont),
}
storage.pending = storage.pending || {}
const L = {}

// Text. o: {serif, weight, italic, size, lh, ls, color, opacity, upper, align, w, name}
// With o.w the text wraps at that width (auto-height); without it, it hugs its content.
L.T = (str, o = {}) => {
    const t = penpot.createText(str)
    const f = o.serif ? fonts.serif : fonts.sans
    const v = f.variants.find(
        (v) => String(v.fontWeight) === String(o.weight || 400) && (v.fontStyle === 'italic') === !!o.italic
    )
    f.applyToText(t, v)
    t.fontSize = String(o.size || 16)
    t.lineHeight = String(o.lh || (o.serif ? 1.15 : 1.55))
    t.letterSpacing = String(o.ls || 0)
    t.fills = [{ fillColor: o.color || C.ink, fillOpacity: o.opacity ?? 1 }]
    if (o.upper) t.textTransform = 'uppercase'
    if (o.align) t.align = o.align
    if (o.w) {
        t.resize(o.w, 20)
        t.growType = 'auto-height'
    } else t.growType = 'auto-width'
    // A name made only of "/" is rejected ("Value not valid: :name"); pass o.name for such text.
    t.name = o.name || str.slice(0, 28)
    return t
}

// Mark a child for layout treatment when it is added to a Box.
L.fill = (s, hs = 'fill', vs) => ((storage.pending[s.id] = { hs, vs }), s)
L.abs = (s, x, y) => ((storage.pending[s.id] = { abs: [x, y] }), s) // absolute inside the Box

// Flex board. o: {dir, gap, pad (n | [v,h] | [t,r,b,l]), align, justify, w, h, fill,
// fillOpacity, radius, stroke, strokeWidth, shadow, clip, children}
// Width/height given => fixed on that axis; omitted => hugs content.
L.Box = (name, o = {}) => {
    const b = penpot.createBoard()
    b.name = name
    b.fills = o.fill ? [{ fillColor: o.fill, fillOpacity: o.fillOpacity ?? 1 }] : []
    if (o.radius != null) b.borderRadius = o.radius
    if (o.stroke)
        b.strokes = [{ strokeColor: o.stroke, strokeOpacity: 1, strokeWidth: o.strokeWidth || 1, strokeStyle: 'solid', strokeAlignment: 'inner' }]
    if (o.shadow)
        b.shadows = [{ style: 'drop-shadow', offsetX: 0, offsetY: 12, blur: 32, spread: 0, color: { color: C.ink, opacity: 0.1 } }]
    b.resize(o.w || 100, o.h || 100)
    const fl = b.addFlexLayout()
    fl.dir = o.dir || 'column'
    fl.rowGap = o.gap || 0
    fl.columnGap = o.gap || 0
    fl.alignItems = o.align || 'start'
    fl.justifyContent = o.justify || 'start'
    const p = o.pad == null ? [0, 0, 0, 0] : typeof o.pad === 'number' ? [o.pad, o.pad, o.pad, o.pad] : o.pad.length === 2 ? [o.pad[0], o.pad[1], o.pad[0], o.pad[1]] : o.pad
    fl.topPadding = p[0]
    fl.rightPadding = p[1]
    fl.bottomPadding = p[2]
    fl.leftPadding = p[3]
    fl.horizontalSizing = o.w ? 'fix' : 'auto'
    fl.verticalSizing = o.h ? 'fix' : 'auto'
    for (const c of o.children || []) {
        if (!c) continue
        b.appendChild(c) // appendChild = visual order. insertChild(index) lands in REVERSE order in flex boards.
        const pd = storage.pending[c.id]
        if (pd) {
            if (pd.abs) {
                c.layoutChild.absolute = true
                c.x = b.x + pd.abs[0]
                c.y = b.y + pd.abs[1]
            }
            if (pd.hs) c.layoutChild.horizontalSizing = pd.hs
            if (pd.vs) c.layoutChild.verticalSizing = pd.vs
            delete storage.pending[c.id]
        }
    }
    if (o.clip === false) b.clipContent = false
    return b
}

L.Rect = (name, w, h, o = {}) => {
    const r = penpot.createRectangle()
    r.name = name
    r.resize(w, h)
    r.fills = o.fill ? [{ fillColor: o.fill, fillOpacity: o.fillOpacity ?? 1 }] : []
    if (o.radius != null) r.borderRadius = o.radius
    return r
}

// Photo: storage.img[key] holds ImageData from penpot.uploadMediaUrl / uploadMediaData.
L.Img = (name, key, w, h, radius = 0) => {
    const r = penpot.createRectangle()
    r.name = name
    r.resize(w, h)
    r.fills = [{ fillOpacity: 1, fillImage: { ...storage.img[key], keepAspectRatio: true } }]
    r.borderRadius = radius
    return r
}

// Line icon from 24x24 SVG path markup, e.g. L.Icon('Arrow', L.ic.arrow, 18, C.ink)
L.Icon = (name, path, size = 20, color = C.ink, sw = 1.6) => {
    const s = penpot.createShapeFromSvg(
        `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round">${path}</svg>`
    )
    s.name = name
    s.resize(size, size)
    return s
}
L.ic = {
    arrow: '<path d="M5 12h14"/><path d="M13 6l6 6-6 6"/>',
    check: '<path d="M5 12.500l4.500 4.500L19 7.500"/>',
    plus: '<path d="M6 12h12"/><path d="M12 6v12"/>',
    minus: '<path d="M6 12h12"/>',
    menu: '<path d="M4 7h16"/><path d="M4 12h16"/><path d="M4 17h16"/>',
    user: '<circle cx="12" cy="8.5" r="3.5"/><path d="M5 20c1-4 4-5.500 7-5.500s6 1.500 7 5.500"/>',
    basket: '<path d="M5 9h14l-1.400 10H6.400L5 9z"/><path d="M9 9l3-5 3 5"/>',
    pin: '<path d="M12 21s-6.500-6-6.500-11a6.500 6.500 0 0 1 13 0c0 5-6.500 11-6.500 11z"/><circle cx="12" cy="10" r="2.3"/>',
    clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.500V12l3 2"/>',
    heart: '<path d="M12 20s-7-4.500-7-10a4 4 0 0 1 7-2.500A4 4 0 0 1 19 10c0 5.500-7 10-7 10z"/>',
    // add project-specific icons here
}

// Pill button. o: {kind: 'primary' | 'accent' | 'ghost' | 'light', small, icon, w}
L.Btn = (label, o = {}) => {
    const st = {
        primary: { fill: C.primary, color: C.surface },
        accent: { fill: C.accent, color: C.ink },
        ghost: { fill: null, color: C.ink, stroke: C.ink },
        light: { fill: null, color: C.surface, stroke: C.surface },
    }[o.kind || 'primary']
    const kids = [L.T(label, { size: o.small ? 14 : 16, weight: 600, color: st.color, lh: 1.2 })]
    if (o.icon) kids.push(L.Icon('Icon', L.ic[o.icon], o.small ? 16 : 18, st.color, 1.8))
    return L.Box('Button / ' + label, {
        dir: 'row', gap: 10, align: 'center', justify: 'center',
        pad: o.small ? [11, 18] : [17, 28],
        fill: st.fill, stroke: st.stroke, strokeWidth: 1.5, radius: 999,
        w: o.w, h: o.w ? (o.small ? 40 : 54) : undefined,
        children: kids,
    })
}

// A page: fixed-width flex column that grows with its sections. Append sections with page.appendChild().
L.Page = (name, x, width = 1440) => {
    const p = L.Box(name, { w: width, fill: C.bg })
    p.x = x
    p.y = 0
    return p
}

// Shapes created but never appended end up loose on the page root. Remove them.
L.cleanOrphans = () => penpot.root.children.filter((s) => s.type !== 'board').forEach((s) => s.remove())

storage.L = L
return Object.keys(L)
