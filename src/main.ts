import { ANIMALS, LIMITS, MESH, SLOPE_MAX, SLOPE_MIN, SNOW_SLIDES_FROM, SNOW_ZONES, getAnimal, type AnimalId } from './catalog'
import { buildPlan, type Input, type Plan } from './plan/build'
import { cutList, describeLengths, shoppingList, type Shopping } from './plan/buy'
import { frontView, planView, roofView, sideView } from './draw/svg'
import { materialTips } from './tips'
import { Viewer } from './viewer'

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, text = '', cls = ''): HTMLElementTagNameMap[K] => {
  const e = document.createElement(tag)
  if (text) e.textContent = text
  if (cls) e.className = cls
  return e
}

interface ParamDef {
  key: string
  label: string
  unit: string
  min: number
  max: number
  step: number
  help?: string
  options?: { value: number; label: string }[]
}

const SIZE_PARAMS: ParamDef[] = [
  { key: 'length', label: 'Längd (framsidan)', unit: 'm', min: LIMITS.length.min / 1000, max: LIMITS.length.max / 1000, step: 0.1, help: 'Yttermått längs sidan med dörren.' },
  { key: 'depth', label: 'Bredd (djup)', unit: 'm', min: LIMITS.depth.min / 1000, max: LIMITS.depth.max / 1000, step: 0.1, help: 'Yttermått från framsida till baksida. Takreglarna spänner över det här måttet.' },
  { key: 'height', label: 'Höjd fram', unit: 'm', min: LIMITS.height.min / 1000, max: LIMITS.height.max / 1000, step: 0.05, help: 'Vägghöjd på den höga sidan. 2,0 m ger ståhöjd och precis två nätvåder.' },
]
const ROOF_PARAMS: ParamDef[] = [
  { key: 'slope', label: 'Taklutning', unit: '°', min: SLOPE_MIN, max: SLOPE_MAX, step: 1, help: `Vatten rinner av redan vid ${SLOPE_MIN}°. Från ungefär ${SNOW_SLIDES_FROM}° glider också snön av plåten av sig själv. Brantare tak gör baksidan lägre.` },
  { key: 'snow', label: 'Snö där du bor', unit: '', min: 0, max: 0, step: 1, options: SNOW_ZONES, help: 'Syd- och västkusten har oftast zon 1–1,5, större delen av Götaland och Svealand 2–2,5 och stora delar av Norrland 3 eller mer. Styr takreglarnas dimension och hur tätt stolparna står.' },
  {
    key: 'skirt',
    label: 'Grävskydd',
    unit: '',
    min: 0,
    max: 1,
    step: 1,
    options: [
      { value: 1, label: 'Nät på marken, 50 cm ut runt om' },
      { value: 0, label: 'Inget' },
    ],
  },
]

const state: { animal: AnimalId; values: Record<string, number> } = {
  animal: 'kanin',
  values: { length: 3, depth: 2, height: 2, slope: 8, snow: 2.5, skirt: 1 },
}
let plan: Plan
let shopping: Shopping

const viewer = new Viewer($('viewer'))
const fmt = (v: number, digits = 0) => v.toLocaleString('sv-SE', { minimumFractionDigits: digits, maximumFractionDigits: digits })
const metres = (mm: number, digits = 2) => `${fmt(mm / 1000, digits)} m`

function toInput(): Input {
  const v = state.values
  return { animal: state.animal, length: v.length * 1000, depth: v.depth * 1000, height: v.height * 1000, slope: v.slope, snow: v.snow, skirt: v.skirt === 1 }
}

function control(def: ParamDef, values: Record<string, number>, onChange: () => void): HTMLElement {
  const wrap = el('div', '', 'control')
  const id = `p-${def.key}`
  const label = el('label', def.label)
  label.htmlFor = id
  wrap.append(label)

  if (def.options) {
    const select = el('select')
    select.id = id
    for (const o of def.options) select.add(new Option(o.label, String(o.value)))
    select.value = String(values[def.key])
    select.addEventListener('change', () => {
      values[def.key] = Number(select.value)
      onChange()
    })
    wrap.append(select)
  } else {
    const digits = (String(def.step).split('.')[1] ?? '').length
    const number = el('input')
    number.type = 'number'
    number.id = id
    const range = el('input')
    range.type = 'range'
    range.setAttribute('aria-label', def.label)
    for (const input of [number, range]) {
      input.min = String(def.min)
      input.max = String(def.max)
      input.step = String(def.step)
      input.value = values[def.key].toFixed(digits)
    }
    const set = (raw: number, from: HTMLInputElement) => {
      if (!Number.isFinite(raw)) return
      const v = Math.min(def.max, Math.max(def.min, raw))
      values[def.key] = v
      if (from !== number) number.value = v.toFixed(digits)
      if (from !== range) range.value = String(v)
      onChange()
    }
    number.addEventListener('input', () => set(number.valueAsNumber, number))
    number.addEventListener('change', () => (number.value = values[def.key].toFixed(digits)))
    range.addEventListener('input', () => set(range.valueAsNumber, range))
    const value = el('span', '', 'value')
    value.append(number, def.unit)
    label.append(value)
    wrap.append(range)
  }
  if (def.help) wrap.append(el('small', def.help))
  return wrap
}

