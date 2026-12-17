# Santa Rally 3D · 앱인토스 버전

사이트 버전(`santa-rally/index.html`)을 앱인토스 미니앱으로 옮긴 프로젝트예요. 사이트 버전은 바꾸지 않았어요.

## 만들기

```bash
npm install
npm run build      # vite build → dist/, 이어서 ait build → santa-rally.ait
npm run dev        # 브라우저에서 미리보기 (토스 기능은 꺼진 상태로 동작)
```

## 사이트 버전과 달라진 점

- Three.js r128과 글꼴(Black Han Sans, Outfit)을 CDN 대신 번들에 넣었어요.
- 저장(진행 단계, 소리 설정)은 토스 Storage를 먼저 쓰고, 브라우저에서는 localStorage를 써요.
- 게임 로그인(익명 사용자 키), 리더보드 점수 제출과 열기, 행동 로그를 붙였어요.
- Safe Area 여백, 세로 고정, 뒤로가기 → 종료 확인 창, 일시정지 버튼 위치(토스 메뉴와 겹치지 않게)를 넣었어요.
- 게임 규칙, 아이템(TACO 포함), S&P 500 데이터, 제목 "Santa Rally 2026"은 그대로예요.

## 알아둘 것

- `apps-in-toss.config.ts`의 `appName`(지금은 `santa-rally`)은 앱인토스 콘솔에 등록한 이름과 같아야 해요.
- `public/market.json`은 빌드할 때 함께 들어가요. 최신 S&P 500 값을 넣으려면 사이트 저장소의 `santa-rally/market.json`을 복사한 뒤 다시 빌드해요.
- 리더보드 점수는 24단계를 마친 뒤의 산타지수 상승률(%)이고, 0 아래는 0으로 보내요.
