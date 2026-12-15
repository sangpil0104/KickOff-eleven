# Vercel 배포 안내

현재 소스는 표준 Next.js 프로젝트입니다. 로그인·회원가입·ChatGPT 인증 기능은 없습니다. 방문자는 감독 이름만 입력합니다.

## 현재 배포

- 서비스 주소: [https://kickoff-eleven.vercel.app](https://kickoff-eleven.vercel.app)
- Vercel 프로젝트: `psp20/kickoff-eleven`
- 2026년 12월 12일 [프로덕션 배포](https://vercel.com/psp20/kickoff-eleven/D2JhnrWDvBW26zo3dCszKiztFgbv)에 실행 코드 `cf0a0d9`를 반영했다. 패스 수신과 원터치 입력, 컷백 지원, 3D 렌더링 및 경기 동기화를 개선했다. Web Analytics 연결을 유지했다.
- 실행 지역: 도쿄 `hnd1`. Vercel의 빌드 작업은 별도 지역에서 수행될 수 있습니다.
- Turso 리소스: `kickoff-rooms`, 도쿄 `hnd1`, Starter 월 $0 요금제.
- `TURSO_DATABASE_URL`과 `TURSO_AUTH_TOKEN`은 Vercel Production 환경에 연결되어 있습니다.

현재 프로젝트는 Git 자동 배포를 연결하지 않고 CLI로 배포했습니다. 소스 수정 후 현재 폴더에서 `npx vercel deploy --prod --scope psp20`로 다시 배포합니다. 현재 `.vercel/project.json`은 로컬 프로젝트 연결 정보이며 Git에 포함하지 않습니다. 새 컴퓨터에서는 먼저 `npx vercel login`과 `npx vercel link --project kickoff-eleven --scope psp20`를 실행하세요.

## 방문자 수 확인

[Vercel Analytics 대시보드](https://vercel.com/psp20/kickoff-eleven/analytics)에서 `Visitors`(방문자 수), `Page Views`(페이지 조회수), 날짜별 추이·유입 경로·국가·기기를 확인합니다. Vercel 계정으로 로그인해 PSP 팀의 kickoff-eleven 프로젝트를 선택하면 됩니다.

Web Analytics를 Hobby에 포함된 기본 옵션으로 활성화하고, 루트 레이아웃에 `@vercel/analytics/next`의 `Analytics`를 한 번 연결했습니다. 별도 경기 이벤트나 감독 이름은 보내지 않습니다. 활성화·배포 이후 방문부터 집계되며, 그 이전 방문은 소급 복원하지 않습니다. Visitors는 익명 방문자 지표이고 영구 고유 이용자 수나 경기 참가자 수를 뜻하지 않습니다. [공식 지표 안내](https://vercel.com/docs/analytics).

설정 당시 Hobby에는 팀 전체 월 50,000 이벤트와 30일 조회 기록이 포함됐습니다. 유료 플랜으로 업그레이드하지 않았습니다. 최신 한도는 [공식 요금 안내](https://vercel.com/docs/analytics/limits-and-pricing)를 확인합니다. 새 Vercel 프로젝트에 옮길 때는 해당 프로젝트에서도 Analytics를 활성화한 뒤 배포해야 합니다.

아래 1–3번은 새 프로젝트로 재현할 때의 절차입니다. 이미 연결된 운영 데이터베이스를 다시 만들 필요는 없습니다.

## 1. 프로젝트 가져오기

소스를 Git 저장소에 올리고 Vercel의 **Add New → Project**에서 가져옵니다. 프레임워크는 **Next.js**, 빌드 명령은 `npm run build`, 출력 디렉터리는 기본값을 사용합니다. `vercel.json`에 프레임워크가 지정되어 있습니다. 방 API가 서버에서 실행되어야 하므로 정적 내보내기(`output: export`)는 사용하지 않습니다.

## 2. 공유 데이터베이스 연결

Vercel Marketplace에서 **Turso**를 프로젝트에 연결하거나, Turso에서 만든 **libSQL 데이터베이스**의 연결 정보를 사용합니다. Vercel 프로젝트의 환경변수에 두 값을 등록합니다.

| 이름 | 값 |
| --- | --- |
| `TURSO_DATABASE_URL` | Turso가 제공하는 `libsql://...` 주소 |
| `TURSO_AUTH_TOKEN` | 해당 DB의 읽기·쓰기 토큰 |

두 값은 서버 전용이며 `NEXT_PUBLIC_` 접두사를 붙이지 않습니다. 자동 연동이 다른 이름으로 등록했다면 위 이름으로 맞춥니다. **Production** 환경에 적용합니다. Preview도 사용할 때는 별도 테스트 DB를 연결하는 편이 좋습니다. 데이터베이스와 Vercel 함수의 실행 지역을 가깝게 맞추면 HTTP 전달 지연을 줄일 수 있습니다. 요금제와 사용 한도는 연결 화면에서 선택합니다.

## 3. 배포

환경변수 저장 후 Deploy 또는 Redeploy를 실행합니다. 새 DB의 테이블과 인덱스는 첫 방 API 요청에서 자동 생성됩니다. 반복 초기화는 기존 방이나 경기 정보를 삭제하지 않습니다.

첫 배포에는 빈 DB를 사용하세요. 이후 스키마를 변경할 때는 `db/schema.ts`와 `db/bootstrap.ts`를 함께 갱신하고 별도 마이그레이션을 적용해야 합니다. `drizzle/0000_*.sql`은 초기 스키마 기록이며 자동 생성된 테이블에 다시 실행할 필요가 없습니다.

완료되면 **Production `.vercel.app` 주소**를 엽니다. 플랫폼 자체의 로그인 화면이 표시되면 Vercel 프로젝트의 Deployment Protection 설정을 확인하세요. 게임 코드에는 로그인 단계가 없습니다.

## 4. 두 참가자로 확인

1. 첫 브라우저에서 이름 입력 → 새 방 만들기.
2. 다른 브라우저에서 같은 Production 주소 접속 → 이름 입력 → 해당 방 참여.
3. 각자 클럽 선택 → 준비 완료 → 자동 킥오프.
4. 방향키와 S/D로 움직임·패스·슛을 확인합니다.

WebRTC 직접 연결을 우선 사용하며, 연결이 어려우면 같은 사이트의 HTTP API로 전달합니다. 별도 WebSocket 서버는 필요하지 않습니다. HTTP 폴백의 반응 속도는 함수와 DB의 지연에 영향을 받습니다.

## 로컬 실행

```sh
npm ci
npm run dev
```

주소는 `http://127.0.0.1:5173`입니다. 환경변수가 없으면 `.data/kickoff.db`를 생성합니다. `.env.example`을 `.env.local`로 복사하고 실제 값을 넣으면 로컬에서도 원격 Turso를 사용할 수 있습니다.

Vercel에서는 로컬 파일·메모리 DB로 대체하지 않습니다. 두 환경변수가 없으면 방 API가 503을 반환하고 서버 로그에 설정 오류가 남습니다. 화면이 열리더라도 방 생성까지 성공해야 DB 연결이 완료된 것입니다.

원래 Sites 배포와 로컬 SQLite의 방 데이터는 새 Turso DB로 자동 복사하지 않습니다. 새 배포에서는 새 방을 만듭니다. 참가자 토큰은 방 조작 권한을 구분하는 임시 값이며 사용자 계정이 아닙니다.

## 검증

```sh
npm run build
npm run test:engine
npm run test:db
npm start
# 서버를 실행한 채 다른 터미널에서:
npm run test:api
```

`TEST_ORIGIN` 환경변수로 API 검증 주소를 바꿀 수 있습니다. 검증은 임시 방을 만들고 정리합니다. DB 검사는 별도의 임시 로컬 DB를 사용합니다.

Vercel 프로덕션 배포와 Turso DB 생성을 완료했습니다. 배포 주소에서 계정 쿠키 없는 API 검사 20개가 통과했고, 실제 두 브라우저의 입장·클럽 선택·킥오프·경기 동기화·방장 새로고침 복구를 확인했습니다. 서로 다른 실제 PC와 인터넷 회선의 장시간 경기 검증은 아직 수행하지 않았습니다.

참고: [Vercel의 Next.js 지원](https://vercel.com/docs/frameworks/full-stack/nextjs), [Turso Marketplace 연동](https://vercel.com/changelog/turso-cloud-joins-the-vercel-marketplace), [Turso TypeScript SDK](https://docs.turso.tech/sdk/ts/reference).
