<p align="center">
  <img src="docs/images/banner.png" alt="Spellary 배너 — 펼쳐진 마법서 로고와 달빛 공방 일러스트" width="100%">
</p>

<h1 align="center">Spellary</h1>

<p align="center">
  <b>세상에 하나뿐인 언어, 너만의 작은 마법.</b><br>
  <i>Every secret begins with a little magic.</i>
</p>

<p align="center">
  <a href="https://sodam-wd.github.io/spellary/"><b>✦ 바로 열기 — sodam-wd.github.io/spellary</b></a>
</p>

<p align="center">
  <img alt="version" src="https://img.shields.io/badge/version-1.0.0-B49AD8?style=flat-square">
  <img alt="web app" src="https://img.shields.io/badge/web-PWA-D9BC83?style=flat-square">
  <img alt="license" src="https://img.shields.io/badge/license-MIT-A5C6AD?style=flat-square">
</p>

---

Spellary는 **9점 마법진으로 나만의 문자를 직접 그려 마법서를 만들고**, 그 문자로 편지를 써서 봉인해 친구에게 보내는 웹앱입니다.
받은 사람은 같은 마법서로 봉인을 풀고, 룬이 글자로 바뀌는 모습을 보며 편지를 읽습니다. 서버도, 로그인도 없습니다. 모든 데이터는 여러분의 브라우저 안에만 남습니다.

- **암호를 "고르는" 게 아니라 "만듭니다."** 한글 자모 24개, 영어 26자, 숫자 10개를 룬·상징·숫자·조합 네 가지 마법으로 직접 디자인하거나, 달빛·별빛·숲·혼돈 계열로 자동 생성합니다.
- **편지는 세 가지 봉인 중에서 고릅니다.** 일반(마법서만 있으면 읽힘), 비밀 주문(암호), 수수께끼(질문의 답). 비밀 주문과 수수께끼는 브라우저 표준 Web Crypto의 AES-256-GCM으로 암호화합니다.
- **링크 하나로 보냅니다.** 편지는 링크, `.spellletter` 파일, 복사 코드로 보낼 수 있고, 마법서는 `.spellbook` 파일로 주고받습니다.

## 화면

> 아래는 모두 실제 앱을 실행해 캡처한 화면입니다(가상 데이터 사용). 맨 위 배너만 앱의 SVG 그림으로 만든 장식 이미지입니다.

### 달빛 공방 — 메인
책장, 작업대, 편지함 같은 공방 사물을 누르면 각 공간으로 이동합니다. 사물마다 같은 기능의 키보드용 버튼이 함께 있습니다.

<img src="docs/screenshots/home.png" alt="메인 화면: 아치형 달빛 창이 있는 공방 일러스트 위에 룬 공방, 마법서 보관소, 달빛 우체국, 해독의 방 바로가기" width="100%">

### 룬 공방 Rune Atelier — 문자 만들기
왼쪽은 문자 목록과 진행률·자동 생성, 가운데는 9점 마법진 에디터, 오른쪽은 펼친 마법서 미리보기입니다. 획 여러 개, 실행 취소/다시 실행, 45° 회전, 좌우·상하 반전을 쓸 수 있고, 모양이 겹치는 문자와 빈칸은 바로 표시됩니다.

<img src="docs/screenshots/atelier.png" alt="룬 공방: 한글 자모 목록, 'ㅅ' 룬이 그려진 9점 마법진, 오른쪽 펼친 마법서 미리보기" width="100%">

### 마법서 보관소 Grimoire Library
나무 선반에 꽂힌 마법서를 고르면 펼쳐진 페이지에서 문자표와 버전을 볼 수 있습니다. 이름·표지 수정, 복제, `.spellbook` 내보내기, 삭제를 할 수 있습니다.

<img src="docs/screenshots/library.png" alt="마법서 보관소: 선반 위 보라색 마법서와 펼쳐진 문자표, 편집·복제·내보내기·삭제 버튼" width="100%">

