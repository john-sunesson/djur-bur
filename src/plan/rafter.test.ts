import { describe, expect, it } from 'vitest'
import { chooseRafter, designLoad, rafterHolds, utilization } from './rafter'
import { meshCourses, seamHeights } from './build'
import { packStock, pickRolls } from './buy'

describe('takregel', () => {
  it('räknar dimensionerande last ur snözonen', () => {
    expect(designLoad(2.5)).toBeCloseTo(2.739, 3)
    expect(designLoad(0)).toBeCloseTo(0.249, 3)
  })

  it('utnyttjandet växer med kvadraten på spännvidden och linjärt med c/c', () => {
    const base = utilization(145, 2000, 1000, 2.5)
    expect(utilization(145, 4000, 1000, 2.5)).toBeCloseTo(base * 4, 6)
    expect(utilization(145, 2000, 500, 2.5)).toBeCloseTo(base / 2, 6)
  })

  it('kräver minst spännvidd / 20 i höjd även när hållfastheten räcker', () => {
    expect(utilization(95, 1905, 1000, 1.5)).toBeLessThan(1)
    expect(rafterHolds(95, 1905, 1000, 1.5)).toBe(false)
    expect(rafterHolds(95, 1900, 1000, 1.5)).toBe(true)
  })

  it('ett brantare tak ger längre regel mellan väggarna och kräver därför högre regel', () => {
    expect(rafterHolds(95, 1800, 1000, 1.5, 0)).toBe(true)
    expect(rafterHolds(95, 1800, 1000, 1.5, 15)).toBe(true)
    expect(rafterHolds(95, 1800, 1000, 1.5, 30)).toBe(false)
    expect(chooseRafter(1905, 2.5, 8).h).toBe(120)
    expect(chooseRafter(1905, 2.5, 40).h).toBe(145)
  })

  it('snölasten minskas inte för att taket är brant, och egentyngden ökar', () => {
    expect(designLoad(2.5, 45)).toBeGreaterThan(designLoad(2.5, 0))
    expect(designLoad(2.5, 45) - designLoad(2.5, 0)).toBeCloseTo(0.83 * 1.2 * 0.25 * (Math.SQRT2 - 1), 6)
  })

  it('väljer hellre gles stolpsättning med grövre regel än tät med klen', () => {
    expect(chooseRafter(2905, 2.5)).toEqual({ h: 170, maxCc: 1000, ok: true })
  })

  it('säger ifrån när ingen dimension räcker', () => {
    expect(chooseRafter(8000, 3.5).ok).toBe(false)
  })
})

describe('nätvåder', () => {
  it('en våd upp till drygt en meter, sedan en till per 975 mm', () => {
    expect(meshCourses(600)).toBe(1)
    expect(meshCourses(1030)).toBe(1)
    expect(meshCourses(1031)).toBe(2)
    expect(meshCourses(2000)).toBe(2)
    expect(meshCourses(2006)).toBe(3)
  })

  it('skarven på 975 mm får en regel, men inte om hammarbandet redan ligger där', () => {
    expect(seamHeights(1955)).toEqual([987.5])
    expect(seamHeights(955)).toEqual([])
    // Strax under hammarbandet: regeln trycks ner så att den ryms.
    expect(seamHeights(990)).toEqual([967.5])
  })
})

describe('köplängder', () => {
  it('lägger ihop bitar med sågspår och väljer kortaste längd som räcker', () => {
    const boards = packStock([1500, 1500, 1500, 1500])
    expect(boards.map((b) => b.stock).sort()).toEqual([3600, 3600])
  })

  it('en bit på exakt köplängden behöver inget sågspår', () => {
    expect(packStock([5400])).toEqual([{ stock: 5400, pieces: [5400] }])
  })

  it('vägrar bitar som är längre än längsta köplängd', () => {
    expect(() => packStock([5401])).toThrow()
  })

  it('väljer minsta sammanlagda rullängd och färst rullar vid lika', () => {
    expect(pickRolls(21000, [5000, 10000, 25000])).toEqual([25000])
    expect(pickRolls(12000, [5000, 10000, 25000]).sort((a, b) => a - b)).toEqual([5000, 10000])
    expect(pickRolls(4000, [5000, 10000, 25000])).toEqual([5000])
  })
})
