import { Given, When, Then } from 'quickpickle'
import { expect } from 'vitest'
import { BATTEN, EAVE, GABLE, KERF, MAX_STOCK, MESH, ROOF, STOCK_LENGTHS, T, getAnimal, type AnimalId } from '../src/catalog'
import { buildPlan, corners, type Input, type Part, type Plan, type Wall } from '../src/plan/build'
import { cutList, shoppingList, type Shopping } from '../src/plan/buy'
import { frontView, planView, roofView, sideView } from '../src/draw/svg'

interface World {
  input: Input
  plan: Plan
  shopping: Shopping
}

const sum = (xs: number[]) => xs.reduce((s, x) => s + x, 0)
const span = (p: Part, axis: 0 | 1 | 2): [number, number] => {
  const cs = corners(p.box).map((c) => c[axis])
  return [Math.min(...cs), Math.max(...cs)]
}
const of = (w: World, ...kinds: Part['kind'][]) => w.plan.parts.filter((p) => kinds.includes(p.kind))
const posts = (w: World, wall: Wall) => w.plan.parts.filter((p) => p.kind === 'post' && p.wall === wall && p.name !== 'Dörrstolpe')
const drawings = { framsida: frontView, gavel: sideView, plan: planView, tak: roofView }

function start(w: World, animal: AnimalId, length: number, depth: number, height: number) {
  w.input = { animal, length, depth, height, slope: 8, snow: 2.5, skirt: getAnimal(animal).skirt }
}

Given('en bur som är {int} mm lång, {int} mm bred och {int} mm hög fram', (w: World, l: number, d: number, h: number) => start(w, 'kanin', l, d, h))
Given('en bur för {string} som är {int} mm lång, {int} mm bred och {int} mm hög fram', (w: World, a: string, l: number, d: number, h: number) =>
  start(w, a as AnimalId, l, d, h),
)
Given('taklutningen är {int} grader', (w: World, deg: number) => {
  w.input.slope = deg
})
Given('snözonen är {float}', (w: World, snow: number) => {
  w.input.snow = snow
})

When('förslaget räknas fram', (w: World) => {
  w.plan = buildPlan(w.input)
  w.shopping = shoppingList(w.plan)
})

// --- Stolpar ---

Then('har framsidan {int} fack', (w: World, bays: number) => {
  expect(posts(w, 'front')).toHaveLength(bays + 1)
  expect(w.plan.bays).toBe(bays)
})

Then('är alla fack lika breda', (w: World) => {
  const xs = posts(w, 'front').map((p) => p.box.c[0]).sort((a, b) => a - b)
  const gaps = xs.slice(1).map((x, i) => x - xs[i])
  for (const g of gaps) expect(g).toBeCloseTo(gaps[0], 6)
  // Yttersta stolparna står kant i kant med burens ändar.
  expect(xs[0] - T / 2).toBeCloseTo(0, 6)
  expect(xs[xs.length - 1] + T / 2).toBeCloseTo(w.plan.input.length, 6)
})

Then('är inget stolpavstånd över {int} mm', (w: World, max: number) => {
  for (const wall of ['front', 'back'] as Wall[]) {
    const xs = posts(w, wall).map((p) => p.box.c[0]).sort((a, b) => a - b)
    for (let i = 1; i < xs.length; i++) expect(xs[i] - xs[i - 1]).toBeLessThanOrEqual(max + 1e-6)
  }
})

Then('står det en stolpe under varje takregel på framsidan och på baksidan', (w: World) => {
  const rafters = of(w, 'rafter')
  expect(rafters.length).toBeGreaterThan(1)
  for (const r of rafters) {
    for (const wall of ['front', 'back'] as Wall[]) {
      expect(posts(w, wall).some((p) => Math.abs(p.box.c[0] - r.box.c[0]) < 0.01)).toBe(true)
    }
  }
})

Then('har varje gavel {int} stolpar mellan hörnen', (w: World, n: number) => {
  for (const wall of ['left', 'right'] as Wall[]) {
    const ys = posts(w, wall).map((p) => p.box.c[1]).sort((a, b) => a - b)
    expect(ys).toHaveLength(n)
    const all = [T / 2, ...ys, w.plan.input.depth - T / 2]
    for (let i = 1; i < all.length; i++) expect(all[i] - all[i - 1]).toBeLessThanOrEqual(1000 + 1e-6)
  }
})

