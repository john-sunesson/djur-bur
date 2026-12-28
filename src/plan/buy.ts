import { KERF, MESH, ROOF, SKIRT, STOCK_LENGTHS, getAnimal } from '../catalog'
import type { Material, Part, Plan } from './build'

export interface CutRow {
  name: string
  t: number
  w: number
  material: Material
  length: number
  count: number
}

/** Kaplista: alla trädelar, hopslagna per benämning, dimension och längd. */
export function cutList(plan: Plan): CutRow[] {
  const rows = new Map<string, CutRow>()
  for (const p of plan.parts) {
    if (p.material === 'sheet') continue
    const key = `${p.name}|${p.t}x${p.w}|${p.material}|${p.length}`
    const row = rows.get(key)
    if (row) row.count++
    else rows.set(key, { name: p.name, t: p.t, w: p.w, material: p.material, length: p.length, count: 1 })
  }
  return [...rows.values()]
}

export interface Board {
  /** Köpt längd. */
  stock: number
  /** Bitarna som kapas ur den. */
  pieces: number[]
}

const used = (pieces: number[]) => pieces.reduce((s, l) => s + l, 0) + KERF * Math.max(0, pieces.length - 1)

function packInto(lengths: number[], cap: number, stock: number[]): Board[] {
  const bins: number[][] = []
  for (const len of lengths) {
    const bin = bins.find((b) => used([...b, len]) <= cap)
    if (bin) bin.push(len)
    else bins.push([len])
  }
  return bins.map((pieces) => ({ stock: stock.find((s) => s >= used(pieces))!, pieces }))
}

/**
 * Fördelar kapbitar på hela köplängder. Prövar varje köplängd som största tillåtna
 * och väljer den fördelning som ger minst inköpt virke (vid lika: färst antal).
 */
export function packStock(lengths: number[], stock: number[] = STOCK_LENGTHS): Board[] {
  const sorted = [...lengths].sort((a, b) => b - a)
  if (!sorted.length) return []
  if (sorted[0] > stock[stock.length - 1]) throw new Error(`Kapbit på ${sorted[0]} mm är längre än längsta köplängd`)
  let best: Board[] | null = null
  const total = (bs: Board[]) => bs.reduce((s, b) => s + b.stock, 0)
  for (const cap of stock) {
    if (cap < sorted[0]) continue
    const boards = packInto(sorted, cap, stock)
    if (!best || total(boards) < total(best) || (total(boards) === total(best) && boards.length < best.length)) best = boards
  }
  return best!
}

export interface TimberBuy {
  article: string
  t: number
  w: number
  material: Material
  boards: Board[]
  /** Summa kapbitar, mm. */
  cut: number
  /** Summa inköpt, mm. */
  bought: number
}

function article(p: Pick<Part, 't' | 'w' | 'material' | 'kind'>): string {
  const dim = `${p.t} × ${p.w}`
  if (p.kind === 'fascia') return `Bräda ${dim} tryckimpregnerad (vindskivor)`
  if (p.material === 'imp') return `Regel ${dim} tryckimpregnerad NTR AB`
  return `Regel ${dim} konstruktionsvirke C24`
}

export interface RollBuy {
  spec: string
  width: number
  /** Behov i mm inklusive spill. */
  need: number
  rolls: number[]
}

/** Minsta sammanlagda rullängd som räcker; vid lika väljs färst rullar. */
export function pickRolls(need: number, sizes: number[]): number[] {
  const big = sizes[sizes.length - 1]
  let best: number[] | null = null
  const sum = (r: number[]) => r.reduce((s, l) => s + l, 0)
  const search = (i: number, picked: number[]) => {
    if (sum(picked) >= need) {
      if (!best || sum(picked) < sum(best) || (sum(picked) === sum(best) && picked.length < best.length)) best = picked
      return
    }
    if (i < 0) return
    const max = Math.ceil((need - sum(picked)) / sizes[i])
    for (let n = max; n >= 0; n--) search(i - 1, [...picked, ...Array<number>(n).fill(sizes[i])])
  }
  search(sizes.length - 1, [])
  return best ?? [big]
}

export interface Hardware {
  article: string
  qty: number
  unit: string
  note: string
}

export interface Shopping {
  timber: TimberBuy[]
  mesh: RollBuy
  skirt: RollBuy | null
  sheets: { name: string; count: number; length: number; cover: number }
  hardware: Hardware[]
}

const upTo = (n: number, pack: number) => Math.ceil(n / pack) * pack

