// Allt som går att köpa och alla fasta byggmått, samlat på ett ställe. Mått i mm.
// Köpmåtten är kontrollerade mot svenska bygghandlares sortiment i december 2026
// (reglar 3,0–5,4 m, svetsat nät 1 m × 5/10/25 m, takplåt i halvmeterslängder).

/** Regelns tjocklek. Alla reglar i bygget är 45 mm tjocka. */
export const T = 45

/** Längder som reglar och brädor normalt lagerförs i. */
export const STOCK_LENGTHS = [3000, 3600, 4200, 4800, 5400]
export const MAX_STOCK = STOCK_LENGTHS[STOCK_LENGTHS.length - 1]
/** Sågspår per kap. */
export const KERF = 4

/** Stommens regelbredd: låga burar klarar sig med 45×70, ståhöjd får 45×95. */
export const FRAME_LOW = 70
export const FRAME_HIGH = 95
export const FRAME_HIGH_FROM = 1400

/** Takreglarnas höjder (45 mm tjocka, K-virke C24). */
export const RAFTER_HEIGHTS = [70, 95, 120, 145, 170, 195, 220]
/** Största c/c mellan stolpar/takreglar. Prövas i tur och ordning tills takregeln håller. */
export const POST_CC_STEPS = [1000, 750, 600]
export const SIDE_POST_CC = 1000

/** Takutsprång fram och bak (vågrätt, utanför väggen) och plåtens utstick vid gavlarna. */
export const EAVE = 150
export const GABLE = 50
/** Plåten sticker ut så här långt förbi takregelns ände. */
export const DRIP = 40
/** Största avstånd mellan bärläkt, mätt längs taket. */
export const BATTEN_CC = 600
export const BATTEN = { t: 45, w: 70 }
export const FASCIA = { t: 22, w: 120 }

export const SLOPE_MIN = 6
export const SLOPE_MAX = 45
/**
 * Från den här lutningen räknar sidan med att snön glider av plåten av sig själv.
 * Snölastnormen (Eurokod 1, formfaktor för pulpettak) räknar med full snö upp till 30°
 * och minskar den sedan rakt ner till noll vid 60°.
 */
export const SNOW_SLIDES_FROM = 30

export const MESH = { width: 1000, overlap: 25, rolls: [5000, 10000, 25000] }
export const SKIRT = { width: 500, rolls: [5000, 25000] }

/** minClear: smalaste dörröppning som godtas innan dörrfacket får gå före jämn stolpdelning. */
export const DOOR = { width: 700, height: 1800, gap: 5, frame: 70, minClear: 600 }

/** Trapetsplåt, t.ex. TP20: ca 1,05 m bred skiva som täcker 1,0 m när vågorna överlappar. */
export const ROOF = {
  name: 'Trapetsplåt (t.ex. TP20, 0,5 mm)',
  cover: 1000,
  lengths: [2000, 2500, 3000, 3500, 4000, 4500, 5000, 5500],
  endLap: 200,
  thickness: 20,
}

export type AnimalId = 'kanin' | 'hons' | 'katt'
export interface Animal {
  id: AnimalId
  name: string
  mesh: string
  skirt: boolean
  why: string
}
export const ANIMALS: Animal[] = [
  {
    id: 'kanin',
    name: 'Kanin eller marsvin',
    mesh: 'Svetsat nät (volierenät), maska 19 × 19 mm, tråd minst 1,0 mm, varmförzinkat',
    skirt: true,
    why: 'Kaniner gnager och gräver. Vanligt sexkantigt hönsnät gnags och rivs sönder, och räv och grävling gräver sig in under kanten.',
  },
  {
    id: 'hons',
    name: 'Höns',
    mesh: 'Svetsat nät (volierenät), maska 19 × 19 mm, tråd minst 1,0 mm, varmförzinkat',
    skirt: true,
    why: 'Mink och mård tar sig genom förvånansvärt små hål och räven gräver. Finmaskigt svetsat nät och grävskydd runt om är det som håller.',
  },
  {
    id: 'katt',
    name: 'Katt',
    mesh: 'Svetsat nät, maska 25 × 25 mm, tråd 1,5–2 mm, varmförzinkat (eller kattnät)',
    skirt: false,
    why: 'Katter klättrar men gräver sällan sig ut. Det viktiga är att nät och tak sluter tätt hela vägen upp.',
  },
]
export const getAnimal = (id: string): Animal => ANIMALS.find((a) => a.id === id) ?? ANIMALS[0]

/** Snölastens grundvärde på mark (kN/m²) enligt Boverkets snözonskarta. */
export const SNOW_ZONES = [
  { value: 1.5, label: 'Lite snö (snözon 1–1,5)' },
  { value: 2.5, label: 'Normalt med snö (snözon 2–2,5)' },
  { value: 3.5, label: 'Mycket snö (snözon 3–3,5)' },
]

/** Gränser för måtten man kan välja på sidan. */
export const LIMITS = {
  length: { min: 1000, max: 6000 },
  depth: { min: 1000, max: 3600 },
  height: { min: 600, max: 2400 },
  /** Lägsta tillåtna vägghöjd på baksidan. */
  minBack: 400,
}
