import { EAVE, ROOF, SKIRT } from '../catalog'
import { corners, type Part, type Plan, type Vec3 } from '../plan/build'

// Måttsatta ritningar som SVG-text. Ritas i millimeter; färger och linjer styrs av CSS-klasser.

type P2 = [number, number]
type View = 'front' | 'side' | 'top'

const project: Record<View, (p: Vec3) => P2> = {
  front: ([x, , z]) => [x, -z],
  side: ([, y, z]) => [y, -z],
  top: ([x, y]) => [x, -y],
}

function hull(points: P2[]): P2[] {
  const pts = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const cross = (o: P2, a: P2, b: P2) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
  const half = (list: P2[]) => {
    const out: P2[] = []
    for (const p of list) {
      while (out.length >= 2 && cross(out[out.length - 2], out[out.length - 1], p) <= 1e-6) out.pop()
      out.push(p)
    }
    out.pop()
    return out
  }
  return [...half(pts), ...half(pts.reverse())]
}

const n = (v: number) => String(Math.round(v * 10) / 10)
const mm = (v: number) => String(Math.round(v))

const CLASS: Record<Part['kind'], string> = {
  sill: 'd-wood',
  post: 'd-wood',
  plate: 'd-wood',
  nogging: 'd-wood',
  header: 'd-wood',
  rafter: 'd-roofwood',
  blocking: 'd-roofwood',
  batten: 'd-roofwood',
  fascia: 'd-roofwood',
  leaf: 'd-door',
  sheet: 'd-sheet',
}

class Drawing {
  private els: string[] = []
  private box = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity }
  constructor(
    private id: string,
    readonly fs: number,
  ) {}

  private grow(x: number, y: number) {
    this.box.x0 = Math.min(this.box.x0, x)
    this.box.y0 = Math.min(this.box.y0, y)
    this.box.x1 = Math.max(this.box.x1, x)
    this.box.y1 = Math.max(this.box.y1, y)
  }

  polygon(points: P2[], cls: string) {
    for (const [x, y] of points) this.grow(x, y)
    this.els.push(`<polygon class="${cls}" points="${points.map(([x, y]) => `${n(x)},${n(y)}`).join(' ')}"/>`)
  }

  part(p: Part, view: View) {
    this.polygon(hull(corners(p.box).map(project[view])), CLASS[p.kind])
  }

  rect(x0: number, y0: number, x1: number, y1: number, cls: string, extra = '') {
    this.grow(x0, y0)
    this.grow(x1, y1)
    this.els.push(`<rect class="${cls}" x="${n(x0)}" y="${n(y0)}" width="${n(x1 - x0)}" height="${n(y1 - y0)}"${extra}/>`)
  }

  line(x0: number, y0: number, x1: number, y1: number, cls: string) {
    this.grow(x0, y0)
    this.grow(x1, y1)
    this.els.push(`<line class="${cls}" x1="${n(x0)}" y1="${n(y0)}" x2="${n(x1)}" y2="${n(y1)}"/>`)
  }

  path(d: string, cls: string) {
    this.els.push(`<path class="${cls}" d="${d}"/>`)
  }

  meshFill(points: P2[]) {
    this.polygon(points, 'd-mesh')
    const last = this.els.pop()!
    this.els.push(last.replace('<polygon ', `<polygon fill="url(#mesh-${this.id})" `))
  }

  text(x: number, y: number, str: string, anchor: 'start' | 'middle' | 'end' = 'middle', cls = 'd-text', rotate = 0) {
    const half = (str.length * this.fs * 0.3) / (anchor === 'middle' ? 1 : 0.5)
    if (rotate) {
      this.grow(x - this.fs, y - half)
      this.grow(x + this.fs * 0.3, y + half)
    } else {
      this.grow(anchor === 'end' ? x - half : anchor === 'start' ? x : x - half, y - this.fs)
      this.grow(anchor === 'start' ? x + half : anchor === 'end' ? x : x + half, y + this.fs * 0.3)
    }
    const tf = rotate ? ` transform="rotate(${rotate} ${n(x)} ${n(y)})"` : ''
    this.els.push(`<text class="${cls}" x="${n(x)}" y="${n(y)}" font-size="${n(this.fs)}" text-anchor="${anchor}"${tf}>${str}</text>`)
  }

  /** Vågrät måttlinje mellan x0 och x1 på höjden y. */
  dimH(x0: number, x1: number, y: number, label: string) {
    const t = this.fs * 0.35
    this.line(x0, y, x1, y, 'd-dim')
    this.line(x0, y - t, x0, y + t, 'd-dim')
    this.line(x1, y - t, x1, y + t, 'd-dim')
    if (label) this.text((x0 + x1) / 2, y - this.fs * 0.35, label, 'middle', 'd-dimtext')
  }

  /** Lodrät måttlinje mellan y0 och y1 vid x. Texten står till vänster om linjen. */
  dimV(y0: number, y1: number, x: number, label: string) {
    const t = this.fs * 0.35
    this.line(x, y0, x, y1, 'd-dim')
    this.line(x - t, y0, x + t, y0, 'd-dim')
    this.line(x - t, y1, x + t, y1, 'd-dim')
    this.text(x - this.fs * 0.35, (y0 + y1) / 2, label, 'middle', 'd-dimtext', -90)
  }

  render(title: string): string {
    const pad = this.fs * 0.8
    const { x0, y0, x1, y1 } = this.box
    const vb = [x0 - pad, y0 - pad, x1 - x0 + 2 * pad, y1 - y0 + 2 * pad].map(n).join(' ')
    const cell = 100
    return (
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" role="img" aria-label="${title}">` +
      `<defs><pattern id="mesh-${this.id}" width="${cell}" height="${cell}" patternUnits="userSpaceOnUse">` +
      `<path class="d-meshline" d="M0 0H${cell}M0 0V${cell}" stroke-width="${n(this.fs / 28)}"/></pattern></defs>` +
      this.els.join('') +
      '</svg>'
    )
  }
}