// --- Tak ---

Then('täcker takplåten hela buren och sticker ut minst {int} mm fram och bak', (w: World, out: number) => {
  const sheets = of(w, 'sheet')
  expect(sheets.length).toBeGreaterThan(0)
  const x = [Math.min(...sheets.map((s) => span(s, 0)[0])), Math.max(...sheets.map((s) => span(s, 0)[1]))]
  const y = [Math.min(...sheets.map((s) => span(s, 1)[0])), Math.max(...sheets.map((s) => span(s, 1)[1]))]
  expect(x[0]).toBeLessThanOrEqual(-GABLE + 1e-6)
  expect(x[1]).toBeGreaterThanOrEqual(w.plan.input.length + GABLE - 1e-6)
  expect(y[0]).toBeLessThanOrEqual(-out)
  expect(y[1]).toBeGreaterThanOrEqual(w.plan.input.depth + out)
  // Plåten ligger över allt trä.
  const wood = w.plan.parts.filter((p) => p.material !== 'sheet')
  expect(Math.max(...sheets.map((s) => span(s, 2)[1]))).toBeGreaterThan(Math.max(...wood.map((p) => span(p, 2)[1])))
})

Then('räcker de köpta plåtarna till hela takytan', (w: World) => {
  const { roof } = w.plan
  const s = w.shopping.sheets
  expect(ROOF.lengths).toContain(s.length)
  expect(s.count).toBe(roof.sheets * roof.courses)
  expect(roof.sheets * s.cover).toBeGreaterThanOrEqual(roof.width)
  expect(roof.courses * s.length - (roof.courses - 1) * ROOF.endLap).toBeGreaterThanOrEqual(roof.slopeLength)
})

Then('är baksidan {int} mm lägre än framsidan', (w: World, fall: number) => {
  expect(w.plan.hFront - w.plan.hBack).toBe(fall)
  const top = (wall: Wall) => Math.max(...w.plan.parts.filter((p) => p.kind === 'plate' && p.wall === wall).map((p) => span(p, 2)[1]))
  expect(top('front') - top('back')).toBe(fall)
})

Then('lutar takreglarna {int} grader', (w: World, deg: number) => {
  for (const r of of(w, 'rafter')) {
    const [y0, y1] = span(r, 1)
    const cs = corners(r.box)
    // Ovankantens hörn i regelns båda ändar: höjdskillnad delat med vågrätt avstånd.
    const highest = (half: (y: number) => boolean) => cs.filter((c) => half(c[1])).sort((a, b) => b[2] - a[2])[0]
    const front = highest((y) => y < (y0 + y1) / 2)
    const back = highest((y) => y > (y0 + y1) / 2)
    expect((Math.atan2(front[2] - back[2], back[1] - front[1]) * 180) / Math.PI).toBeCloseTo(deg, 6)
    // Baksidan är den låga: regn och snö rinner av bakåt.
    expect(back[2]).toBeLessThan(front[2])
  }
})

Then('är takreglarna 45 × {int} med högst {int} mm mellan sig', (w: World, h: number, cc: number) => {
  const rafters = of(w, 'rafter')
  for (const r of rafters) expect([r.t, r.w]).toEqual([45, h])
  expect(w.plan.rafter.maxCc).toBe(cc)
  const xs = rafters.map((r) => r.box.c[0]).sort((a, b) => a - b)
  for (let i = 1; i < xs.length; i++) expect(xs[i] - xs[i - 1]).toBeLessThanOrEqual(cc + 1e-6)
})

Then('är ingen takregel överutnyttjad', (w: World) => {
  expect(w.plan.rafter.ok).toBe(true)
  expect(w.plan.rafter.utilization).toBeLessThanOrEqual(1)
  // Styvheten räknas på regelns verkliga längd mellan väggarna, alltså längs lutningen.
  const along = w.plan.rafter.span / Math.cos((w.input.slope * Math.PI) / 180)
  expect(w.plan.rafter.h).toBeGreaterThanOrEqual(along / 20)
  expect(w.plan.errors).toEqual([])
})

