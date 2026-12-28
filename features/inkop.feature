# language: sv
Egenskap: Inköpslistan går att handla efter
  Virket köps i de längder som finns i butik. Ingen kapbit får vara längre än
  längsta köplängd, och de köpta längderna ska räcka till hela kaplistan.

  Abstrakt Scenario: De köpta längderna räcker till alla kapbitar
    Givet en bur som är <längd> mm lång, <bredd> mm bred och <höjd> mm hög fram
    När förslaget räknas fram
    Så är ingen kapbit längre än 5400 mm
    Och köps virket bara i längderna 3000, 3600, 4200, 4800 och 5400 mm
    Och går varje kapbit i kaplistan att såga ur de köpta längderna
    Och innehåller kaplistan varje trädel i ritningen

    Exempel:
      | längd | bredd | höjd |
      | 1000  | 1000  | 600  |
      | 3000  | 2000  | 2000 |
      | 4700  | 3100  | 1850 |
      | 6000  | 3600  | 2400 |

  Scenario: En syll som är längre än köplängden skarvas vid en stolpe
    Givet en bur som är 6000 mm lång, 2000 mm bred och 2000 mm hög fram
    När förslaget räknas fram
    Så är syllen på framsidan delad i 2 bitar
    Och ligger skarven mitt för en stolpe

  Scenario: Stommen byggs i en enda dimension
    Givet en bur som är 3000 mm lång, 2000 mm bred och 2000 mm hög fram
    När förslaget räknas fram
    Så är hela stommen av tryckimpregnerad regel 45 × 95

  Scenario: Låg bur får klenare stomme
    Givet en bur som är 2000 mm lång, 1500 mm bred och 1000 mm hög fram
    När förslaget räknas fram
    Så är hela stommen av tryckimpregnerad regel 45 × 70
