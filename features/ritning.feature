# language: sv
Egenskap: Ritningen visar de mått man valt
  Ritningarna och listorna bygger på samma delar, så måtten man fyller i ska
  gå att läsa av på ritningen.

  Scenario: Valda mått står på ritningarna
    Givet en bur som är 3200 mm lång, 2100 mm bred och 1900 mm hög fram
    Och taklutningen är 10 grader
    När förslaget räknas fram
    Så står måttet 3200 på ritningen "framsida"
    Och står måttet 1900 på ritningen "framsida"
    Och står måttet 2100 på ritningen "gavel"
    Och står baksidans höjd på ritningen "gavel"
    Och står måttet 3200 på ritningen "plan"
    Och står måttet 2100 på ritningen "plan"

  Scenario: Varje stolpe på framsidan är ritad
    Givet en bur som är 4000 mm lång, 2000 mm bred och 2000 mm hög fram
    När förslaget räknas fram
    Så är alla delar i framväggen ritade på ritningen "framsida"