Then('räknar förslaget med att snön {string}', (w: World, what: string) => {
  const slides = what === 'glider av bakåt'
  expect(w.plan.snowSlides).toBe(slides)
  expect(w.plan.notes.some((n) => /Snön glider av bakåt/.test(n))).toBe(slides)
  // Bakåt är den låga sidan, bort från dörren.
  const top = (wall: Wall) => Math.max(...w.plan.parts.filter((p) => p.kind === 'plate' && p.wall === wall).map((p) => span(p, 2)[1]))
  expect(top('back')).toBeLessThan(top('front'))
  expect(w.plan.door.x0).toBeGreaterThan(0)
  expect(w.plan.parts.filter((p) => p.wall === 'door').every((p) => span(p, 1)[1] <= w.plan.frameW)).toBe(true)
})

Then('är takreglarna minst lika grova som vid {int} graders lutning', (w: World, deg: number) => {
  const flat = buildPlan({ ...w.input, slope: deg })
  expect(w.plan.rafter.h).toBeGreaterThanOrEqual(flat.rafter.h)
  expect(w.plan.rafter.maxCc).toBeLessThanOrEqual(flat.rafter.maxCc)
  for (const r of of(w, 'rafter')) expect(r.w).toBe(w.plan.rafter.h)
})

/** Läktradernas lägen längs taket, mätt från takregelns framände. */
function battenRows(w: World): number[] {
  const th = (w.input.slope * Math.PI) / 180
  const ys = [...new Set(of(w, 'batten').map((b) => Math.round(b.box.c[1] * 100) / 100))].sort((a, b) => a - b)
  return ys.map((y) => (y - ys[0]) / Math.cos(th))
}

Then('ligger bärläkten högst {int} mm isär längs taket', (w: World, max: number) => {
  const rows = battenRows(w)
  expect(rows.length).toBe(w.plan.battenRows)
  for (let i = 1; i < rows.length; i++) expect(rows[i] - rows[i - 1]).toBeLessThanOrEqual(max + 0.5)
})

Then('finns det en läktrad över varje vägg och vid varje takfot', (w: World) => {
  const ys = of(w, 'batten').map((b) => b.box.c[1])
  const near = (y: number) => ys.some((v) => Math.abs(v - y) <= 1)
  const fw = w.plan.frameW
  expect(near(fw / 2)).toBe(true)
  expect(near(w.plan.input.depth - fw / 2)).toBe(true)
  // Takfotsraderna ligger utanför väggarna, inom en läktbredd från utsprångets kant.
  expect(Math.min(...ys)).toBeLessThan(-EAVE + BATTEN.w)
  expect(Math.max(...ys)).toBeGreaterThan(w.plan.input.depth + EAVE - BATTEN.w)
})

Then('varnar förslaget för att baksidan blir för låg', (w: World) => {
  expect(w.plan.errors.join(' ')).toMatch(/Baksidan blir (bara|för låg)/)
})

// --- Nät ---

Then('går det åt {int} m nät före spill', (w: World, m: number) => {
  expect(w.plan.mesh.length).toBe(m * 1000)
})

Then('köps en nätrulle på {int} m', (w: World, m: number) => {
  expect(w.shopping.mesh.rolls).toEqual([m * 1000])
})

Then('har varje vägg {int} nätvåd', (w: World, n: number) => {
  expect(w.plan.mesh.runs.map((r) => r.courses)).toEqual([n, n, n, n])
})

Then('finns det inga kortlingar i väggarna', (w: World) => {
  expect(of(w, 'nogging')).toHaveLength(0)
})