function renderControls() {
  const animal = getAnimal(state.animal)
  $('animal-name').textContent = `Bur för ${animal.name.toLowerCase()}`
  $('animal-blurb').textContent = animal.why
  $('size-controls').replaceChildren(...SIZE_PARAMS.map((d) => control(d, state.values, update)))
  $('roof-controls').replaceChildren(...ROOF_PARAMS.map((d) => control(d, state.values, update)))
  for (const card of document.querySelectorAll<HTMLElement>('.model-card')) {
    card.setAttribute('aria-pressed', String(card.dataset.id === animal.id))
  }
}

function renderSummary() {
  const p = plan
  const rows: [string, string][] = [
    ['Yttermått', `${metres(p.input.length, 1)} × ${metres(p.input.depth, 1)}, golvyta ${fmt((p.input.length * p.input.depth) / 1e6, 1)} m²`],
    ['Höjd', `${metres(p.hFront)} fram, ${metres(p.hBack)} bak`],
    ['Stomme', `Regel 45 × ${p.frameW}, stolpar c/c ${p.postX[1] - p.postX[0] < p.cc - 1 || p.postX[p.bays] - p.postX[p.bays - 1] < p.cc - 1 ? 'högst ' : ''}${fmt(p.cc)} mm`],
    ['Takreglar', `${p.postX.length} st 45 × ${p.rafter.h}, ${metres(p.rafter.length)} långa`],
    ['Lutning', `${fmt(p.input.slope)}° bakåt: vatten rinner av, snön ${p.snowSlides ? 'glider av' : 'ligger kvar'}`],
    ['Tak', `${p.roof.sheets * p.roof.courses} plåtar à ${metres(p.roof.sheetLength, 1)}, ${fmt(p.roof.area, 1)} m²`],
    ['Nät', `${fmt(shopping.mesh.need / 1000, 1)} m av ${MESH.width / 1000} m bred rulle`],
    ['Dörr', `${fmt(p.door.width)} × ${fmt(p.door.height)} mm`],
  ]
  const summary = $('summary')
  summary.replaceChildren()
  for (const [k, v] of rows) summary.append(el('dt', k), el('dd', v))

  const fit = $('fit')
  if (p.errors.length) {
    fit.className = 'fit bad'
    fit.textContent = `✗ ${p.errors.join(' ')}`
  } else {
    fit.className = 'fit ok'
    fit.textContent = `✓ Takreglarna utnyttjas till ${fmt(p.rafter.utilization * 100)} % vid snözon ${fmt(p.input.snow, 1)}${p.snowSlides ? ', räknat som om snön låg kvar' : ''}.`
  }
  $('notes').replaceChildren(...p.notes.map((n) => el('li', n)))
}

function renderDrawings() {
  const p = plan
  const views: [string, string, string][] = [
    ['Framsida', `${p.bays} fack mellan stolparna, dörr i första facket`, frontView(p)],
    ['Gavel', `Höjdskillnad ${fmt(p.fall)} mm mellan fram- och baksida`, sideView(p)],
    ['Plan', 'Syll, stolpar och plattor under varje stolpe', planView(p)],
    ['Takplan', `${p.postX.length} takreglar, ${p.battenRows} rader bärläkt`, roofView(p)],
  ]
  $('drawings').replaceChildren(
    ...views.map(([title, sub, svg]) => {
      const fig = el('figure', '', 'drawing')
      const cap = el('figcaption', title)
      cap.append(el('small', sub))
      const body = el('div')
      body.innerHTML = svg
      fig.append(cap, body)
      return fig
    }),
  )
}

function row(cells: (string | [string, string])[], classes: string[] = []): HTMLTableRowElement {
  const tr = el('tr')
  cells.forEach((c, i) => {
    const td = el('td', '', classes[i] ?? '')
    if (Array.isArray(c)) {
      td.append(c[0])
      if (c[1]) td.append(el('small', c[1]))
    } else td.textContent = c
    tr.append(td)
  })
  return tr
}

function groupRow(title: string, span: number): HTMLTableRowElement {
  const tr = el('tr', '', 'group')
  const th = el('th', title)
  th.colSpan = span
  th.scope = 'colgroup'
  tr.append(th)
  return tr
}

