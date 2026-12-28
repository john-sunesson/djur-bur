import {
  BATTEN,
  BATTEN_CC,
  DOOR,
  DRIP,
  EAVE,
  FASCIA,
  FRAME_HIGH,
  FRAME_HIGH_FROM,
  FRAME_LOW,
  GABLE,
  LIMITS,
  MAX_STOCK,
  MESH,
  ROOF,
  SIDE_POST_CC,
  SKIRT,
  SNOW_SLIDES_FROM,
  T,
  type AnimalId,
} from '../catalog'
import { chooseRafter, utilization } from './rafter'

// Koordinater: x längs framsidan, y inåt (framsida y = 0, baksida y = djupet), z uppåt. Mått i mm.
// Framsidan är den höga sidan med dörren; taket lutar bakåt.

export type Vec3 = [number, number, number]
export interface Box {
  /** Mittpunkt. */
  c: Vec3
  /** Storlek längs egna x, y, z före vridning. */
  s: Vec3
  rot?: { axis: 'x' | 'y'; angle: number }
}
export type Wall = 'front' | 'back' | 'left' | 'right' | 'roof' | 'door'
export type Kind = 'sill' | 'post' | 'plate' | 'nogging' | 'header' | 'rafter' | 'blocking' | 'batten' | 'fascia' | 'leaf' | 'sheet'
/** imp = tryckimpregnerat, c24 = obehandlat konstruktionsvirke under tak, sheet = takplåt. */
export type Material = 'imp' | 'c24' | 'sheet'

export interface Part {
  kind: Kind
  wall: Wall
  name: string
  t: number
  w: number
  /** Kaplängd. */
  length: number
  material: Material
  box: Box
}

export interface Input {
  animal: AnimalId
  /** Yttermått längs framsidan. */
  length: number
  /** Yttermått från framsida till baksida. */
  depth: number
  /** Vägghöjd på framsidan (den höga sidan), från mark till hammarbandets ovansida. */
  height: number
  /** Taklutning i grader. */
  slope: number
  /** Snözon, kN/m². */
  snow: number
  /** Grävskydd: nätkjol på marken runt buren. */
  skirt: boolean
}

export interface MeshRun {
  wall: Wall
  /** Väggens längd. */
  length: number
  /** Antal våder på höjden. */
  courses: number
}

export interface Plan {
  input: Input
  /** Stommens regelbredd (45 × frameW). */
  frameW: number
  hFront: number
  hBack: number
  /** Höjdskillnad mellan fram- och baksida. */
  fall: number
  bays: number
  /** Största avstånd mellan stolparnas (och takreglarnas) mitt längs fram- och baksidan. */
  cc: number
  postX: number[]
  sidePostY: number[]
  rafter: { h: number; length: number; span: number; maxCc: number; ok: boolean; utilization: number }
  battenRows: number
  /** Taket är så brant att snön glider av plåten av sig själv. Takreglarna räknas ändå för full snölast. */
  snowSlides: boolean
  door: { x0: number; width: number; height: number; leafW: number; leafH: number; header: boolean; hinges: number; latches: number }
  roof: { width: number; slopeLength: number; area: number; sheets: number; sheetLength: number; courses: number }
  mesh: { runs: MeshRun[]; length: number; area: number }
  skirt: { length: number } | null
  /** Plattor eller stenar under syllen, en vid varje stolpe. */
  supports: number
  parts: Part[]
  errors: string[]
  notes: string[]
}

const rad = (deg: number) => (deg * Math.PI) / 180
const range = (n: number) => Array.from({ length: n }, (_, i) => i)
const EPS = 1e-9

function aabb(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): Box {
  return { c: [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], s: [x1 - x0, y1 - y0, z1 - z0] }
}

/** Antal nätvåder som behövs för att nå upp på den översta regeln. */
export function meshCourses(top: number): number {
  return Math.max(1, Math.ceil((top - 30 - MESH.width) / (MESH.width - MESH.overlap) - EPS) + 1)
}