Then('ligger det en regel bakom varje nätskarv i fram- och bakvägg', (w: World) => {
  const door = w.plan.door
  for (const run of w.plan.mesh.runs.filter((r) => r.wall === 'front' || r.wall === 'back')) {
    const uprights = w.plan.parts.filter((p) => p.kind === 'post' && p.wall === run.wall).map((p) => p.box.c[0]).sort((a, b) => a - b)
    const lying = w.plan.parts.filter((p) => p.wall === run.wall && (p.kind === 'nogging' || p.kind === 'plate' || p.kind === 'header'))
    for (let k = 1; k < run.courses; k++) {
      const seam: [number, number] = [k * (MESH.width - MESH.overlap), k * (MESH.width - MESH.overlap) + MESH.overlap]
      for (let i = 1; i < uprights.length; i++) {
        const mid = (uprights[i - 1] + uprights[i]) / 2
        // Dörröppningen har dörrbladets egna reglar.
        if (run.wall === 'front' && mid > door.x0 && mid < door.x0 + door.width) continue
        const behind = lying.some((p) => {
          const [x0, x1] = span(p, 0)
          const [z0, z1] = span(p, 2)
          return x0 <= mid && x1 >= mid && z0 <= seam[1] && z1 >= seam[0]
        })
        expect(behind, `skarv ${k} i ${run.wall}, fack ${i}`).toBe(true)
      }
    }
  }
})

Then('räcker de köpta nätrullarna', (w: World) => {
  const { mesh } = w.shopping
  for (const r of mesh.rolls) expect(MESH.rolls).toContain(r)
  expect(sum(mesh.rolls)).toBeGreaterThanOrEqual(w.plan.mesh.length * 1.05 - 1)
  // Väggytan ryms i det köpta nätet.
  expect((sum(mesh.rolls) * mesh.width) / 1e6).toBeGreaterThanOrEqual(w.plan.mesh.area)
})

Then('går det åt {int} m nät till grävskyddet', (w: World, m: number) => {
  expect(w.plan.skirt?.length).toBe(m * 1000)
})

Then('räcker de köpta rullarna till grävskyddet', (w: World) => {
  expect(sum(w.shopping.skirt!.rolls)).toBeGreaterThanOrEqual(w.plan.skirt!.length)
})

Then('finns inget grävskydd i inköpslistan', (w: World) => {
  expect(w.plan.skirt).toBeNull()
  expect(w.shopping.skirt).toBeNull()
  expect(w.shopping.hardware.some((h) => /grävskydd/i.test(h.article))).toBe(false)
})

Then('är nätet till väggarna av typen {string}', (w: World, type: string) => {
  expect(w.shopping.mesh.spec).toContain(type)
})

// --- Dörr ---

Then('är dörröppningen {int} mm bred och {int} mm hög', (w: World, width: number, height: number) => {
  expect(w.plan.door.width).toBe(width)
  expect(w.plan.door.height).toBe(height)
})

Then('finns det ett överstycke över dörren', (w: World) => {
  const [header] = of(w, 'header')
  expect(header).toBeDefined()
  expect(span(header, 2)[0]).toBe(T + w.plan.door.height)
})

Then('finns det inget överstycke över dörren', (w: World) => {
  expect(of(w, 'header')).toHaveLength(0)
})

Then('går dörrbladet fritt med {int} mm springa runt om', (w: World, gap: number) => {
  const leaf = of(w, 'leaf')
  const { door } = w.plan
  const x = [Math.min(...leaf.map((p) => span(p, 0)[0])), Math.max(...leaf.map((p) => span(p, 0)[1]))]
  const z = [Math.min(...leaf.map((p) => span(p, 2)[0])), Math.max(...leaf.map((p) => span(p, 2)[1]))]
  expect(x[0]).toBeCloseTo(door.x0 + gap, 3)
  expect(x[1]).toBeCloseTo(door.x0 + door.width - gap, 3)
  expect(z[0]).toBeCloseTo(T + gap, 3)
  expect(z[1]).toBeCloseTo(T + door.height - gap, 3)
})

Then('innehåller inköpslistan {int} gångjärn och {int} reglar', (w: World, hinges: number, latches: number) => {
  const qty = (re: RegExp) => w.shopping.hardware.find((h) => re.test(h.article))?.qty
  expect(qty(/^Gångjärn/)).toBe(hinges)
  expect(qty(/^Skjutregel/)).toBe(latches)
})

Then('är dörren lika bred som första facket', (w: World) => {
  expect(w.plan.door.width).toBeCloseTo(w.plan.postX[1] - w.plan.postX[0] - T, 6)
})

