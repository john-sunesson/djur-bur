# language: sv
Egenskap: Buren har alltid ett tak som lutar och tål snö
  Taket är trapetsplåt på bärläkt och takreglar. Det lutar bakåt, täcker hela
  buren med utsprång och dimensioneras efter spännvidd och snözon.

  Abstrakt Scenario: Plåten täcker hela buren med utsprång
    Givet en bur som är <längd> mm lång, <bredd> mm bred och <höjd> mm hög fram
    Och taklutningen är <lutning> grader
    När förslaget räknas fram
    Så täcker takplåten hela buren och sticker ut minst 150 mm fram och bak
    Och räcker de köpta plåtarna till hela takytan

    Exempel:
      | längd | bredd | höjd | lutning |
      | 1000  | 1000  | 600  | 6       |
      | 3000  | 2000  | 2000 | 8       |
      | 4500  | 2800  | 2200 | 12      |
      | 6000  | 3600  | 2400 | 20      |
      | 3000  | 2000  | 2400 | 35      |
      | 2000  | 1500  | 2400 | 45      |

  Scenario: Taket lutar bakåt så att baksidan blir lägre
    Givet en bur som är 3000 mm lång, 2000 mm bred och 2000 mm hög fram
    Och taklutningen är 8 grader
    När förslaget räknas fram
    Så är baksidan 268 mm lägre än framsidan
    Och lutar takreglarna 8 grader

  Scenario: Ett brant tak lutar så att vatten och snö faller av bakåt
    Givet en bur som är 3000 mm lång, 2000 mm bred och 2400 mm hög fram
    Och taklutningen är 35 grader
    När förslaget räknas fram
    Så är baksidan 1334 mm lägre än framsidan
    Och lutar takreglarna 35 grader
    Och räknar förslaget med att snön "glider av bakåt"
    Och är ingen takregel överutnyttjad

  Abstrakt Scenario: Snön glider av från 30 graders lutning, annars ligger den kvar
    Givet en bur som är 3000 mm lång, 2000 mm bred och 2400 mm hög fram
    Och taklutningen är <lutning> grader
    När förslaget räknas fram
    Så räknar förslaget med att snön "<snön>"

    Exempel:
      | lutning | snön            |
      | 6       | ligger kvar     |
      | 29      | ligger kvar     |
      | 30      | glider av bakåt |
      | 45      | glider av bakåt |

  Scenario: Ett brant tak räknas ändå för full snölast
    Givet en bur som är 3000 mm lång, 2000 mm bred och 2400 mm hög fram
    Och taklutningen är 40 grader
    När förslaget räknas fram
    Så är takreglarna minst lika grova som vid 8 graders lutning
    Och är ingen takregel överutnyttjad

  Abstrakt Scenario: Takregeln väljs efter spännvidd och snö
    Givet en bur som är 3000 mm lång, <bredd> mm bred och 2000 mm hög fram
    Och snözonen är <snö>
    När förslaget räknas fram
    Så är takreglarna 45 × <höjd> med högst <cc> mm mellan sig
    Och är ingen takregel överutnyttjad

    Exempel:
      | bredd | snö | höjd | cc   |
      | 1000  | 2.5 | 70   | 1000 |
      | 1900  | 1.5 | 95   | 1000 |
      | 2000  | 2.5 | 120  | 1000 |
      | 3000  | 2.5 | 170  | 1000 |
      | 3600  | 3.5 | 220  | 750  |

  Scenario: Bärläkten ligger tätt nog för plåten
    Givet en bur som är 3000 mm lång, 3600 mm bred och 2000 mm hög fram
    När förslaget räknas fram
    Så ligger bärläkten högst 600 mm isär längs taket
    Och finns det en läktrad över varje vägg och vid varje takfot

  Scenario: För brant tak på en låg och bred bur stoppas
    Givet en bur som är 3000 mm lång, 3600 mm bred och 1000 mm hög fram
    Och taklutningen är 20 grader
    När förslaget räknas fram
    Så varnar förslaget för att baksidan blir för låg
