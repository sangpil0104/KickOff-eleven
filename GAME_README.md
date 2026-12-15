# KICKOFF

브라우저에서 방을 만들고 클럽을 선택해 즐기는 1대1 웹 축구 기본 버전.

## 실행

Node.js 22.13 이상과 npm이 필요하다.

```sh
npm ci
npm run dev
```

로컬 데이터베이스는 `.data/kickoff.db`에 자동 생성된다. [로컬 주소](http://127.0.0.1:5173)를 연다. 서로 독립적인 브라우저 탭에서 이름 입력 → 방 만들기/참여 → 클럽 선택 → 각자 준비 완료. 로그인은 없다.
같은 클럽도 선택 가능하며 원정 팀 유니폼 색을 자동 변경한다.

Vercel 배포와 Turso 연결은 [VERCEL.md](VERCEL.md)를 따른다.

## 조작

방향키 이동·조준 / E 질주 / S 패스·선수전환 / W 쓰루패스·골키퍼 전진 / A 크로스·슬라이딩 / D 슛·태클 / C 공 보호 / Q 동료 수비 도움 / Z 지원 요청.
Q+D 칩, Z+D 감아차기, Q+W 로빙 쓰루, Z+S 강한 패스. 공격 시 S/W/A/D를 눌렀다가 놓아 강도를 정한다. 수비 시 S/A/D는 누르는 즉시 전환·태클이 실행되고 W를 누르고 있으면 골키퍼가 전진한다. ESC는 메뉴를 열며 경기는 계속된다.

킥오프·스로인·코너·골킥은 카운트다운 이후 S/W/A/D로 재개한다. 재개 전에는 키커와 공이 고정되고 상대가 제한 구역에 들어오거나 공을 뺏을 수 없다. 골키퍼는 가까운 상대 드리블에 자동 전진해 낮은 공에 몸을 던져 잡는다. 손에 잡은 공은 패스나 킥으로 배급한다.

전·후반 기본 시간은 각각 실제 3분이다. 득점과 세트피스의 카운트다운·재개 대기 시간만큼 추가시간을 준다. 중단 중에도 경기 시계가 진행하며, 45/90분에 최소 추가시간을 경기 1분(실시간 4초) 단위로 올림해 표시한다. 추가시간 중 중단도 보전한다. 경기 전·후반 시작 카운트다운은 추가시간에 넣지 않는다.

질주 중 급회전하면 관성 때문에 곡선을 그리며 감속한다. 드리블은 속도에 따라 공을 길거나 짧게 밀어 놓고, 방향 전환·정지 때 발로 다시 제어한다. D는 서서 하는 태클, A는 전방 슬라이딩으로 동작 중 접촉을 판정한다. 가까운 측면으로 움직이며 몸싸움을 걸면 노출된 공을 탈취할 수 있고, C를 누르면 공을 가까이 두고 몸으로 보호한다.

선택 선수는 가까운 루즈볼의 진행 경로로 접근하고, 공을 향해 달릴 때 방향을 조금 보정한다. 공에서 멀어지는 명확한 입력은 그대로 따른다. 공 없는 동료는 공격 시 패스 지원·침투·측면 공간을 나누고 수비 시 압박·커버·상대 추적을 맡는다. S가 선수 전환으로 작동할 때는 다음 선수 머리 위에 테두리 삼각형, 화면 왼쪽 아래에 `S 전환 · 선수명`을 표시한다. 공을 소유했을 때의 S 패스 조작은 유지한다.

15개 클럽은 대표 4-3-3·4-2-3-1·4-4-2·3-4-2-1 중 하나를 기본으로 사용한다. 클럽 선택 표시, 실제 선수 역할·AI 배치와 득점 후 복귀에도 적용한다. 팀별 설정과 공식 참고 자료는 [FORMATIONS.md](FORMATIONS.md)에 정리했다.

아군 패스를 받기 직전에 전환 표시가 사라지면 S·W·A·D를 먼저 눌렀다 놓아 원터치 패스나 슛을 할 수 있다. 같은 방향키를 다시 누르면 공을 받은 뒤 그 방향으로 달린다. 다른 방향키를 누르면 수신 경로를 직접 바꿀 수 있다.

## 검증

```sh
npx tsc --noEmit
node scripts/test-engine.mjs
node scripts/test-gameplay.mjs
node scripts/test-match-clock.mjs
node scripts/test-match-rules.mjs
node scripts/test-movement.mjs
node scripts/test-dribbling.mjs
node scripts/test-formations.mjs
node scripts/test-ball-control.mjs
node scripts/test-off-ball.mjs
node scripts/test-selection.mjs
node scripts/test-match-feel.mjs
node scripts/test-network.mjs
node scripts/test-db.mjs
node scripts/test-api.mjs
npm run build
```

API 검증은 개발 서버가 실행된 상태에서 두 클라이언트와 동시 참여 경쟁을 검증하고, 생성한 테스트 방을 삭제한다.
`TEST_ORIGIN`으로 검증 서버 주소를 바꿀 수 있다. Vercel에서는 두 서버 환경변수로 Turso를 연결한다. 게임 계정이나 별도 친구 초대 시스템은 사용하지 않는다.

## 구조

- `app/page.tsx`: 로비·클럽 선택·대기실
- `app/api/rooms/route.ts`: 공유 로비, 참가 권한, WebRTC 신호, HTTP 게임 전달, 복구 스냅샷
- `lib/db.ts`: Turso/libSQL 연결, 로컬 개발용 SQLite, 원자적 쿼리 실행
- `db/bootstrap.ts`: 방 테이블 자동 초기화
- `lib/game/engine.ts`: 60Hz 축구 물리·AI
- `lib/game/ball-physics.ts`: 공·골대·선수·경계의 시간순 충돌
- `lib/game/movement.ts`, `prediction.ts`: 공통 이동과 원정 입력 예측·보정
- `lib/game/dribbling.ts`, `challenges.ts`: 발 터치, 태클·몸싸움 접촉
- `lib/game/ball-control.ts`, `off-ball.ts`, `selection.ts`: 공 접근 보조, 공 없는 선수의 공격·수비 계획, S 전환 후보
- `lib/formations.ts`: 클럽별 역할·기본 위치·킥오프 배치
- `lib/game/restarts.ts`, `goalkeeper.ts`, `match-clock.ts`: 재개 접근 제한, 골키퍼 전진·다이빙, 추가시간
- `lib/game/renderer.ts`: Three.js 경기장·선수·카메라
- `lib/game/avatar.ts`: 키·체중에 따른 인체 형상과 발·무릎·팔꿈치 애니메이션
- `lib/game/network.ts`: WebRTC와 HTTP 폴백
- `lib/game/audio.ts`: 직접 합성한 경기 효과음
- `components/match.tsx`: 입력·경기 화면·결과
- `BACKLOG.md`: 범위·미구현 항목·출처·현재 한계
- `VERIFICATION.md`: 실제 실행 검증 결과와 남은 검증
- `GAMEPLAY_REFERENCES.md`: FC Online 공식 시범 영상·설명에서 확인한 움직임과 구현 참고 범위

클럽과 이름은 게임 콘텐츠 식별용이다. EA, Nexon 및 구단의 공식 제품이 아니며 FC 온라인 원음이나 공식 미디어 파일은 포함하지 않는다.