Then('finns det ingen separat dörrstolpe', (w: World) => {
  expect(w.plan.parts.some((p) => p.name === 'Dörrstolpe')).toBe(false)
})

Then('påpekar förslaget att buren är för låg att gå in i', (w: World) => {
  expect(w.plan.notes.join(' ')).toMatch(/för låg att gå in i/)
})

// --- Inköp ---

Then('är ingen kapbit längre än {int} mm', (w: World, max: number) => {
  expect(max).toBe(MAX_STOCK)
  for (const c of cutList(w.plan)) expect(c.length, c.name).toBeLessThanOrEqual(max)
})

Then('köps virket bara i längderna 3000, 3600, 4200, 4800 och 5400 mm', (w: World) => {
  expect(STOCK_LENGTHS).toEqual([3000, 3600, 4200, 4800, 5400])
  for (const t of w.shopping.timber) for (const b of t.boards) expect(STOCK_LENGTHS).toContain(b.stock)
})

Then('går varje kapbit i kaplistan att såga ur de köpta längderna', (w: World) => {
  const wanted = cutList(w.plan).flatMap((c) => Array<number>(c.count).fill(c.length))
  const sawn = w.shopping.timber.flatMap((t) => t.boards.flatMap((b) => b.pieces))
  expect([...sawn].sort((a, b) => a - b)).toEqual([...wanted].sort((a, b) => a - b))
  for (const t of w.shopping.timber) {
    for (const b of t.boards) {
      expect(sum(b.pieces) + KERF * (b.pieces.length - 1), t.article).toBeLessThanOrEqual(b.stock)
    }
    // Varje dimension köps för sig: bitarna i en grupp har samma tvärsnitt.
    expect(t.bought).toBeGreaterThanOrEqual(t.cut)
  }
})

Then('innehåller kaplistan varje trädel i ritningen', (w: World) => {
  const wood = w.plan.parts.filter((p) => p.material !== 'sheet')
  expect(sum(cutList(w.plan).map((c) => c.count))).toBe(wood.length)
  expect(sum(cutList(w.plan).map((c) => c.count * c.length))).toBe(sum(wood.map((p) => p.length)))
})

Then('är syllen på framsidan delad i {int} bitar', (w: World, n: number) => {
  const sills = w.plan.parts.filter((p) => p.kind === 'sill' && p.wall === 'front')
  expect(sills).toHaveLength(n)
  expect(sum(sills.map((s) => s.length))).toBe(w.plan.input.length)
})

Then('ligger skarven mitt för en stolpe', (w: World) => {
  const sills = w.plan.parts.filter((p) => p.kind === 'sill' && p.wall === 'front')
  const joint = span(sills[0], 0)[1]
  expect(posts(w, 'front').some((p) => Math.abs(p.box.c[0] - joint) < 0.01)).toBe(true)
})

Then('är hela stommen av tryckimpregnerad regel 45 × {int}', (w: World, width: number) => {
  const frame = of(w, 'sill', 'post', 'plate', 'nogging', 'header')
  for (const p of frame) {
    expect([p.t, p.w, p.material], p.name).toEqual([45, width, 'imp'])
  }
  expect(w.shopping.timber.filter((t) => t.material === 'imp' && t.t === 45 && t.w === width)).toHaveLength(1)
})

// --- Ritning ---

Then('står måttet {int} på ritningen {string}', (w: World, value: number, name: keyof typeof drawings) => {
  expect(drawings[name](w.plan)).toContain(`>${value}</text>`)
})

Then('står baksidans höjd på ritningen {string}', (w: World, name: keyof typeof drawings) => {
  expect(w.plan.hBack).toBeLessThan(w.plan.hFront)
  expect(drawings[name](w.plan)).toContain(`>${w.plan.hBack}</text>`)
})

Then('är alla delar i framväggen ritade på ritningen {string}', (w: World, name: keyof typeof drawings) => {
  const svg = drawings[name](w.plan)
  const drawn = (svg.match(/<polygon class="d-(wood|door)"/g) ?? []).length
  const expected = w.plan.parts.filter((p) => p.wall === 'front' || p.wall === 'door').length
  expect(drawn).toBe(expected)
  expect(svg).not.toMatch(/NaN|Infinity/)
})
