# 선수 체격 참고 자료

게임 구성은 2025/26 대표 선수 11명을 [클럽별 기본 포메이션](FORMATIONS.md)에 배치한 것이다. 특정 날짜의 실제 선발·포지션·부상 상태를 재현한 명단이 아니다. 공식 프로필의 키·체중을 모델과 이동에 적용하되 얼굴·피부색·머리 모양은 단순한 그래픽 표현이다.

조회일: 2026-09-09. 벤세바이니·아요세·그리즈만은 2026-09-10 추가 확인했다. 일부 프로필은 이전 소속 시즌 자료를 유지하므로 현재 실측값이라고 주장하지 않는다. 공식 출처 간 값이 다를 수 있다. 체격은 유사한 외형을 만드는 참고치이며 경기력 등급은 산정하지 않았다.

Aït-Nouri의 체중은 공식 자료가 비어 있어 포지션 기준과 키로 추정한다. Bruno Fernandes의 키는 [Premier League 179cm](https://www.premierleague.com/players/23396/Bruno%20Fernandes/overview)를 우선하고 체중만 Bundesliga 값을 쓴다. Trent는 [Real Madrid 스페인어 프로필](https://www.realmadrid.com/es-ES/futbol/primer-equipo-masculino/plantilla/trent-alexander-arnold)의 180cm/78kg을 따른다. Atlético는 2025/26 시즌별 프로필을 사용했다.

## 기본 선수 슬롯 0~7 · 120명

각 팀의 표 순서는 고유 선수 슬롯 0~7이다. 원래 골키퍼·수비·중원 순서였으나 클럽별 포메이션을 적용하면서 도르트문트 5번은 세 번째 센터백, 비야레알과 아틀레티코 7번은 세컨드 스트라이커로 변경했다. 실제 포지션은 `lib/formations.ts`에서 지정한다.

### barcelona

| 선수·공식 출처 | 키(cm) | 체중(kg) |
|---|---:|---:|
| [JOAN GARCÍA](https://www.laliga.com/en-US/player/j-garcia) | 193 | 85 |
| [BALDE](https://www.laliga.com/es-ID/jugador/alex-balde) | 177 | 76 |
| [CUBARSÍ](https://www.laliga.com/en-GB/player/pau-cubarsi) | 183 | 79 |
| [ARAUJO](https://www.fcbarcelona.com/en/football/first-team/jugadors/66133/-------------------ronald---------------araujo) | 191 | 96 |
| [KOUNDÉ](https://www.laliga.com/es-NG/jugador/kounde) | 181 | 84 |
| [PEDRI](https://www.fcbarcelona.com/en/football/primer-equipo/jugadores/70486/---------------pedri) | 174 | 68 |
| [DE JONG](https://www.laliga.com/en-GB/player/f-de-jong) | 181 | 74 |
| [DANI OLMO](https://www.fcbarcelona.com/en/football/first-team/squad///16677/-------------------dani---------------olmo) | 182 | 73 |

### real-madrid

| 선수·공식 출처 | 키(cm) | 체중(kg) |
|---|---:|---:|
| [COURTOIS](https://www.realmadrid.com/en-US/football/first-team/players/thibaut-courtois/) | 201 | 95 |
| [CARRERAS](https://www.realmadrid.com/en-US/football/first-team/players/alvaro-fernandez-carreras) | 186 | 75 |
| [HUIJSEN](https://www.realmadrid.com/en-US/football/first-team/players/dean-huijsen) | 196 | 86 |
| [RÜDIGER](https://www.realmadrid.com/en-US/football/first-team/players/antonio-rudiger/) | 190 | 86 |
| [TRENT](https://www.realmadrid.com/es-ES/futbol/primer-equipo-masculino/plantilla/trent-alexander-arnold) | 180 | 78 |
| [BELLINGHAM](https://www.realmadrid.com/en-US/football/first-team/players/jude-bellingham) | 186 | 75 |
| [TCHOUAMÉNI](https://www.realmadrid.com/en-US/football/first-team/players/aurelien-tchouameni) | 187 | 81 |
| [VALVERDE](https://www.realmadrid.com/en-US/football/first-team/players/federico-santiago-valverde-dipetta) | 182 | 78 |

### villarreal

| 선수·공식 출처 | 키(cm) | 체중(kg) |
|---|---:|---:|
| [LUIZ JÚNIOR](https://www.laliga.com/jugador/luiz-junior-1) | 192 | 87 |
| [S. CARDONA](https://www.laliga.com/en-GB/player/sergi-cardona) | 186 | 77 |
| [RENATO VEIGA](https://www.laliga.com/en-GB/player/renato-veiga) | 188 | 88 |
| [FOYTH](https://www.laliga.com/en-ES/player/foyth?origen=app) | 187 | 83 |
| [MOURIÑO](https://www.laliga.com/en-GB/player/santiago-mourino) | 186 | 76 |
| [PAREJO](https://www.laliga.com/en-ES/player/parejo?clean=ok) | 182 | 74 |
| [PAPE GUEYE](https://www.laliga.com/jugador/pape-alassane-gueye) | 189 | 79 |
| [AYOZE](https://www.laliga.com/es-NG/jugador/ayoze-perez) | 178 | 66 |

### atletico

| 선수·공식 출처 | 키(cm) | 체중(kg) |
|---|---:|---:|
| [OBLAK](https://www.atleticodemadrid.com/jugadores/jan-oblak-2025-2026) | 188 | 87 |
| [RUGGERI](https://www.atleticodemadrid.com/jugadores/matteo-ruggeri-2025-2026) | 187 | 69 |
| [HANCKO](https://www.atleticodemadrid.com/jugadores/david-hancko-2025-2026) | 188 | 82 |
| [GIMÉNEZ](https://www.atleticodemadrid.com/jugadores/jose-maria-gimenez-de-vargas-2025-2026) | 185 | 79 |
| [LLORENTE](https://www.atleticodemadrid.com/jugadores/marcos-llorente-moreno-2025-2026) | 184 | 74 |
| [BARRIOS](https://www.atleticodemadrid.com/jugadores/pablo-barrios-rivas-2025-2026) | 181 | 75 |
| [JOHNNY](https://www.atleticodemadrid.com/jugadores/jo-o-lucas-de-souza-cardoso-2025-2026) | 182 | 78 |
| [GRIEZMANN](https://en.atleticodemadrid.com/jugadores/antoine-griezmann-2025-2026-2) | 176 | 73 |

### betis

| 선수·공식 출처 | 키(cm) | 체중(kg) |
|---|---:|---:|
| [VALLES](https://www.laliga.com/es-MX/jugador/a-valles) | 190 | 78 |
| [R. RODRÍGUEZ](https://www.realbetisbalompie.es/primer-equipo/jugador/r-rodriguez-129539) | 182 | 83 |
| [NATAN](https://www.laliga.com/en-GB/player/natan) | 188 | 92 |
| [BARTRA](https://www.laliga.com/jugador/bartra) | 184 | 70 |
| [BELLERÍN](https://www.laliga.com/jugador/hector-bellerin) | 178 | 74 |
| [LO CELSO](https://www.laliga.com/jugador/lo-celso) | 177 | 68 |
| [AMRABAT](https://www.realbetisbalompie.es/primer-equipo/jugador/s-amrabat-197959) | 185 | 77 |
| [FORNALS](https://www.laliga.com/jugador/p-fornals) | 178 | 67 |

### arsenal

| 선수·공식 출처 | 키(cm) | 체중(kg) |
|---|---:|---:|
| [RAYA](https://www.laliga.com/en-ES/player/david-raya-martin) | 183 | 80 |
| [CALAFIORI](https://www.laliga.com/en-GB/player/riccardo-calafiori) | 188 | 86 |
| [GABRIEL](https://www.laliga.com/en-GB/player/gabriel-3) | 190 | 92 |
| [SALIBA](https://www.laliga.com/en-GB/player/william-saliba) | 192 | 92 |
| [TIMBER](https://www.bundesliga.com/en/player/jurrien-timber) | 179 | 68 |
| [ØDEGAARD](https://www.laliga.com/jugador/odegaard) | 178 | 68 |
| [ZUBIMENDI](https://www.laliga.com/en-GB/player/zubimendi) | 181 | 74 |
| [RICE](https://www.laliga.com/en-GB/player/declan-rice) | 188 | 76 |

### man-city

| 선수·공식 출처 | 키(cm) | 체중(kg) |
|---|---:|---:|
| [DONNARUMMA](https://www.laliga.com/en-GB/player/gianluigi-donnarumma) | 196 | 90 |
| [AÏT-NOURI](https://www.bundesliga.com/en/player/rayan-ait-nouri) | 180 | 추정 |
| [GVARDIOL](https://www.laliga.com/en-GB/player/josko-gvardiol) | 185 | 80 |
| [RÚBEN DIAS](https://www.laliga.com/en-GB/player/ruben-dias) | 187 | 86 |
| [MATHEUS NUNES](https://www.bundesliga.com/en/player/matheus-nunes) | 183 | 78 |
| [BERNARDO](https://www.bundesliga.com/en/player/bernardo-silva) | 173 | 63 |
| [RODRI](https://www.bundesliga.com/en/player/rodri) | 191 | 90 |
| [REIJNDERS](https://www.bundesliga.com/en/player/tijjani-reijnders) | 185 | 73 |

### man-utd

| 선수·공식 출처 | 키(cm) | 체중(kg) |
|---|---:|---:|
| [LAMMENS](https://www.bundesliga.com/en/player/senne-lammens) | 193 | 92 |
| [SHAW](https://www.bundesliga.com/en/player/luke-shaw) | 185 | 75 |
| [L. MARTÍNEZ](https://www.bundesliga.com/en/player/lisandro-martinez) | 175 | 77 |
| [DE LIGT](https://www.bundesliga.com/en/player/matthijs-de-ligt) | 189 | 89 |
| [DALOT](https://www.bundesliga.com/en/player/diogo-dalot) | 183 | 75 |
| [B. FERNANDES](https://www.bundesliga.com/en/player/bruno-fernandes) | 179 | 69 |
| [CASEMIRO](https://www.bundesliga.com/en/player/casemiro) | 185 | 84 |
| [MAINOO](https://www.bundesliga.com/en/player/kobbie-mainoo) | 183 | 70 |

### aston-villa

| 선수·공식 출처 | 키(cm) | 체중(kg) |
|---|---:|---:|
| [E. MARTÍNEZ](https://www.laliga.com/en-GB/player/emiliano-martinez) | 195 | 98 |
| [DIGNE](https://www.bundesliga.com/en/player/lucas-digne) | 178 | 74 |
| [PAU TORRES](https://www.bundesliga.com/en/player/pau-torres) | 191 | 80 |
| [KONSA](https://www.bundesliga.com/en/player/ezri-konsa) | 183 | 77 |
| [CASH](https://www.bundesliga.com/en/player/matty-cash) | 185 | 79 |
| [TIELEMANS](https://www.bundesliga.com/en/player/youri-tielemans) | 176 | 72 |
| [KAMARA](https://www.laliga.com/en-GB/player/boubacar-kamara) | 184 | 68 |
| [MCGINN](https://www.bundesliga.com/en/player/john-mcginn) | 178 | 68 |

### liverpool

| 선수·공식 출처 | 키(cm) | 체중(kg) |
|---|---:|---:|
| [ALISSON](https://www.bundesliga.com/en/player/alisson) | 191 | 91 |
| [KERKEZ](https://www.bundesliga.com/en/player/milos-kerkez) | 180 | 71 |
| [VAN DIJK](https://www.bundesliga.com/en/player/virgil-van-dijk) | 195 | 92 |
| [KONATÉ](https://www.bundesliga.com/en/player/ibrahima-konate) | 194 | 95 |
| [FRIMPONG](https://www.bundesliga.com/en/player/jeremie-frimpong) | 172 | 65 |
| [WIRTZ](https://www.bundesliga.com/en/player/florian-wirtz) | 177 | 71 |
| [GRAVENBERCH](https://www.bundesliga.com/en/player/ryan-gravenberch) | 190 | 77 |
| [SZOBOSZLAI](https://www.bundesliga.com/en/player/dominik-szoboszlai) | 186 | 74 |

### bayern

| 선수·공식 출처 | 키(cm) | 체중(kg) |
|---|---:|---:|
| [NEUER](https://www.bundesliga.com/en/player/manuel-neuer/profile) | 193 | 93 |
| [DAVIES](https://www.bundesliga.com/en/player/alphonso-davies/profile) | 185 | 77 |
| [UPAMECANO](https://www.bundesliga.com/en/player/dayot-upamecano/profile) | 186 | 90 |
| [KIM MIN-JAE](https://www.bundesliga.com/en/player/minjae-kim/) | 190 | 81 |
| [LAIMER](https://www.bundesliga.com/en/player/konrad-laimer) | 180 | 72 |
| [GORETZKA](https://www.bundesliga.com/en/player/leon-goretzka/profile) | 189 | 82 |
| [KIMMICH](https://www.bundesliga.com/en/player/joshua-kimmich/profile) | 177 | 75 |
| [MUSIALA](https://www.bundesliga.com/en/player/jamal-musiala) | 184 | 72 |

### dortmund

| 선수·공식 출처 | 키(cm) | 체중(kg) |
|---|---:|---:|
| [KOBEL](https://www.bundesliga.com/en/player/gregor-kobel) | 195 | 88 |
| [SVENSSON](https://www.bundesliga.com/en/player/daniel-svensson) | 183 | 72 |
| [SCHLOTTERBECK](https://www.bundesliga.com/en/player/nico-schlotterbeck) | 191 | 86 |
| [ANTON](https://www.bundesliga.com/en/player/waldemar-anton) | 189 | 86 |
| [RYERSON](https://www.bundesliga.com/en/player/julian-ryerson) | 183 | 86 |
| [BENSEBAINI](https://www.bundesliga.com/de/spieler/ramy-bensebaini) | 187 | 82 |
| [NMECHA](https://www.bundesliga.com/en/player/felix-nmecha) | 190 | 73 |
| [SABITZER](https://www.bundesliga.com/en/player/marcel-sabitzer) | 178 | 76 |

### leipzig

| 선수·공식 출처 | 키(cm) | 체중(kg) |
|---|---:|---:|
| [GULÁCSI](https://www.bundesliga.com/en/player/peter-gulacsi/stats) | 191 | 86 |
| [RAUM](https://www.bundesliga.com/en/player/david-raum) | 180 | 75 |
| [LUKEBA](https://www.bundesliga.com/en/player/castello-lukeba/) | 184 | 73 |
| [ORBÁN](https://www.bundesliga.com/en/player/willi-orban) | 186 | 87 |
| [BAKU](https://www.bundesliga.com/en/player/ridle-baku) | 176 | 72 |
| [SCHLAGER](https://www.bundesliga.com/en/player/xaver-schlager) | 174 | 76 |
| [SEIWALD](https://www.bundesliga.com/en/player/nicolas-seiwald) | 179 | 79 |
| [OUÉDRAOGO](https://www.bundesliga.com/en/player/assan-ouedraogo) | 191 | 84 |

### stuttgart

| 선수·공식 출처 | 키(cm) | 체중(kg) |
|---|---:|---:|
| [NÜBEL](https://www.bundesliga.com/en/player/alexander-nubel) | 193 | 86 |
| [MITTELSTÄDT](https://www.bundesliga.com/en/player/maximilian-mittelstadt) | 180 | 71 |
| [CHABOT](https://www.bundesliga.com/en/player/jeff-chabot) | 195 | 95 |
| [JELTSCH](https://www.bundesliga.com/en/player/finn-jeltsch) | 187 | 86 |
| [VAGNOMAN](https://www.bundesliga.com/en/player/josha-vagnoman) | 190 | 90 |
| [STILLER](https://www.bundesliga.com/en/player/angelo-stiller) | 183 | 77 |
| [KARAZOR](https://www.bundesliga.com/en/player/atakan-karazor) | 191 | 76 |
| [EL KHANNOUSS](https://www.bundesliga.com/en/player/bilal-el-khannouss) | 180 | 70 |

### hoffenheim

| 선수·공식 출처 | 키(cm) | 체중(kg) |
|---|---:|---:|
| [BAUMANN](https://www.bundesliga.com/en/player/oliver-baumann) | 187 | 82 |
| [BERNARDO](https://www.bundesliga.com/en/player/bernardo) | 186 | 77 |
| [KABAK](https://www.bundesliga.com/en/player/ozan-kabak) | 187 | 86 |
| [HAJDARI](https://www.bundesliga.com/en/player/albian-hajdari) | 189 | 80 |
| [COUFAL](https://www.bundesliga.com/en/player/vladimir-coufal) | 174 | 76 |
| [PRASS](https://www.bundesliga.com/en/player/alexander-prass) | 180 | 72 |
| [AVDULLAHU](https://www.bundesliga.com/en/player/leon-avdullahu) | 185 | 79 |
| [BURGER](https://www.bundesliga.com/en/player/wouter-burger) | 191 | 83 |

## 주요 공격진 슬롯 8~10 · 45명

각 팀 표 순서는 고유 선수 슬롯 10, 9, 8이다. 이 순서는 체형·선수 이름 연결을 유지하고, 클럽별 배치에 따라 측면 공격수·측면 미드필더·공격형 미드필더·세컨드 스트라이커로 역할이 달라질 수 있다.

Gyökeres의 189cm/90kg과 Rogers의 체중 82kg은 외형용 근사치다. Gyökeres의 아래 과거 리그 프로필은 187/86을 표시하므로 현재 189/90의 확정 근거로 사용하지 않는다. Martinelli의 키는 Premier League, 체중 75kg은 [Bundesliga](https://www.bundesliga.com/en/player/gabriel-martinelli) 자료를 사용했다. Lewandowski는 공식 2025/26 프로필 검색 색인 확인값이며 현재 원문에는 이전 선수 정보가 표시되지 않을 수 있다. Foden은 Bundesliga, Olise·Díaz는 구단 본문을 우선했다.

### man-utd 공격진

| 선수·출처 | 키(cm) | 체중(kg) |
|---|---:|---:|
| [AMAD](https://www.laliga.com/en-GB/player/amad-diallo-traore) | 173 | 72 |
| [ŠEŠKO](https://www.bundesliga.com/en/player/benjamin-sesko) | 194 | 85 |
| [CUNHA](https://www.laliga.com/en-GB/player/matheus-cunha) | 183 | 76 |

### aston-villa 공격진

| 선수·출처 | 키(cm) | 체중(kg) |
|---|---:|---:|
| [ROGERS](https://www.bundesliga.com/en/player/morgan-rogers) | 187 | 82 (추정) |
| [WATKINS](https://www.bundesliga.com/en/player/ollie-watkins) | 180 | 70 |
| [BUENDÍA](https://www.bundesliga.com/en/player/emiliano-buendia) | 172 | 72 |

### villarreal 공격진

| 선수·출처 | 키(cm) | 체중(kg) |
|---|---:|---:|
| [PÉPÉ](https://www.laliga.com/en-GB/player/nicolas-pepe) | 183 | 75 |
| [MIKAUTADZE](https://www.laliga.com/en-GB/player/georges-mikautadze) | 176 | 71 |
| [MOLEIRO](https://www.laliga.com/es-AR/jugador/a-moleiro) | 171 | 67 |

### atletico 공격진

| 선수·출처 | 키(cm) | 체중(kg) |
|---|---:|---:|
| [SIMEONE](https://www.atleticodemadrid.com/jugadores/giuliano-simeone-baldini-2025-2026) | 173 | 75 |
| [ÁLVAREZ](https://www.atleticodemadrid.com/jugadores/julian-alvarez-2026-2027) | 170 | 71 |
| [BAENA](https://en.atleticodemadrid.com/jugadores/alejandro-baena-rodriguez-2025-2026-2) | 174 | 70 |

### betis 공격진

| 선수·출처 | 키(cm) | 체중(kg) |
|---|---:|---:|
| [ANTONY](https://www.laliga.com/es-MA/jugador/antony) | 174 | 63 |
| [HERNÁNDEZ](https://www.laliga.com/jugador/cucho) | 176 | 79 |
| [EZ ABDE](https://www.laliga.com/jugador/abdessamad-ezzalzouli) | 177 | 73 |

### dortmund 공격진

| 선수·출처 | 키(cm) | 체중(kg) |
|---|---:|---:|
| [ADEYEMI](https://www.bundesliga.com/en/player/karim-adeyemi) | 180 | 75 |
| [GUIRASSY](https://www.bundesliga.com/en/player/serhou-guirassy) | 187 | 82 |
| [BEIER](https://www.bundesliga.com/en/player/maximilian-beier) | 183 | 72 |

### leipzig 공격진

| 선수·출처 | 키(cm) | 체중(kg) |
|---|---:|---:|
| [BAKAYOKO](https://www.bundesliga.com/en/player/johan-bakayoko) | 179 | 73 |
| [RÔMULO](https://www.bundesliga.com/en/player/romulo) | 193 | 79 |
| [NUSA](https://www.bundesliga.com/en/player/antonio-nusa) | 180 | 73 |

### stuttgart 공격진

| 선수·출처 | 키(cm) | 체중(kg) |
|---|---:|---:|
| [LEWELING](https://www.bundesliga.com/en/player/jamie-leweling) | 185 | 86 |
| [UNDAV](https://www.bundesliga.com/en/player/deniz-undav) | 179 | 86 |
| [FÜHRICH](https://www.bundesliga.com/en/player/chris-fuhrich) | 181 | 73 |

### hoffenheim 공격진

| 선수·출처 | 키(cm) | 체중(kg) |
|---|---:|---:|
| [TOURÉ](https://www.bundesliga.com/en/player/bazoumana-toure) | 175 | 70 |
| [ASLLANI](https://www.bundesliga.com/en/player/fisnik-asllani) | 188 | 81 |
| [KRAMARIĆ](https://www.bundesliga.com/en/player/andrej-kramaric) | 177 | 73 |

### man-city 공격진

| 선수·출처 | 키(cm) | 체중(kg) |
|---|---:|---:|
| [FODEN](https://www.bundesliga.com/en/player/phil-foden) | 171 | 70 |
| [HAALAND](https://www.laliga.com/en-GB/player/erling-braut-haland) | 195 | 94 |
| [DOKU](https://www.bundesliga.com/en/player/jeremy-doku) | 173 | 66 |

### liverpool 공격진

| 선수·출처 | 키(cm) | 체중(kg) |
|---|---:|---:|
| [SALAH](https://www.uefa.com/uefaconferenceleague/clubs/players/250052469--mohamed-salah/) | 175 | 72 |
| [ISAK](https://www.bundesliga.com/en/player/alexander-isak) | 192 | 77 |
| [GAKPO](https://www.bundesliga.com/en/player/cody-gakpo) | 193 | 81 |

### real-madrid 공격진

| 선수·출처 | 키(cm) | 체중(kg) |
|---|---:|---:|
| [RODRYGO](https://www.realmadrid.com/en-US/football/first-team/players/rodrygo-goes) | 174 | 64 |
| [MBAPPÉ](https://www.realmadrid.com/en-US/football/first-team/players/kylian-mbappe) | 178 | 75 |
| [VINI JR.](https://www.realmadrid.com/en-US/football/first-team/players/vinicius-paixao-de-oliveira-junior) | 176 | 73 |

### barcelona 공격진

| 선수·출처 | 키(cm) | 체중(kg) |
|---|---:|---:|
| [YAMAL](https://www.laliga.com/en-GB/player/lamine-yamal) | 178 | 76 |
| [LEWANDOWSKI](https://www.fcbarcelona.com/en/football/first-team/jugadores/5109/robert-lewandowski) | 186 | 81 |
| [RAPHINHA](https://www.fcbarcelona.com/en/football/first-team/squad///24156/raphinha) | 176 | 64 |

### bayern 공격진

| 선수·출처 | 키(cm) | 체중(kg) |
|---|---:|---:|
| [OLISE](https://fcbayern.com/en/teams/first-team/michael-olise) | 180 | 78 |
| [KANE](https://fcbayern.com/en/teams/first-team/harry-kane) | 188 | 86 |
| [LUIS DÍAZ](https://fcbayern.com/en/teams/first-team/luis-diaz) | 180 | 70 |

### arsenal 공격진

| 선수·출처 | 키(cm) | 체중(kg) |
|---|---:|---:|
| [SAKA](https://www.laliga.com/en-GB/player/bukayo-saka) | 178 | 65 |
| [GYÖKERES](https://www.bundesliga.com/en/player/viktor-gyokeres) | 189 (근사) | 90 (추정) |
| [MARTINELLI](https://www.premierleague.com/players/66104/Gabriel%20Martinelli/stats) | 178 | 75 |