### 달빛 우체국 Moon Post — 편지 쓰기와 봉인
크림색 편지지에 편지를 쓰고, 마법서와 봉인 방식을 고른 뒤 **1. 주문 걸기**(룬 변환 미리보기) → **2. 봉인하기** → **3. 보내기** 순서로 진행합니다.

<img src="docs/screenshots/compose.png" alt="달빛 우체국: 편지지에 쓴 편지, 룬 변환 미리보기, 수수께끼 봉인 설정과 봉투" width="100%">

<img src="docs/screenshots/sealed.png" alt="봉인 완료 후 보내기 단계: 공유 링크 또는 파일·복사 코드로 보내기" width="100%">

### 해독의 방 Decoding Chamber
링크를 열거나 파일·복사 코드를 올리면, 필요한 마법서 버전을 확인하고 비밀 주문이나 답을 묻습니다. 맞으면 봉투가 열리고 룬이 글자로 바뀝니다. **직접 해독**으로 마법서와 룬을 대조하며 스스로 풀어 볼 수도 있고, 언제든 자동 해독으로 바꿀 수 있습니다.

<img src="docs/screenshots/decoded.png" alt="해독의 방: 열린 봉투와 해독된 편지 내용" width="100%">

### 모바일
360px 폭부터 지원합니다. 룬 공방은 모바일에서 문자·제작·마법서 탭으로 나뉩니다.

<p>
  <img src="docs/screenshots/mobile-home.png" alt="모바일 메인 화면" width="32%">
  <img src="docs/screenshots/mobile-atelier.png" alt="모바일 룬 공방 제작 탭의 9점 마법진" width="32%">
  <img src="docs/screenshots/mobile-install.png" alt="모바일에서 앱으로 다운받기 안내" width="32%">
</p>

## 사용 방법

