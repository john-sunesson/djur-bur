import { POST_CC_STEPS, RAFTER_HEIGHTS, T } from '../catalog'

// Tumregel för takreglar under snö. Fritt upplagd balk med jämnt utbredd last:
// dimensionerande last = 0,83 · (1,2 · egentyngd + 1,5 · 0,8 · snözon)  [kN/m²]
// (säkerhetsklass 1, formfaktor 0,8 för låglutande tak), virke C24 med
// f_md = 24 · 0,8 / 1,3 MPa. Dessutom ska regelns höjd vara minst spännvidd / 20
// så att taket inte sviktar. Det här är en uppskattning, inte en konstruktionshandling.

const SELF_WEIGHT = 0.25
const F_MD = (24 * 0.8) / 1.3

/** Dimensionerande last på takytan i kN/m². */
export function designLoad(snow: number): number {
  return 0.83 * (1.2 * SELF_WEIGHT + 1.5 * 0.8 * snow)
}

/** Utnyttjandegrad i böjning (1 = fullt utnyttjad). Mått i mm, snö i kN/m². */
export function utilization(h: number, span: number, cc: number, snow: number): number {
  const moment = (designLoad(snow) * (cc / 1000) * (span / 1000) ** 2) / 8 // kNm
  const section = (T * h * h) / 6 // mm³
  return (moment * 1e6) / (F_MD * section)
}

export function rafterHolds(h: number, span: number, cc: number, snow: number): boolean {
  return utilization(h, span, cc, snow) <= 1 && h >= span / 20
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
export function chooseRafter(span: number, snow: number): RafterChoice {
  for (const maxCc of POST_CC_STEPS) {
    for (const h of RAFTER_HEIGHTS) {
      if (rafterHolds(h, span, maxCc, snow)) return { h, maxCc, ok: true }
    }
  }
  return { h: RAFTER_HEIGHTS[RAFTER_HEIGHTS.length - 1], maxCc: POST_CC_STEPS[POST_CC_STEPS.length - 1], ok: false }
}