export function shoppingList(plan: Plan): Shopping {
  const groups = new Map<string, { sample: Part; lengths: number[] }>()
  for (const p of plan.parts) {
    if (p.material === 'sheet') continue
    const name = article(p)
    const g = groups.get(name)
    if (g) g.lengths.push(p.length)
    else groups.set(name, { sample: p, lengths: [p.length] })
  }
  const timber: TimberBuy[] = [...groups.entries()].map(([name, g]) => {
    const boards = packStock(g.lengths)
    return {
      article: name,
      t: g.sample.t,
      w: g.sample.w,
      material: g.sample.material,
      boards,
      cut: g.lengths.reduce((s, l) => s + l, 0),
      bought: boards.reduce((s, b) => s + b.stock, 0),
    }
  })

  const animal = getAnimal(plan.input.animal)
  const meshNeed = Math.ceil(plan.mesh.length * 1.05)
  const mesh: RollBuy = { spec: animal.mesh, width: MESH.width, need: meshNeed, rolls: pickRolls(meshNeed, MESH.rolls) }
  const skirt: RollBuy | null = plan.skirt
    ? { spec: 'Svetsat nät 19 × 19 mm, varmförzinkat (grävskydd)', width: SKIRT.width, need: plan.skirt.length, rolls: pickRolls(plan.skirt.length, SKIRT.rolls) }
    : null

  const count = (...kinds: Part['kind'][]) => plan.parts.filter((p) => kinds.includes(p.kind)).length
  const rafters = count('rafter')
  const hardware: Hardware[] = [
    {
      article: 'Träskruv för utomhusbruk 5 × 90 mm (C4 eller rostfri)',
      qty: upTo(4 * count('post', 'nogging', 'header', 'blocking', 'leaf') + 2 * plan.battenRows * rafters + 8 * count('sill', 'plate'), 100),
      unit: 'st',
      note: 'Stomme, kortlingar, dörrblad och bärläkt. Köp storpack.',
    },
    { article: 'Vinkelbeslag 90 × 90 mm, varmförzinkat', qty: 4 * rafters, unit: 'st', note: 'Två i varje ände av varje takregel, mot hammarbandet.' },
    { article: 'Ankarskruv 5 × 40 mm', qty: upTo(4 * rafters * 8, 50), unit: 'st', note: 'Till vinkelbeslagen.' },
    { article: 'Träskruv för utomhusbruk 4,5 × 50 mm', qty: upTo(2 * 2 * plan.battenRows + 20, 50), unit: 'st', note: 'Vindskivor och gångjärn.' },
    {
      article: 'Takskruv med tätningsbricka, för plåt mot trä',
      qty: upTo(plan.roof.area * 8, 50),
      unit: 'st',
      note: 'Cirka 8 per m², i vågdalen ner i varje bärläkt.',
    },
    { article: 'Profiltätning eller nätremsa vid takfot', qty: Math.ceil((2 * plan.roof.width) / 1000), unit: 'm', note: 'Stänger vågornas öppningar fram och bak för mård, mink och fåglar.' },
    { article: 'Krampor (märlor) 25 mm, varmförzinkade', qty: upTo(plan.mesh.area * 30, 100), unit: 'st', note: 'En var tionde centimeter längs alla reglar nätet ligger mot.' },
    { article: 'Gångjärn för utomhusbruk (T-gångjärn eller lagårdsgångjärn)', qty: plan.door.hinges, unit: 'st', note: '' },
    { article: 'Skjutregel eller hasp som går att låsa med karbinhake', qty: plan.door.latches, unit: 'st', note: plan.door.latches > 1 ? 'En uppe och en nere så att dörren inte går att bända i hörnen.' : '' },
    { article: 'Hålband, rulle 10 m', qty: 1, unit: 'st', note: 'Spänns diagonalt på insidan av två väggar som vindstag.' },
    { article: 'Betongplatta eller marksten, ca 35 × 35 cm', qty: plan.supports, unit: 'st', note: 'Under syllen vid varje stolpe, på avjämnat grus. Begagnade duger gott.' },
  ]
  if (plan.skirt) {
    hardware.push({ article: 'Markspik eller jordankare till grävskyddet', qty: Math.ceil(plan.skirt.length / 500), unit: 'st', note: 'En varannan halvmeter längs ytterkanten.' })
  }

  return {
    timber,
    mesh,
    skirt,
    sheets: { name: ROOF.name, count: plan.roof.sheets * plan.roof.courses, length: plan.roof.sheetLength, cover: ROOF.cover },
    hardware,
  }
}

/** "3 st 4,2 m + 2 st 3,0 m" */
export function describeLengths(lengths: number[]): string {
  const counts = new Map<number, number>()
  for (const l of lengths) counts.set(l, (counts.get(l) ?? 0) + 1)
  return [...counts.entries()]
    .sort((a, b) => b[0] - a[0])
    .map(([l, n]) => `${n} st ${(l / 1000).toLocaleString('sv-SE', { minimumFractionDigits: 1 })} m`)
    .join(' + ')
}
