import { SNOW_SLIDES_FROM, getAnimal } from './catalog'
import type { Plan } from './plan/build'

export interface Tip {
  title: string
  /** Kort etikett: varför det här är ett bra val. */
  tag: string
  items: string[]
}

/** Materialtips som följer valen på sidan. Prisnivåerna är ungefärliga och från december 2026. */
export function materialTips(plan: Plan): Tip[] {
  const animal = getAnimal(plan.input.animal)
  const w = plan.frameW
  const tips: Tip[] = [
    {
      title: 'Stomme',
      tag: `Tryckimpregnerad regel 45 × ${w}`,
      items: [
        `Tryckimpregnerad regel 45 × ${w} (NTR AB) finns i varje bygghandel i längderna 3,0–5,4 m och kostar runt 30 kr per meter för 45 × 95. Hela stommen byggs i en enda dimension, så spillbitar blir kortlingar.`,
        'Syllen ligger på plattor och inte i jorden, så klass AB räcker. Ska något grävas ner behövs klass A.',
        'Billigast: begagnat virke och överblivna reglar från Blocket, Marketplace eller ett byggåterbruk. Obehandlad gran som målas går också, men håller kortare tid nära marken.',
        'Köp de längder som inköpslistan anger och kapa själv. Kapade bitar i butik kostar mer och ger mer spill.',
      ],
    },
    {
      title: 'Nät',
      tag: animal.id === 'katt' ? 'Svetsat nät 25 × 25 mm' : 'Svetsat nät 19 × 19 mm',
      items: [
        `${animal.mesh}. ${animal.why}`,
        'Köp hel rulle: 1 × 25 m kostar runt 1 200 kr och blir klart billigare per meter än 5-metersrullar. Sexkantigt hönsnät är billigast men stoppar inte räv, mink eller mård.',
        'Nätet rullas ut vågrätt i våder på en meter och skarvas över en liggande regel. Fäst med krampor var tionde centimeter och skruva gärna en list över skarven.',
        ...(animal.id === 'katt' ? [] : ['Maskor över ungefär 2 cm släpper igenom vessla och unga råttor. Vill du vara helt säker: lägg finare nät (12,7 mm) på den nedersta halvmetern.']),
      ],
    },
    {
      title: 'Tak',
      tag: 'Trapetsplåt på bärläkt',
      items: [
        'Trapetsplåt (t.ex. TP20, 0,5 mm) är det billigaste tak som håller i decennier, tål snö och går att köpa i färdiga längder så att varje plåt når från takfot till takfot utan skarv.',
        'Fråga plåtslagerier och bygghandlar efter restplåt, andrasortering eller felkapade längder. Färgen spelar ingen roll på en bur och priset är ofta betydligt lägre. Begagnad plåt från rivningar fungerar lika bra.',
        `Takreglar 45 × ${plan.rafter.h} och bärläkt 45 × 70 kan vara obehandlat konstruktionsvirke (C24). Det sitter torrt under plåten och är billigare än impregnerat.`,
        plan.snowSlides
          ? `Med ${plan.input.slope}° lutning glider snön av den släta plåten av sig själv. Sätt inga snörasskydd och ingen hängränna på baksidan; raset river med sig rännan.`
          : `Med ${plan.input.slope}° lutning rinner regn och smältvatten av, men snön ligger kvar tills den smälter. Ska den glida av själv behövs ungefär ${SNOW_SLIDES_FROM}° eller mer, och då blir baksidan lägre.`,
        'Plåt droppar kondens och smattrar i regn. En skiva plywood eller en bit takpapp under plåten över sovplatsen dämpar båda.',
      ],
    },
    {
      title: 'Grund och grävskydd',
      tag: plan.skirt ? 'Plattor under syllen, nät på marken' : 'Plattor under syllen',
      items: [
        'Begagnade betongplattor och marksten skänks ofta bort. Lägg en under syllen vid varje stolpe på avjämnat grus, så står virket torrt och buren i våg.',
        plan.skirt
          ? 'Grävskyddet är en halvmeter nät som ligger platt på marken utanför väggen och fästs i syllen. Gräset växer igenom på en säsong. Det är billigare och enklare än att gräva ner nät.'
          : 'Utan grävskydd: lägg en rad plattor längs insidan av väggen om du märker att något börjar gräva.',
        'Förankra buren i marken. Ett plåttak fångar vind, så slå ner jordankare eller markskruv i hörnen och skruva fast syllen.',
      ],
    },
    {
      title: 'Skruv och beslag',
      tag: 'Storpack, utomhusklassat',
      items: [
        'Träskruv för utomhusbruk (C4 eller rostfri) i storpack kostar en bråkdel per skruv mot småpåsar. Vanlig förzinkad inomhusskruv rostar snabbt i tryckimpregnerat virke.',
        'Vinkelbeslag håller takreglarna mot hammarbandet, annars lyfter taket i hård vind.',
        'Gångjärn och reglar ska vara varmförzinkade. Sätt en karbinhake i regeln, så går den inte att skaka eller peta upp.',
      ],
    },
    {
      title: 'Sommar och vinter',
      tag: 'Skugga, vindskydd och snö',
      items: [
        'Klä in den sida som vetter mot väder och vind, och gärna en bit av taksidan intill, med panel, plywood eller plåt. Det ger skugga på sommaren och lä på vintern. Överbliven trapetsplåt duger.',
        `Taket är räknat för snözon ${String(plan.input.snow).replace('.', ',')}. Skotta ändå av blötsnö om den blir liggande djupt, och sätt aldrig takreglarna glesare än ritningen visar.`,
        'Djuren behöver ett torrt, dragfritt och isolerat krypin inne i buren och vatten som inte fryser. Buren ersätter inte stall eller hus under vintern.',
        'Pensla ändträ och kapytor med träskyddsolja. Det är där rötan börjar.',
      ],
    },
  ]
  return tips
}
