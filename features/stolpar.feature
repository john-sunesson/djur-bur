# language: sv
Egenskap: Stolparna står jämnt och aldrig för glest
  Stolparna fördelas jämnt längs fram- och baksidan (utom när dörrfacket måste
  gå före, se dorr.feature). Avståndet får aldrig bli större än vad takreglarna
  klarar, och varje takregel ska vila på ett stolppar.

  Abstrakt Scenario: Antalet fack följer längden
    Givet en bur som är <längd> mm lång, 2000 mm bred och 2000 mm hög fram
    När förslaget räknas fram
    Så har framsidan <fack> fack
    Och är alla fack lika breda
    Och är inget stolpavstånd över 1000 mm

    Exempel:
      | längd | fack |
      | 1000  | 1    |
      | 3045  | 3    |
      | 3046  | 4    |
      | 6000  | 6    |

  Scenario: Varje takregel vilar på en stolpe både fram och bak
    Givet en bur som är 4200 mm lång, 2500 mm bred och 2000 mm hög fram
    När förslaget räknas fram
    Så står det en stolpe under varje takregel på framsidan och på baksidan

  Scenario: Brett tak i snörikt läge ger tätare stolpar
    Givet en bur som är 4000 mm lång, 3600 mm bred och 2000 mm hög fram
    Och snözonen är 3.5
    När förslaget räknas fram
    Så är inget stolpavstånd över 750 mm

  Scenario: Gavelns stolpar står högst en meter isär
    Givet en bur som är 3000 mm lång, 3600 mm bred och 2000 mm hög fram
    När förslaget räknas fram
    Så har varje gavel 3 stolpar mellan hörnen
