import { POST_CC_STEPS, RAFTER_HEIGHTS, T } from '../catalog'

// Tumregel för takreglar under snö. Fritt upplagd balk med jämnt utbredd last:
// dimensionerande last = 0,83 · (1,2 · egentyngd / cos(lutning) + 1,5 · 0,8 · snözon)  [kN/m²]
// räknat per vågrät kvadratmeter (säkerhetsklass 1, formfaktor 0,8), virke C24 med
// f_md = 24 · 0,8 / 1,3 MPa. Dessutom ska regelns höjd vara minst en tjugondel av dess
// längd mellan väggarna, mätt längs lutningen, så att taket inte sviktar.
// Snön räknas fullt ut även på branta tak: normen tillåter mindre snö över 30°, men bara
// om snön verkligen kan glida av, och det ska inte bärförmågan hänga på.
// Det här är en uppskattning, inte en konstruktionshandling.

const SELF_WEIGHT = 0.25
const F_MD = (24 * 0.8) / 1.3

const cosDeg = (deg: number) => Math.cos((deg * Math.PI) / 180)

/** Dimensionerande last i kN per vågrät m². Takets egentyngd växer med lutningen, snön gör det inte. */
export function designLoad(snow: number, slope = 0): number {
  return 0.83 * ((1.2 * SELF_WEIGHT) / cosDeg(slope) + 1.5 * 0.8 * snow)
}

/** Utnyttjandegrad i böjning (1 = fullt utnyttjad). Vågrät spännvidd och c/c i mm, snö i kN/m², lutning i grader. */
export function utilization(h: number, span: number, cc: number, snow: number, slope = 0): number {
  const moment = (designLoad(snow, slope) * (cc / 1000) * (span / 1000) ** 2) / 8 // kNm
  const section = (T * h * h) / 6 // mm³
  return (moment * 1e6) / (F_MD * section)
}

export function rafterHolds(h: number, span: number, cc: number, snow: number, slope = 0): boolean {
  return utilization(h, span, cc, snow, slope) <= 1 && h >= span / cosDeg(slope) / 20
}

export interface RafterChoice {
  h: number
  /** Största tillåtna c/c mellan takreglarna (och därmed mellan stolparna). */
  maxCc: number
  ok: boolean
}

/**
 * Väljer glesast möjliga stolpavstånd och därefter klenaste takregel som håller.
 * Färre stolpar är billigare och enklare än en klenare regel.
 */
export function chooseRafter(span: number, snow: number, slope = 0): RafterChoice {
  for (const maxCc of POST_CC_STEPS) {
    for (const h of RAFTER_HEIGHTS) {
      if (rafterHolds(h, span, maxCc, snow, slope)) return { h, maxCc, ok: true }
    }
  }
  return { h: RAFTER_HEIGHTS[RAFTER_HEIGHTS.length - 1], maxCc: POST_CC_STEPS[POST_CC_STEPS.length - 1], ok: false }
}
