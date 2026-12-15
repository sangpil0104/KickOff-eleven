# KICKOFF

로그인 없이 방을 만들고 참여하는 1대1 브라우저 축구 게임. 두 명이 클럽을 선택하고 준비하면 11대11 경기가 시작됩니다.

**[지금 플레이하기 — kickoff-eleven.vercel.app](https://kickoff-eleven.vercel.app)**

- 프리미어리그·라리가·분데스리가 각 5개 클럽, 총 165명.
- 방향키와 FC 온라인 기본 키 배열, 선수 체격을 반영한 3D 모델.
- 직접 합성한 킥·휘슬·관중·골대·태클 효과음. 해설 없음.
- Next.js + Three.js + WebRTC. Vercel에서는 Turso libSQL로 방 정보를 공유합니다.

## 바로 실행

Node.js 22.13 이상과 npm을 설치한 뒤 프로젝트 폴더에서 실행합니다.

```sh
npm ci
npm run dev
```

[로컬 게임 열기](http://127.0.0.1:5173). 로컬 데이터베이스는 `.data/kickoff.db`에 자동 생성됩니다. 독립적인 두 탭에서 각자 감독 이름을 입력하고 방을 만들거나 참여하세요.

## Vercel 배포

Vercel과 Turso Starter 연결이 완료되어 있습니다. 현재 배포 정보와 재배포 방법은 [배포 안내](VERCEL.md)에 있습니다. 새 환경에 설치할 때의 서버 환경변수는 `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN` 두 개이며, 예시는 [.env.example](.env.example)에 있습니다.

- [실행과 조작](GAME_README.md)
- [기본 범위와 부가 기능 메모](BACKLOG.md)
- [검증 기록](VERIFICATION.md)
- [선수 체격 근거](BODY_PROFILES.md)

독립 웹 축구 프로토타입이며 EA/Nexon의 공식 게임이 아닙니다.