설치 없이 **[sodam-wd.github.io/spellary](https://sodam-wd.github.io/spellary/)** 에 접속하면 바로 쓸 수 있습니다.

1. **마법서 만들기** — 룬 공방에서 이름·표지 색·문양·금속 장식·담을 언어를 고르고 `마법서 만들기`.
2. **문자 만들기** — 문자를 하나씩 골라 9점 마법진에 그리거나(점을 누르거나 끌어서 잇기) 상징·숫자·조합으로 만듭니다. 한 번에 채우려면 `자동 생성`에서 계열을 고르세요.
3. **기록하기** — `마법서에 기록하기 (새 버전)`. 편지에는 기록된 버전만 쓸 수 있습니다. 작업 중인 내용은 자동으로 임시 저장됩니다.
4. **편지 봉인** — 달빛 우체국에서 편지를 쓰고 봉인 방식을 고른 뒤 `주문 걸기` → `봉인하기`.
5. **보내기** — 공유 링크를 복사해 보내세요. 편지가 길어 링크로 보낼 수 없으면 `.spellletter` 파일이나 복사 코드를 씁니다.
6. **마법서도 함께** — 받는 사람에게 같은 마법서가 없다면, 보관소에서 `내보내기`한 `.spellbook` 파일을 보내거나 봉인할 때 `마법서 함께 보내기`를 켜세요.
7. **해독하기** — 받은 사람은 링크를 열거나 해독의 방에 파일·코드를 올리고, 필요하면 비밀 주문이나 답을 입력합니다.

### 앱으로 설치하기 (PWA)
화면 오른쪽 아래의 **앱으로 다운받기** 버튼을 누르세요.
- Chrome·Edge(PC, Android): 바로 설치 창이 뜹니다.
- iPhone·iPad Safari: 안내대로 공유 버튼 → `홈 화면에 추가`.
- macOS Safari: `파일` → `Dock에 추가`.
- 설치한 앱은 한 번 열어 둔 뒤에는 오프라인에서도 열립니다.

## 데이터와 개인정보

- 마법서와 편지는 **이 브라우저의 IndexedDB**에만 저장됩니다. 서버로 보내는 데이터, 계정, 분석·추적 도구가 없습니다.
- 브라우저 사이트 데이터를 지우거나, 다른 브라우저·프로필·기기로 옮기면 데이터가 보이지 않습니다. 중요한 마법서는 보관소의 `내보내기`로 `.spellbook` 파일을 백업하세요.
- 마법서를 지우려면 보관소에서 `삭제`를 누릅니다. 모든 데이터를 지우려면 브라우저 설정에서 이 사이트의 데이터를 삭제하세요.
- 비밀 주문과 수수께끼 답은 어디에도 저장하지 않습니다. 잊으면 되찾을 수 없습니다.

## 보안에 대해 알아 둘 것

- **일반 봉인은 보안 암호가 아닙니다.** 마법서만 있으면 누구나 읽을 수 있는 놀이용 치환입니다.
- 비밀 주문·수수께끼 봉인은 PBKDF2-SHA256(600,000회)으로 키를 만들고 AES-256-GCM으로 암호화합니다. 그래도 **짧거나 쉬운 주문·답은 추측으로 풀릴 수 있습니다.** 길게 지어 주세요.
- 수수께끼 질문은 공개됩니다. 답은 앞뒤 공백만 무시하고 대소문자·띄어쓰기를 정확히 비교합니다.
- 공유 링크는 브라우저 기록이나 메신저 미리보기에 남을 수 있습니다. 함께 보낸 마법서는 누구나 볼 수 있는 공개 사전이 됩니다.

## 지원 환경

| 항목 | 상태 |
|---|---|
| Chromium(Chrome 등) 데스크톱 1440px | 자동 테스트로 확인 |
| 모바일 에뮬레이션(Pixel 7, 390px) | 자동 테스트로 확인 |
| 360px · 768px 가로 넘침 없음 | 자동 테스트로 확인 |
| 실제 휴대폰, Safari, Firefox, 스크린 리더 | **아직 확인하지 않음** |

IndexedDB와 Web Crypto(HTTPS)가 필요합니다. 지원하지 않는 브라우저에서는 화면 위쪽에 안내가 나옵니다.

## 알려진 제한

- 공유 링크는 1,800자까지입니다. 그보다 긴 편지는 파일이나 복사 코드로 보내야 합니다.
- 숫자 하나와 조합 글리프처럼 생긴 모양이 서로 다른 문자에 나란히 놓이면 눈으로는 구분이 어려울 수 있습니다(해독은 정상입니다).
- 촛불·구름·별의 배경 움직임과 자세한 봉투 개봉 연출은 아직 없습니다. 룬이 글자로 바뀌는 연출은 짧은 페이드입니다.
- 저사양 휴대폰에서 비밀 봉인·개봉에 걸리는 시간은 아직 측정하지 않았습니다.

## 기술 스택

React · TypeScript · Vite · CSS Modules · Motion · Zustand · React Router(HashRouter) · Dexie(IndexedDB) · Web Crypto API · fflate · Vitest · Playwright. 모든 그림은 외부 이미지 없이 SVG와 CSS로 직접 그렸습니다.

## 라이선스

- 코드: [MIT License](LICENSE) © 2026 ssoram
- 글꼴: Cinzel Decorative, Cormorant Garamond, 마루 부리, Pretendard. 모두 SIL Open Font License 1.1이며 원문은 [public/licenses](public/licenses)에 있습니다. 글꼴은 MIT 라이선스에 포함되지 않습니다.

## 개발자용

```bash
npm ci
npm run dev       # 개발 서버
npm run build     # dist/ 생성 (GitHub Pages 하위 경로 /spellary/)
npm run preview
```

`main` 브랜치에 push하면 GitHub Actions가 빌드해 GitHub Pages에 배포합니다.
