// Representative 2025/26 game lineups. Stable player indexes 0..7; positions
// come from formations.ts. Slots 8..10 are filled from each club's stars list.
// Public official profiles checked 2026-09-09; provenance in BODY_PROFILES.md.
// null weight means a visual/simulation estimate based on height and position, not a reported weight.
export type BodyProfile=[name:string,heightCm:number,weightKg:number|null];
export const SQUAD_PROFILES:Record<string,BodyProfile[]>={
 "arsenal": [["RAYA",183,80],["CALAFIORI",188,86],["GABRIEL",190,92],["SALIBA",192,92],["TIMBER",179,68],["ØDEGAARD",178,68],["ZUBIMENDI",181,74],["RICE",188,76]],
 "man-city": [["DONNARUMMA",196,90],["AÏT-NOURI",180,null],["GVARDIOL",185,80],["RÚBEN DIAS",187,86],["MATHEUS NUNES",183,78],["BERNARDO",173,63],["RODRI",191,90],["REIJNDERS",185,73]],
 "man-utd": [["LAMMENS",193,92],["SHAW",185,75],["L. MARTÍNEZ",175,77],["DE LIGT",189,89],["DALOT",183,75],["B. FERNANDES",179,69],["CASEMIRO",185,84],["MAINOO",183,70]],
 "aston-villa": [["E. MARTÍNEZ",195,98],["DIGNE",178,74],["PAU TORRES",191,80],["KONSA",183,77],["CASH",185,79],["TIELEMANS",176,72],["KAMARA",184,68],["MCGINN",178,68]],
 "liverpool": [["ALISSON",191,91],["KERKEZ",180,71],["VAN DIJK",195,92],["KONATÉ",194,95],["FRIMPONG",172,65],["WIRTZ",177,71],["GRAVENBERCH",190,77],["SZOBOSZLAI",186,74]],
 "bayern": [["NEUER",193,93],["DAVIES",185,77],["UPAMECANO",186,90],["KIM MIN-JAE",190,81],["LAIMER",180,72],["GORETZKA",189,82],["KIMMICH",177,75],["MUSIALA",184,72]],
 "dortmund": [["KOBEL",195,88],["SVENSSON",183,72],["SCHLOTTERBECK",191,86],["ANTON",189,86],["RYERSON",183,86],["BENSEBAINI",187,82],["NMECHA",190,73],["SABITZER",178,76]],
 "leipzig": [["GULÁCSI",191,86],["RAUM",180,75],["LUKEBA",184,73],["ORBÁN",186,87],["BAKU",176,72],["SCHLAGER",174,76],["SEIWALD",179,79],["OUÉDRAOGO",191,84]],
 "stuttgart": [["NÜBEL",193,86],["MITTELSTÄDT",180,71],["CHABOT",195,95],["JELTSCH",187,86],["VAGNOMAN",190,90],["STILLER",183,77],["KARAZOR",191,76],["EL KHANNOUSS",180,70]],
 "hoffenheim": [["BAUMANN",187,82],["BERNARDO",186,77],["KABAK",187,86],["HAJDARI",189,80],["COUFAL",174,76],["PRASS",180,72],["AVDULLAHU",185,79],["BURGER",191,83]],
 "barcelona": [["JOAN GARCÍA",193,85],["BALDE",177,76],["CUBARSÍ",183,79],["ARAUJO",191,96],["KOUNDÉ",181,84],["PEDRI",174,68],["DE JONG",181,74],["DANI OLMO",182,73]],
 "real-madrid": [["COURTOIS",201,95],["CARRERAS",186,75],["HUIJSEN",196,86],["RÜDIGER",190,86],["TRENT",180,78],["BELLINGHAM",186,75],["TCHOUAMÉNI",187,81],["VALVERDE",182,78]],
 "villarreal": [["LUIZ JÚNIOR",192,87],["S. CARDONA",186,77],["RENATO VEIGA",188,88],["FOYTH",187,83],["MOURIÑO",186,76],["PAREJO",182,74],["PAPE GUEYE",189,79],["AYOZE",178,66]],
 "atletico": [["OBLAK",188,87],["RUGGERI",187,69],["HANCKO",188,82],["GIMÉNEZ",185,79],["LLORENTE",184,74],["BARRIOS",181,75],["JOHNNY",182,78],["GRIEZMANN",176,73]],
 "betis": [["VALLES",190,78],["R. RODRÍGUEZ",182,83],["NATAN",188,92],["BARTRA",184,70],["BELLERÍN",178,74],["LO CELSO",177,68],["AMRABAT",185,77],["FORNALS",178,67]],
};