const extent = (p: Part) => {
  const cs = corners(p.box)
  const span = (i: number) => [Math.min(...cs.map((c) => c[i])), Math.max(...cs.map((c) => c[i]))] as const
  return { x: span(0), y: span(1), z: span(2) }
}

/** Framsidan sedd utifrån: stolpar, dörr och takfot. */
export function frontView(plan: Plan): string {
  const L = plan.input.length
  const Hf = plan.hFront
  const top = Math.max(...plan.parts.filter((p) => p.wall === 'roof').map((p) => extent(p).z[1]))
  const d = new Drawing('front', Math.max(L + 600, top + 400) / 34)
  const fs = d.fs

  d.meshFill([
    [0, 0],
    [L, 0],
    [L, -Hf],
    [0, -Hf],
  ])
  for (const p of plan.parts) {
    if (p.wall !== 'roof') continue
    const e = extent(p)
    // Taket lutar bort från betraktaren: bara det som sticker upp över framväggen syns.
    const floor = p.kind === 'sheet' ? e.z[1] - ROOF.thickness * 1.3 : Hf
    if (e.z[1] <= floor + 1) continue
    // Läktraderna längre bak skyms av takfoten.
    if (p.kind === 'batten' && p.box.c[1] > plan.frameW) continue
    d.rect(e.x[0], -e.z[1], e.x[1], -Math.max(e.z[0], floor), CLASS[p.kind])
  }
  for (const p of plan.parts) if (p.wall === 'front') d.part(p, 'front')
  for (const p of plan.parts) if (p.wall === 'door') d.part(p, 'front')
  d.line(-400, 0, L + 400, 0, 'd-ground')

  const door = plan.door
  d.text(door.x0 + door.width / 2, -(45 + door.height * 0.62), 'Dörr', 'middle', 'd-label')
  d.text(door.x0 + door.width / 2, -(45 + door.height * 0.62) + fs * 1.2, `${mm(door.width)} × ${mm(door.height)}`, 'middle', 'd-label')

  const y1 = fs * 1.9
  if (plan.bays <= 7) {
    for (let i = 0; i < plan.bays; i++) d.dimH(plan.postX[i], plan.postX[i + 1], y1, `c/c ${mm(plan.postX[i + 1] - plan.postX[i])}`)
  } else {
    d.dimH(plan.postX[0], plan.postX[plan.bays], y1, `${plan.bays} fack, c/c ${mm(plan.cc)}`)
    for (const x of plan.postX) d.line(x, y1 - fs * 0.35, x, y1 + fs * 0.35, 'd-dim')
  }
  d.dimH(0, L, y1 + fs * 2, mm(L))
  d.dimV(0, -Hf, -fs * 2.2, mm(Hf))
  return d.render('Ritning av framsidan')
}