/** Höjder (regelns mitt) där nätvåderna skarvas och behöver en liggande regel bakom sig. */
export function seamHeights(underside: number): number[] {
  const out: number[] = []
  for (let k = 1; ; k++) {
    const seam = k * (MESH.width - MESH.overlap)
    if (seam >= underside - 5) break
    out.push(Math.min(seam + MESH.overlap / 2, underside - T / 2))
  }
  return out
}

/** Delar en lång regel vid en stolpe nära mitten så att ingen bit blir längre än köplängden. */
function splitRun(length: number, joints: number[]): [number, number][] {
  if (length <= MAX_STOCK) return [[0, length]]
  const mid = joints.reduce((best, x) => (Math.abs(x - length / 2) < Math.abs(best - length / 2) ? x : best), joints[0])
  return [
    [0, mid],
    [mid, length],
  ]
}

export function buildPlan(input: Input): Plan {
  const L = Math.round(input.length)
  const B = Math.round(input.depth)
  const Hf = Math.round(input.height)
  const w = Hf < FRAME_HIGH_FROM ? FRAME_LOW : FRAME_HIGH
  const th = rad(input.slope)
  const tan = Math.tan(th)
  const cos = Math.cos(th)
  const sin = Math.sin(th)
  const span = B - w
  const fall = Math.round(tan * span)
  const Hb = Hf - fall

  const choice = chooseRafter(span, input.snow, input.slope)
  const bays = Math.max(1, Math.ceil((L - T) / choice.maxCc - EPS))
  // Jämn delning, utom när första facket då blir för smalt för dörren: då får dörrfacket
  // den bredd dörren behöver och resten delas jämnt.
  const even = (L - T) / bays
  const first = bays > 1 && even - T < DOOR.minClear ? Math.min(choice.maxCc, DOOR.width + T) : even
  const rest = bays > 1 ? (L - T - first) / (bays - 1) : first
  const postX = range(bays + 1).map((i) => T / 2 + (i === 0 ? 0 : first + (i - 1) * rest))
  const cc = Math.max(first, rest)

  const parts: Part[] = []
  const add = (kind: Kind, wall: Wall, name: string, sec: { t: number; w: number }, length: number, material: Material, box: Box) =>
    parts.push({ kind, wall, name, t: sec.t, w: sec.w, length: Math.round(length), material, box })
  const frame = { t: T, w }

  // Underkanten på takreglarna: går genom hammarbandens ovansida mitt över väggarna.
  const zUnder = (y: number) => Hf - tan * (y - w / 2)

  // --- Fram- och baksida: syll, stolpar, hammarband ---
  const walls = [
    { wall: 'front' as Wall, y0: 0, y1: w, top: Hf, label: 'fram' },
    { wall: 'back' as Wall, y0: B - w, y1: B, top: Hb, label: 'bak' },
  ]
  for (const wl of walls) {
    for (const [a, b] of splitRun(L, postX)) {
      add('sill', wl.wall, 'Syll fram/bak', frame, b - a, 'imp', aabb(a, b, wl.y0, wl.y1, 0, T))
      add('plate', wl.wall, 'Hammarband', frame, b - a, 'imp', aabb(a, b, wl.y0, wl.y1, wl.top - T, wl.top))
    }
    for (const x of postX) {
      add('post', wl.wall, `Stolpe ${wl.label}`, frame, wl.top - 2 * T, 'imp', aabb(x - T / 2, x + T / 2, wl.y0, wl.y1, T, wl.top - T))
    }
  }

  // --- Dörr i framsidans första fack ---
  const doorX0 = postX[0] + T / 2
  const clear = postX[1] - postX[0] - T
  const postLenF = Hf - 2 * T
  let doorW = clear
  let doorPostX: number | null = null
  if (clear - DOOR.width >= T + 150) {
    doorW = DOOR.width
    doorPostX = doorX0 + doorW + T / 2
    add('post', 'front', 'Dörrstolpe', frame, postLenF, 'imp', aabb(doorPostX - T / 2, doorPostX + T / 2, 0, w, T, Hf - T))
  }
  const header = postLenF - DOOR.height >= T + 100
  const doorH = header ? DOOR.height : postLenF
  if (header) {
    add('header', 'front', 'Överstycke dörr', frame, doorW, 'imp', aabb(doorX0, doorX0 + doorW, 0, w, T + doorH, 2 * T + doorH))
  }
  const leafW = doorW - 2 * DOOR.gap
  const leafH = doorH - 2 * DOOR.gap
  const leaf = { t: T, w: DOOR.frame }
  const lx = doorX0 + DOOR.gap
  const lz = T + DOOR.gap
  const f = DOOR.frame
  for (const x of [lx, lx + leafW - f]) {
    add('leaf', 'door', 'Dörrblad, stående', leaf, leafH, 'imp', aabb(x, x + f, 0, T, lz, lz + leafH))
  }
  const railLen = leafW - 2 * f
  const railZ = [lz, lz + leafH - f]
  if (leafH >= 1000) {
    // Mittregeln hamnar bakom nätskarven om den ligger rimligt till, annars mitt på dörren.
    const seam = MESH.width - MESH.overlap / 2
    const mid = seam > lz + 2 * f + 100 && seam < lz + leafH - 2 * f - 100 ? seam : lz + leafH / 2
    railZ.splice(1, 0, mid - f / 2)
  }
  for (const z of railZ) {
    add('leaf', 'door', 'Dörrblad, liggande', leaf, railLen, 'imp', aabb(lx + f, lx + leafW - f, 0, T, z, z + f))
  }
  if (railLen >= 250) {
    // Snedsträva från nedre gångjärnssidan upp mot låssidan, så att dörren inte sätter sig.
    const z0 = railZ[0] + f
    const z1 = railZ[1]
    const len = Math.hypot(railLen, z1 - z0)
    add('leaf', 'door', 'Dörrblad, snedsträva', leaf, len, 'imp', {
      c: [lx + leafW / 2, T / 2, (z0 + z1) / 2],
      s: [len, T, f],
      rot: { axis: 'y', angle: -Math.atan2(z1 - z0, railLen) },
    })
  }

  // --- Liggande reglar (kortlingar) bakom nätskarvarna på fram- och baksida ---
  const nog = (wall: Wall, a: number, b: number, y0: number, y1: number, underside: number) => {
    if (b - a < 100) return
    for (const z of seamHeights(underside)) {
      add('nogging', wall, 'Kortling i vägg', frame, b - a, 'imp', aabb(a, b, y0, y1, z - T / 2, z + T / 2))
    }
  }
  for (const wl of walls) {
    for (const i of range(bays)) {
      let a = postX[i] + T / 2
      const b = postX[i + 1] - T / 2
      if (wl.wall === 'front' && i === 0) {
        if (doorPostX === null) continue
        a = doorPostX + T / 2
      }
      nog(wl.wall, a, b, wl.y0, wl.y1, wl.top - T)
    }
  }

  // --- Gavlar: syll, stolpar som kapas i takets lutning, kortlingar ---
  const sideBays = Math.max(1, Math.ceil((B - T) / SIDE_POST_CC - EPS))
  const sidePostY = range(sideBays - 1).map((j) => T / 2 + ((j + 1) * (B - T)) / sideBays)
  const gables = [
    { wall: 'left' as Wall, x0: 0, x1: w },
    { wall: 'right' as Wall, x0: L - w, x1: L },
  ]
  for (const g of gables) {
    add('sill', g.wall, 'Syll gavel', frame, B - 2 * w, 'imp', aabb(g.x0, g.x1, w, B - w, 0, T))
    for (const y of sidePostY) {
      // Kaplängden mäts på den höga kanten; toppen snedkapas efter takregeln.
      add('post', g.wall, 'Stolpe gavel (snedkapas upptill)', frame, zUnder(y - T / 2) - T, 'imp', aabb(g.x0, g.x1, y - T / 2, y + T / 2, T, zUnder(y)))
    }
    const edges = [w, ...sidePostY.flatMap((y) => [y - T / 2, y + T / 2]), B - w]
    for (let i = 0; i < edges.length; i += 2) {
      if (edges[i + 1] - edges[i] < 100) continue
      for (const z of seamHeights(zUnder(edges[i + 1]))) {
        add('nogging', g.wall, 'Kortling i vägg', frame, edges[i + 1] - edges[i], 'imp', aabb(g.x0, g.x1, edges[i], edges[i + 1], z - T / 2, z + T / 2))
      }
    }
  }

  // --- Tak: takreglar över varje stolppar, kortlingar över hammarbanden, bärläkt, vindskivor, plåt ---
  const h = choice.h
  // Regeln kapas vinkelrätt. Utsprånget mäts vågrätt till läktens ovankant fram och regelns underkant bak,
  // så regeln börjar s0 framför punkten där underkanten korsar utsprångslinjen. Då når träet under plåten
  // ända ut till utsprånget oavsett hur brant taket är.
  const s0 = -(h + BATTEN.t) * tan
  const rafterLen = Math.round((B + 2 * EAVE) / cos - s0)
  const rafterSec = { t: T, w: h }
  /** Punkt på taket: s mm längs takregeln från dess framände, d mm vinkelrätt ut från regelns underkant. */
  const onRoof = (x: number, s: number, d: number): Vec3 => [x, -EAVE + (s + s0) * cos + d * sin, zUnder(-EAVE) - (s + s0) * sin + d * cos]
  /** Läget längs regeln för något som ska hamna rakt över y, på avståndet d från underkanten. */
  const sAt = (y: number, d: number) => (y + EAVE - d * sin) / cos - s0
  const tilt = { axis: 'x' as const, angle: -th }
  for (const x of postX) {
    add('rafter', 'roof', 'Takregel', rafterSec, rafterLen, 'c24', { c: onRoof(x, rafterLen / 2, h / 2), s: [T, rafterLen, h], rot: tilt })
  }
  for (const wl of walls) {
    const y = (wl.y0 + wl.y1) / 2
    for (const i of range(bays)) {
      add('blocking', 'roof', 'Kortling mellan takreglar', rafterSec, postX[i + 1] - postX[i] - T, 'c24', aabb(postX[i] + T / 2, postX[i + 1] - T / 2, y - T / 2, y + T / 2, wl.top, wl.top + h))
    }
  }
  // Läktrader: en vid varje takfot, en över varje vägg och jämnt fördelat däremellan.
  const sFront = sAt(w / 2, h + BATTEN.t / 2)
  const sBack = sAt(B - w / 2, h + BATTEN.t / 2)
  const between = Math.max(1, Math.ceil((sBack - sFront) / BATTEN_CC - EPS))
  const rows = [BATTEN.w / 2, ...range(between + 1).map((i) => sFront + (i * (sBack - sFront)) / between), rafterLen - BATTEN.w / 2]
  for (const s of rows) {
    for (const [a, b] of splitRun(L, postX)) {
      add('batten', 'roof', 'Bärläkt', BATTEN, b - a, 'c24', { c: onRoof((a + b) / 2, s, h + BATTEN.t / 2), s: [b - a, BATTEN.w, BATTEN.t], rot: tilt })
    }
  }
  for (const x of [-FASCIA.t / 2, L + FASCIA.t / 2]) {
    add('fascia', 'roof', 'Vindskiva', FASCIA, rafterLen, 'imp', { c: onRoof(x, rafterLen / 2, h + BATTEN.t - FASCIA.w / 2), s: [FASCIA.t, rafterLen, FASCIA.w], rot: tilt })
  }

  const roofWidth = L + 2 * GABLE
  const slopeLength = rafterLen + 2 * DRIP
  const sheets = Math.ceil(roofWidth / ROOF.cover - EPS)
  let courses = 1
  let sheetLength = 0
  for (; ; courses++) {
    const need = (slopeLength + (courses - 1) * ROOF.endLap) / courses
    const fit = ROOF.lengths.find((l) => l >= need)
    if (fit) {
      sheetLength = fit
      break
    }
  }
  for (const i of range(sheets)) {
    const sw = roofWidth / sheets
    const x = -GABLE + (i + 0.5) * sw
    add('sheet', 'roof', 'Takplåt', { t: ROOF.thickness, w: ROOF.cover }, sheetLength, 'sheet', {
      c: onRoof(x, rafterLen / 2, h + BATTEN.t + ROOF.thickness / 2),
      s: [sw, slopeLength, ROOF.thickness],
      rot: tilt,
    })
  }

  // --- Nät: våder på 1 m som rullas ut längs väggen ---
  const runs: MeshRun[] = [
    { wall: 'front', length: L, courses: meshCourses(Hf) },
    { wall: 'back', length: L, courses: meshCourses(Hb) },
    { wall: 'left', length: B, courses: meshCourses(Hf) },
    { wall: 'right', length: B, courses: meshCourses(Hf) },
  ]
  const meshLength = runs.reduce((s, r) => s + r.length * r.courses, 0)
  const meshArea = (L * (Hf + Hb) + B * (Hf + Hb)) / 1e6

  const errors: string[] = []
  const notes: string[] = []
  if (Hb < LIMITS.minBack) {
    const how = Hb > 0 ? `Baksidan blir bara ${Math.round(Hb / 10)} cm hög.` : 'Baksidan blir för låg: taket lutar ända ner till marken.'
    errors.push(`${how} Öka höjden eller minska bredden eller taklutningen.`)
  }
  const snowSlides = input.slope >= SNOW_SLIDES_FROM
  // För låg baksida är grundfelet; då är takregelns mått ointressant.
  if (!choice.ok && !errors.length) {
    errors.push('Taket spänner för långt för den valda snömängden. Minska bredden.')
  }
  if (runs[0].courses * (MESH.width - MESH.overlap) - Hf > 600) {
    notes.push(`Översta nätvåden på framsidan blir en smal remsa. ${runs[0].courses - 1} m hög framsida utnyttjar nätrullens bredd bättre.`)
  }
  if (snowSlides) {
    notes.push('Snön glider av bakåt. Lämna minst en meter fritt bakom buren, ställ inget ömtåligt där och häng ingen ränna på baksidan.')
  }
  if (doorH < 1500) {
    notes.push('Buren är för låg att gå in i. Dörren blir en lucka; räkna med att nå in och städa på knä.')
  }

  return {
    input: { ...input, length: L, depth: B, height: Hf },
    frameW: w,
    hFront: Hf,
    hBack: Hb,
    fall,
    bays,
    cc,
    postX,
    sidePostY,
    rafter: { h, length: rafterLen, span, maxCc: choice.maxCc, ok: choice.ok, utilization: utilization(h, span, cc, input.snow, input.slope) },
    battenRows: rows.length,
    snowSlides,
    door: { x0: doorX0, width: doorW, height: doorH, leafW, leafH, header, hinges: leafH > 1500 ? 3 : 2, latches: leafH > 1200 ? 2 : 1 },
    roof: { width: roofWidth, slopeLength, area: (roofWidth * slopeLength) / 1e6, sheets, sheetLength, courses },
    mesh: { runs, length: meshLength, area: meshArea },
    skirt: input.skirt ? { length: 2 * (L + B) + 4 * SKIRT.width } : null,
    supports: 2 * (bays + 1) + 2 * sidePostY.length,
    parts,
    errors,
    notes,
  }
}

/** De åtta hörnen på en del, i världskoordinater. */
export function corners(box: Box): Vec3[] {
  const [sx, sy, sz] = box.s
  const a = box.rot?.angle ?? 0
  const ca = Math.cos(a)
  const sa = Math.sin(a)
  const out: Vec3[] = []
  for (const dx of [-0.5, 0.5]) {
    for (const dy of [-0.5, 0.5]) {
      for (const dz of [-0.5, 0.5]) {
        let [x, y, z] = [dx * sx, dy * sy, dz * sz]
        if (box.rot?.axis === 'x') [y, z] = [y * ca - z * sa, y * sa + z * ca]
        if (box.rot?.axis === 'y') [x, z] = [x * ca + z * sa, -x * sa + z * ca]
        out.push([box.c[0] + x, box.c[1] + y, box.c[2] + z])
      }
    }
  }
  return out
}
