# Pipnori

[English](README_EN.md) · [사용 설명서](site/public/manual.html) · [개발과 배포](CONTRIBUTING.md)

바탕화면 친구를 클릭해 메모, 할 일, 타이머를 엽니다. 로그인 없이 로컬에서 동작하는 Windows와 macOS용 데스크톱 위젯입니다.

![Pip이 움직이는 모습](site/public/motion.gif)
![메인 화면](site/public/screen.png)

## 사용하기

공개 릴리스가 있는 경우 Releases에서 운영체제에 맞는 실행 파일과 SHA256SUMS.txt를 확인하세요. Windows 10/11 x64는 무설치 EXE 또는 압축 해제한 ZIP, Mac은 칩 종류에 맞는 DMG/ZIP 또는 Universal을 사용합니다. 이 빌드 구성은 Windows 미서명, Mac 로컬 임시 서명이며 공증되지 않습니다. 보안 기능을 해제하지 마세요.

- 오른쪽 상단에서 친구를 관리합니다. 개인 PNG, GIF, APNG, WebP 또는 스프라이트를 사용하세요.
- 클릭·더블클릭·우클릭, 행동, 크기와 빈도를 지정할 수 있습니다. 없는 동작은 대기로 돌아갑니다.
- 메모 검색과 고정, 반복 할 일, 집중 및 휴식, 달력과 일정, 시계, D-Day, 계산기, 스톱워치를 지원합니다.
- 로그인 시 실행은 선택입니다. 트레이 또는 메뉴 막대에서 종료 및 복구할 수 있습니다.
- 사용자 데이터는 로컬에 두고, 업데이트 조회에 동의한 경우에만 앱에서 GitHub를 조회합니다. 파일을 자동 교체하지 않습니다.

![캐릭터 설정](site/public/studio.png)

## 개발

Node 22.22.3에서 `npm ci`, `npm start`. 로컬 사이트는 `npm run site` 후 루프백 4147번 포트입니다.
Electron + TypeScript를 사용해 시스템 WebView 버전에 의존하지 않고 애니메이션 프레임을 디코딩합니다. 대신 창마다 Chromium 렌더러가 있어 저사양 환경에서는 친구 수를 줄이는 것을 권장합니다. 최대 8명까지 지원합니다. 다른 앱 창을 읽거나 촬영하지 않으며, 창 위 동작과 전체 화면 감지는 Pipnori 내부 창에 한합니다.

코드 [MIT](LICENSE) · 자체 제작 캐릭터 [CC0](ART-LICENSE.md) · [외부 리소스](THIRD_PARTY_NOTICES.md). 이름은 프로젝트명이며 등록상표 검토를 대신하지 않습니다.