function head(labels: string[], classes: string[] = []): HTMLTableSectionElement {
  const thead = el('thead')
  const tr = el('tr')
  labels.forEach((l, i) => {
    const th = el('th', l, classes[i] ?? '')
    th.scope = 'col'
    tr.append(th)
  })
  thead.append(tr)
  return thead
}

function renderLists() {
  const s = shopping
  const buy = el('tbody')
  const cls = ['', 'qty']
  buy.append(groupRow('Virke', 2))
  for (const t of s.timber) {
    const spill = Math.round((1 - t.cut / t.bought) * 100)
    buy.append(row([[t.article, `${fmt(t.cut / 1000, 1)} m går åt, ${fmt(t.bought / 1000, 1)} m köps (${spill} % spill)`], describeLengths(t.boards.map((b) => b.stock))], cls))
  }
  buy.append(groupRow('Nät', 2))
  buy.append(row([[`${s.mesh.spec}, ${s.mesh.width / 1000} m bred`, `Behov ${fmt(s.mesh.need / 1000, 1)} m med spill`], describeLengths(s.mesh.rolls)], cls))
  if (s.skirt) buy.append(row([[`${s.skirt.spec}, ${fmt(s.skirt.width / 1000, 1)} m bred`, `Behov ${fmt(s.skirt.need / 1000, 1)} m runt hela buren`], describeLengths(s.skirt.rolls)], cls))
  buy.append(groupRow('Tak', 2))
  buy.append(row([[s.sheets.name, `Täckande bredd ${s.sheets.cover} mm. Takyta ${fmt(plan.roof.area, 1)} m².`], `${s.sheets.count} st ${fmt(s.sheets.length / 1000, 1)} m`], cls))
  buy.append(groupRow('Skruv, beslag och grund', 2))
  for (const h of s.hardware) buy.append(row([[h.article, h.note], `${fmt(h.qty)} ${h.unit}`], cls))
  $('buy').replaceChildren(head(['Vad', 'Antal']), buy)

  const cut = el('tbody')
  for (const c of cutList(plan)) cut.append(row([c.name, `${c.t} × ${c.w}`, fmt(c.length), String(c.count)], ['', 'num', 'num', 'num']))
  $('cut').replaceChildren(head(['Del', 'Dimension', 'Längd (mm)', 'Antal'], ['', 'num', 'num', 'num']), cut)

  $('scheme').replaceChildren(
    ...s.timber.flatMap((t) => {
      const list = el('ul')
      for (const b of t.boards) {
        const rest = b.stock - b.pieces.reduce((sum, l) => sum + l, 0)
        list.append(el('li', `${fmt(b.stock / 1000, 1)} m: ${b.pieces.map((l) => fmt(l)).join(' + ')} (rest ${fmt(rest)} mm)`))
      }
      return [el('h4', t.article), list]
    }),
  )
}

function renderTips() {
  $('tips').replaceChildren(
    ...materialTips(plan).map((t) => {
      const card = el('article', '', 'tip')
      const list = el('ul')
      for (const item of t.items) list.append(el('li', item))
      card.append(el('h3', t.title), el('p', t.tag, 'tag'), list)
      return card
    }),
  )
}

function update() {
  const next = buildPlan(toInput())
  const stale = next.errors.length > 0
  for (const s of document.querySelectorAll('.stage, .sheet')) s.classList.toggle('stale', stale)
  if (stale && plan) {
    // Måtten går inte att bygga: visa varför och låt det senaste fungerande förslaget stå kvar, nedtonat.
    const fit = $('fit')
    fit.className = 'fit bad'
    fit.textContent = `✗ ${next.errors.join(' ')} Ritningen och listorna visar det senaste förslaget som gick att bygga.`
    $('notes').replaceChildren()
    return
  }
  plan = next
  shopping = shoppingList(plan)
  viewer.show(plan)
  renderSummary()
  renderDrawings()
  renderLists()
  renderTips()
}

$('animals').replaceChildren(
  ...ANIMALS.map((a) => {
    const card = el('button', '', 'model-card')
    card.type = 'button'
    card.dataset.id = a.id
    card.append(el('span', a.name), el('small', a.mesh.split(',').slice(0, 2).join(',')))
    card.addEventListener('click', () => {
      state.animal = a.id
      state.values.skirt = a.skirt ? 1 : 0
      renderControls()
      update()
    })
    return card
  }),
)
$<HTMLInputElement>('show-roof').addEventListener('change', (e) => viewer.setRoofVisible((e.target as HTMLInputElement).checked))

renderControls()
update()

// Används vid test i webbläsaren för att läsa av exakt det sidan visar.
Object.assign(window, { djurbur: { state, plan: () => plan, shopping: () => shopping } })
