import { describe, expect, it } from 'vitest'
import { LIMITS, MAX_STOCK, SLOPE_MAX, SLOPE_MIN, SNOW_ZONES } from '../catalog'
import { buildPlan } from './build'
import { cutList, shoppingList } from './buy'
import { frontView, planView, roofView, sideView } from '../draw/svg'

describe('hela måttintervallet', () => {
  it('ger alltid ett förslag med tak, dörr, ritning och inköpslista', () => {
    let plans = 0
    for (let length = LIMITS.length.min; length <= LIMITS.length.max; length += 700) {
      for (let depth = LIMITS.depth.min; depth <= LIMITS.depth.max; depth += 650) {
        for (let height = LIMITS.height.min; height <= LIMITS.height.max; height += 450) {
          for (const slope of [SLOPE_MIN, 11, 20, 30, 38, SLOPE_MAX]) {
            for (const { value: snow } of SNOW_ZONES) {
              const plan = buildPlan({ animal: 'hons', length, depth, height, slope, snow, skirt: true })
              plans++
              // Enda skälet att säga nej är att baksidan blir för låg.
              if (plan.hBack >= LIMITS.minBack) {
                expect(plan.errors).toEqual([])
                expect(plan.rafter.ok).toBe(true)
                expect(plan.rafter.utilization).toBeLessThanOrEqual(1)
              } else expect(plan.errors).toHaveLength(1)
              expect(plan.parts.some((p) => p.kind === 'sheet')).toBe(true)
              expect(plan.parts.some((p) => p.kind === 'leaf')).toBe(true)
              // Ett förslag med fel visas aldrig på sidan; den behåller det senaste som gick att bygga.
              if (plan.errors.length) continue
              expect(plan.door.width).toBeGreaterThanOrEqual(600)
              for (const p of plan.parts) {
                expect(p.length).toBeGreaterThan(0)
                if (p.material !== 'sheet') expect(p.length).toBeLessThanOrEqual(MAX_STOCK)
              }
              const shopping = shoppingList(plan)
              expect(shopping.timber.length).toBeGreaterThan(2)
              expect(cutList(plan).length).toBeGreaterThan(5)
              for (const svg of [frontView(plan), sideView(plan), planView(plan), roofView(plan)]) {
                expect(svg).not.toMatch(/NaN|Infinity|undefined/)
              }
            }
          }
        }
      }
    }
    expect(plans).toBeGreaterThan(1000)
  })
})
