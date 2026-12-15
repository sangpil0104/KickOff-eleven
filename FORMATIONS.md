# 클럽별 기본 포메이션

2026-09-10 적용. 게임의 선수단 기준인 **2025/26 시즌**에서 확인한 경기 배치와 전술 설명을 참고해 클럽마다 하나의 대표 배치를 고정했다. 실제 팀은 경기·감독·공수 상황에 따라 포메이션을 바꾼다. 아래 값은 시즌 최다 사용 통계나 2026/27 실시간 전술이 아니라 이 게임의 기본 설정이다. 좌표와 AI 이동 폭은 플레이 공간에 맞춘 게임 설계값이다.

| 클럽 | 기본 포메이션 | 참고한 공식 자료 |
| --- | --- | --- |
| 아스널 | 4-3-3 | [PL 2025/26 개막 라운드 전술](https://www.premierleague.com/en/news/4380690/how-did-each-team-set-up-in-matchweek-1) |
| 맨체스터 시티 | 4-3-3 | [PL 개막 라운드 전술](https://www.premierleague.com/en/news/4380690/how-did-each-team-set-up-in-matchweek-1) |
| 맨체스터 유나이티드 | 4-2-3-1 | [PL 2026년 2월 25라운드 분석](https://www.premierleague.com/en/news/4586610/what-we-learned-from-matchweek-25-in-2025-26-premier-league-season) |
| 애스턴 빌라 | 4-2-3-1 | [PL 개막 라운드 전술](https://www.premierleague.com/en/news/4380690/how-did-each-team-set-up-in-matchweek-1) |
| 리버풀 | 4-2-3-1 | [PL 비르츠 역할 분석](https://www.premierleague.com/en/news/4413297/analysis-how-has-wirtzs-arrival-impacted-liverpool-s-attack) |
| FC 바르셀로나 | 4-2-3-1 | [라리가 2025-09-14 발렌시아전](https://www.laliga.com/partido/temporada-2025-2026-laliga-ea-sports-fc-barcelona-valencia-cf-4) |
| 레알 마드리드 | 4-3-3 | [라리가 2025-08-19 오사수나전](https://www.laliga.com/en-GB/match/temporada-2025-2026-laliga-ea-sports-real-madrid-ca-osasuna-1) |
| 비야레알 | 4-4-2 | [라리가 2025-09-13 아틀레티코전](https://www.laliga.com/en-ES/match/temporada-2025-2026-laliga-ea-sports-atletico-de-madrid-villarreal-cf-4) |
| 아틀레티코 마드리드 | 4-4-2 | [라리가 2025-09-13 비야레알전](https://www.laliga.com/en-ES/match/temporada-2025-2026-laliga-ea-sports-atletico-de-madrid-villarreal-cf-4) |
| 레알 베티스 | 4-2-3-1 | [라리가 2025-08-31 아틀레틱전](https://www.laliga.com/partido/temporada-2025-2026-laliga-ea-sports-real-betis-athletic-club-3) |
| 바이에른 뮌헨 | 4-2-3-1 | [분데스리가 2026-02-28 도르트문트전](https://www.bundesliga.com/de/bundesliga/spieltag/2025-2026/24/borussia-dortmund-vs-fc-bayern-muenchen/lineup) |
| 보루시아 도르트문트 | 3-4-2-1 | [분데스리가 2026-02-28 바이에른전](https://www.bundesliga.com/de/bundesliga/spieltag/2025-2026/24/borussia-dortmund-vs-fc-bayern-muenchen/lineup) |
| RB 라이프치히 | 4-3-3 | [분데스리가 2026-03-15 슈투트가르트전](https://www.bundesliga.com/de/bundesliga/spieltag/2025-2026/26/vfb-stuttgart-vs-rb-leipzig/lineup) |
| VfB 슈투트가르트 | 4-2-3-1 | [DFB 2026-05-02 호펜하임전](https://datencenter.dfb.de/en/data-center/bundesliga/2025-2026/32-matchday/2398625) |
| TSG 호펜하임 | 4-4-2 | [DFB 2025/26 4라운드 바이에른전](https://datencenter.dfb.de/datencenter/bundesliga/2025-2026/4/tsg-hoffenheim-bayern-muenchen-2398343) |

## 경기 적용

`lib/formations.ts`가 11명 각각의 역할과 기본 좌표, 킥오프 대기 좌표를 제공한다. 선수 인덱스는 선수 이름·신장·체중과 연결되는 고유 슬롯이며, 더 이상 `8~10 = 무조건 윙/공격수`로 해석하지 않는다. 모든 팀에서 0번 슬롯은 골키퍼, 9번 슬롯은 주 공격수이자 킥오프 선수다.

4-2-3-1은 두 명의 수비형 미드필더와 중앙 공격형 미드필더를, 4-4-2는 측면 미드필더와 투톱을, 3-4-2-1은 세 명의 센터백과 넓은 윙백을 배치한다. 경기 중 AI 기준 위치와 공격 가담도 이 슬롯을 사용한다. 첫 킥오프와 골 이후, 후반 시작 시에는 해당 클럽의 배치로 복귀하고 반대 진영에서는 좌표를 반전한다. 킥오프 선수 이외에는 자기 진영을 지키며 상대는 센터서클 밖에서 기다린다.

클럽 선택 목록과 대기실에 기본 포메이션을 표시하며, 경기 HUD의 포지션 표시는 해당 선수의 실제 배치 역할을 따른다. 포메이션을 직접 고르는 메뉴는 추가하지 않는다.

## 선수단 대응

기존 선수들을 임의의 수비수/공격수로 바꾸지 않도록 3개 슬롯만 2025/26 소속 선수로 교체했다. 해당 슬롯의 이름·신장·체중을 함께 교체했으며, 나머지 선수의 몸과 이름은 그대로 유지한다. `BODY_PROFILES.md`의 해당 세 선수 표도 아래 값으로 갱신했다.

| 클럽 / 슬롯 | 이전 | 현재 / 역할 | 신장·체중 | 공식 프로필 |
| --- | --- | --- | --- | --- |
| 도르트문트 / 5 | 브란트 | 벤세바이니 / LCB | 187cm · 82kg | [분데스리가 벤세바이니](https://www.bundesliga.com/de/spieler/ramy-bensebaini) |
| 비야레알 / 7 | 코메사냐 | 아요세 페레스 / SS | 178cm · 66kg | [라리가 아요세](https://www.laliga.com/es-NG/jugador/ayoze-perez), [비야레알 2025/26 프로필](https://villarrealcf.es/player/ayoze/) |
| 아틀레티코 / 7 | 코케 | 그리즈만 / SS | 176cm · 73kg | [아틀레티코 2025/26 그리즈만](https://en.atleticodemadrid.com/jugadores/antoine-griezmann-2025-2026-2) |

예를 들어 아스널의 외데고르는 오른쪽 중앙, 라이스는 왼쪽 중앙에, 리버풀 비르츠·맨유 브루누·바이에른 무시알라는 CAM에 선다. 빌라는 로저스를 CAM, 맥긴을 오른쪽에 배치한다. 호펜하임은 기존 크라마리치를 세컨드 스트라이커로, 투레를 왼쪽 측면으로 옮겨 선수 교체 없이 4-4-2를 구성한다. 이는 위 자료와 기존 게임 선수단을 함께 고려한 대표 XI 구성이다.

검증: `node scripts/test-formations.mjs`의 9개 검증은 모든 클럽의 명시적 설정, 포메이션별 역할 수, 양 방향 킥오프 거리·진영·선수 간 분리, 주요 선수 역할, 교체 선수 체형 연결을 확인한다. 실제 엔진을 실행해 15팀의 첫 킥오프·후반 진영 변경, 두 팀·두 진영에서의 60회 득점 후 전원 재배치, 윙백과 풀백 및 센터백과 CAM의 서로 다른 AI 복귀·전진도 검사한다.
