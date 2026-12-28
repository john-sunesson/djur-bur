# language: sv
Egenskap: Det går att komma in i buren
  Buren har alltid en dörr i framsidans första fack, med gångjärn och regel.

  Scenario: Två meter hög bur får en dörr i full vägghöjd
    Givet en bur som är 3000 mm lång, 2000 mm bred och 2000 mm hög fram
    När förslaget räknas fram
    Så är dörröppningen 700 mm bred och 1910 mm hög
    Och finns det inget överstycke över dörren
    Och går dörrbladet fritt med 5 mm springa runt om
    Och innehåller inköpslistan 3 gångjärn och 2 reglar

  Scenario: Högre bur får en dörr på 1,8 m med överstycke
    Givet en bur som är 3000 mm lång, 2000 mm bred och 2400 mm hög fram
    När förslaget räknas fram
    Så är dörröppningen 700 mm bred och 1800 mm hög
    Och finns det ett överstycke över dörren
    Och går dörrbladet fritt med 5 mm springa runt om

  Scenario: I ett smalt fack fyller dörren hela facket
    Givet en bur som är 1300 mm lång, 1000 mm bred och 2000 mm hög fram
    När förslaget räknas fram
    Så är dörren lika bred som första facket
    Och finns det ingen separat dörrstolpe

  Scenario: Dörren går före jämn stolpdelning när facken annars blir för smala
    Givet en bur som är 1100 mm lång, 1000 mm bred och 2000 mm hög fram
    När förslaget räknas fram
    Så är dörröppningen 700 mm bred och 1910 mm hög
    Och är inget stolpavstånd över 1000 mm
    Och står det en stolpe under varje takregel på framsidan och på baksidan

  Scenario: Låg bur får en lucka i full vägghöjd
    Givet en bur som är 2000 mm lång, 1500 mm bred och 1000 mm hög fram
    När förslaget räknas fram
    Så är dörröppningen 700 mm bred och 910 mm hög
    Och finns det inget överstycke över dörren
    Och innehåller inköpslistan 2 gångjärn och 1 reglar
    Och påpekar förslaget att buren är för låg att gå in i
