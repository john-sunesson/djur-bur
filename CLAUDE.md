# Djurbur

Statisk sida (Vite + TypeScript + three.js) där man väljer djur och mått och får ritning, kaplista, inköpslista och materialtips för en utomhusbur i trä med nät och trapetsplåttak, för bruk sommar och vinter. Gränssnittet är på svenska. Inget skrivs ut eller exporteras; sidan är en ritning för ett träbygge.

- `npm run dev` – utvecklingsserver, `npm test` – alla tester, `npm run build` – typkontroll + bygge till `dist/`.
- `src/plan/build.ts` är ren geometri: `buildPlan(mått)` ger varje del med kaplängd och läge. 3D-vyn, SVG-ritningarna (`src/draw/svg.ts`) och listorna (`src/plan/buy.ts`) utgår alla från samma delar, så ritning och materialåtgång kan inte glida isär.
- Allt som går att köpa (regellängder, nätrullar, plåtlängder) och alla fasta byggmått ligger i `src/catalog.ts`. Kontrollera mot en svensk bygghandel innan du ändrar ett köpmått.
- Buren har alltid tak. Takreglarna väljs efter spännvidd och snözon (`src/plan/rafter.ts`); det är en tumregel och ska presenteras som en uppskattning.

## Klart betyder

En regel (stolpavstånd, tak och snö, nät, dörr, inköp) är klar först när den har ett scenario i `features/*.feature` som går igenom i `npm test`. Stegen i `features/steps.ts` ska anropa den riktiga koden och mäta på planens delar och på det som faktiskt köps, utan mockar. Enhetstester (`src/**/*.test.ts`) är för formler och kantfall.
