# language: sv
Egenskap: Nätet räcker och har något att sitta i
  Nätet rullas ut vågrätt i våder på en meter. Varje skarv ska ha en regel
  bakom sig, och rullarna som köps ska räcka runt hela buren.

  Scenario: Två meter hög bur behöver två våder runt om
    Givet en bur som är 3000 mm lång, 2000 mm bred och 2000 mm hög fram
    När förslaget räknas fram
    Så går det åt 20 m nät före spill
    Och köps en nätrulle på 25 m

  Scenario: En meter hög bur klarar sig med en våd och utan kortlingar
    Givet en bur som är 2000 mm lång, 1500 mm bred och 1000 mm hög fram
    När förslaget räknas fram
    Så har varje vägg 1 nätvåd
    Och finns det inga kortlingar i väggarna

  Abstrakt Scenario: Varje nätskarv har en liggande regel bakom sig
    Givet en bur som är <längd> mm lång, <bredd> mm bred och <höjd> mm hög fram
    När förslaget räknas fram
    Så ligger det en regel bakom varje nätskarv i fram- och bakvägg
    Och räcker de köpta nätrullarna

    Exempel:
      | längd | bredd | höjd |
      | 3000  | 2000  | 2000 |
      | 4000  | 3000  | 2400 |
      | 1500  | 1000  | 1300 |
      | 6000  | 3600  | 2100 |

  Scenario: Höns får grävskydd runt hela buren
    Givet en bur för "hons" som är 4000 mm lång, 2500 mm bred och 2000 mm hög fram
    När förslaget räknas fram
    Så går det åt 15 m nät till grävskyddet
    Och räcker de köpta rullarna till grävskyddet

  Scenario: Katt behöver inget grävskydd
    Givet en bur för "katt" som är 3000 mm lång, 2000 mm bred och 2000 mm hög fram
    När förslaget räknas fram
    Så finns inget grävskydd i inköpslistan
    Och är nätet till väggarna av typen "25 × 25"