/** Gaveln sedd från höger, med framsidan till vänster: visar taklutningen och höjdskillnaden. */
export function sideView(plan: Plan): string {
  const B = plan.input.depth
  const { hFront: Hf, hBack: Hb } = plan
  const lastX = plan.postX[plan.bays]
  const d = new Drawing('side', Math.max(B + 2 * EAVE + 600, Hf + plan.rafter.h + 500) / 34)
  const fs = d.fs

  d.meshFill([
    [0, 0],
    [B, 0],
    [B, -Hb],
    [0, -Hf],
  ])
  const isLast = (p: Part) => Math.abs(p.box.c[0] - lastX) < 1
  for (const p of plan.parts) {
    if (p.wall === 'right') d.part(p, 'side')
    if ((p.wall === 'front' || p.wall === 'back') && (p.kind === 'sill' || p.kind === 'plate' || (p.kind === 'post' && isLast(p)))) d.part(p, 'side')
  }
  const lastSheet = plan.parts.filter((p) => p.kind === 'sheet').pop()
  for (const p of plan.parts) {
    if (p.wall !== 'roof') continue
    if ((p.kind === 'rafter' && isLast(p)) || p.kind === 'batten' || p === lastSheet) d.part(p, 'side')
  }
  d.line(-EAVE - 400, 0, B + EAVE + 400, 0, 'd-ground')

  const roofTop = Math.max(...plan.parts.filter((p) => p.wall === 'roof').map((p) => extent(p).z[1]))
  d.text(B / 2, -roofTop - fs * 0.9, `Lutning ${n(plan.input.slope)}° – takregel 45 × ${plan.rafter.h}, längd ${mm(plan.rafter.length)}`, 'middle', 'd-label')
  d.text(fs * 0.4, fs * 1.2, 'Fram', 'start', 'd-label')
  d.text(B - fs * 0.4, fs * 1.2, 'Bak', 'end', 'd-label')
  d.dimH(0, B, fs * 3.2, mm(B))
  d.dimV(0, -Hf, -EAVE - fs * 1.6, mm(Hf))
  d.dimV(0, -Hb, B + EAVE + fs * 2.4, mm(Hb))
  return d.render('Ritning av gaveln')
}

/** Planritning i marknivå: syllar, stolpar, dörrens svängrum och grävskydd. */
export function planView(plan: Plan): string {
  const L = plan.input.length
  const B = plan.input.depth
  const out = plan.skirt ? SKIRT.width : 0
  const d = new Drawing('plan', Math.max(L + 2 * out + 600, B + 2 * out + 600) / 34)
  const fs = d.fs

  if (plan.skirt) {
    d.rect(-out, -B - out, L + out, out, 'd-skirt')
    d.text(L / 2, -B - out + fs * 1.2, `Grävskydd: nät ${out / 10} cm ut på marken`, 'middle', 'd-label')
  }
  const s = 350
  const support = (x: number, y: number) => d.rect(x - s / 2, -y - s / 2, x + s / 2, -y + s / 2, 'd-support')
  const w = plan.frameW
  for (const x of plan.postX) for (const y of [w / 2, B - w / 2]) support(Math.min(Math.max(x, s / 2 - 60), L - s / 2 + 60), y)
  for (const y of plan.sidePostY) for (const x of [w / 2, L - w / 2]) support(x, y)
  for (const p of plan.parts) if (p.kind === 'sill') d.part(p, 'top')
  for (const p of plan.parts) {
    if (p.kind !== 'post') continue
    d.polygon(hull(corners(p.box).map(project.top)), 'd-section')
  }
  const { x0, leafW } = plan.door
  d.path(`M${n(x0 + leafW)} 0A${n(leafW)} ${n(leafW)} 0 0 1 ${n(x0)} ${n(leafW)}`, 'd-swing')
  d.line(x0, 0, x0, leafW, 'd-door-line')
  d.text(x0 + leafW * 0.55, leafW * 0.55 + fs * 0.4, 'Dörr', 'middle', 'd-label')

  const below = Math.max(out, leafW) + fs * 2.2
  d.text(L / 2, below - fs * 0.9, 'Framsida', 'middle', 'd-label')
  d.dimH(0, L, below + fs * 1.4, mm(L))
  d.dimV(0, -B, -out - fs * 1.6, mm(B))
  return d.render('Planritning')
}

/** Takplan uppifrån: takreglar, bärläkt och hur plåtarna läggs. */
export function roofView(plan: Plan): string {
  const L = plan.input.length
  const B = plan.input.depth
  const d = new Drawing('roof', Math.max(L + 700, B + 2 * EAVE + 700) / 34)
  const fs = d.fs

  for (const p of plan.parts) if (p.kind === 'rafter' || p.kind === 'blocking' || p.kind === 'fascia') d.part(p, 'top')
  for (const p of plan.parts) if (p.kind === 'batten') d.part(p, 'top')
  d.rect(0, -B, L, 0, 'd-wall-outline')
  const sheets = plan.parts.filter((p) => p.kind === 'sheet')
  for (const p of sheets) {
    const e = extent(p)
    d.rect(e.x[0], -e.y[1], e.x[1], -e.y[0], 'd-sheet-outline')
  }
  const first = extent(sheets[0])
  d.text(L / 2, -first.y[1] - fs * 0.6, `${plan.roof.sheets * plan.roof.courses} plåtar à ${mm(plan.roof.sheetLength)} mm, vågorna längs lutningen`, 'middle', 'd-label')
  d.text(L / 2, -first.y[0] + fs * 1.3, 'Framsida (takets höga kant)', 'middle', 'd-label')
  d.dimH(first.x[0], extent(sheets[sheets.length - 1]).x[1], -first.y[0] + fs * 3.4, mm(plan.roof.width))
  d.dimV(-first.y[0], -first.y[1], first.x[0] - fs * 1.4, `${mm(plan.roof.slopeLength)} längs taket`)
  return d.render('Takplan')
}
