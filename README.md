# FIXEL Free

브라우저에서 바로 사용하는 무료 이미지 편집기입니다. 배경 제거, 보정, 크롭, 워터마크, 일괄 변환, 프로젝트 저장을 지원하며 대부분의 작업을 사용자 브라우저 안에서 처리합니다.

![FIXEL Free OG Image](./og-image.png)

## 현재 상태

- 버전: v5.0.2
- 배포 형태: 정적 웹앱
- 권장 배포: GitHub + Vercel
- 빌드 과정: 없음
- 서버 API: 없음
- 공개 단계: 공개 베타 가능

## 핵심 기능

### 이미지 편집

- JPG, PNG, WebP 업로드
- 드래그 앤 드롭
- 밝기, 대비, 채도, 색온도, 흐림
- 자동 대비, 자동 화이트밸런스
- 흑백, 세피아
- 회전, 반전, 크롭
- 이미지 크기 변경
- 배경색과 캔버스 여백 추가

### 배경 제거

- 클릭한 색상 기반 배경 제거
- MODNet 기반 브라우저 내 AI 인물 배경 제거
- 지우개와 복원 브러시
- 제거 후 투명 경계 보정

### 워터마크

- 텍스트 워터마크
- 로고 이미지 워터마크
- 위치, 크기, 색상, 투명도 설정
- 캔버스에서 직접 드래그 배치
- 일괄 워터마크

### 프로젝트와 작업 관리

- `.fixel` 프로젝트 저장·불러오기
- IndexedDB 최근 작업 자동 저장
- 최근 작업 최대 6개 보관
- 최대 24단계 편집 히스토리
- 실행 취소·다시 실행

### 일괄 처리

- 최대 50개 이미지 선택
- 일괄 리사이즈
- JPG, PNG, WebP 변환
- 텍스트·로고 워터마크
- 브라우저 내부 ZIP 생성

### 내보내기

- PNG, JPG, WebP
- 품질 설정
- 투명 배경
- 상품 이미지 1000×1000
- Instagram 1080×1080
- Instagram 세로 1080×1350
- 스토리·릴스 1080×1920
- 광고·링크 1200×628

## 프로젝트 구조

```text
FIXEL-Free-v5.0.2/
├── index.html
├── styles.css
├── app.js
├── ai-bg.js
├── manifest.json
├── sw.js
├── vercel.json
├── og-image.png
├── README.md
├── context-notes.md
├── checklist.md
├── User manual.md
├── CHANGELOG.md
├── TEST_REPORT.md
└── THIRD_PARTY_NOTICES.md
```

## 로컬 실행

파일을 직접 더블클릭하지 말고 HTTP 서버로 실행하십시오. 서비스 워커, IndexedDB, 동적 AI 모듈이 정상적인 웹 출처를 필요로 합니다.

```bash
python3 -m http.server 8080
```

브라우저에서 다음 주소를 엽니다.

```text
http://localhost:8080
```

Node.js가 설치되어 있다면 다음 방식도 가능합니다.

```bash
npx serve .
```

## GitHub 업로드

```bash
git init
git add .
git commit -m "Release FIXEL Free v5 public beta"
git branch -M main
git remote add origin https://github.com/USERNAME/fixel-free.git
git push -u origin main
```

저장소 최상단에 `index.html`이 있어야 합니다. ZIP 파일 자체를 저장소에 올리지 마십시오.

## Vercel 배포

Vercel에서 GitHub 저장소를 가져온 뒤 다음과 같이 설정합니다.

```text
Framework Preset: Other
Root Directory: ./
Build Command: 비워두기
Output Directory: 비워두기
Install Command: 비워두기
```

`main` 브랜치에 푸시하면 Vercel이 자동으로 재배포합니다.

## OG 이미지

프로젝트 루트의 `og-image.png`는 1200×630입니다.

`index.html`에는 다음 형식의 메타 태그가 포함되어 있습니다.

```html
<meta property="og:image" content="/og-image.png" />
<meta property="og:image:width" content="1200" />
<meta property="og:image:height" content="630" />
```

배포 도메인이 확정되면 공유 호환성을 높이기 위해 절대 URL 사용을 권장합니다.

```html
<meta property="og:image" content="https://example.com/og-image.png" />
```

## 키보드 단축키

| 단축키 | 기능 |
|---|---|
| `Ctrl/Command + Z` | 실행 취소 |
| `Ctrl/Command + Shift + Z` | 다시 실행 |
| `Ctrl/Command + S` | `.fixel` 프로젝트 저장 |
| `Ctrl/Command + E` | 이미지 내보내기 |
| `C` | 크롭 |
| `E` | 지우개 |
| `R` | 복원 브러시 |
| `B` | 색상 기반 배경 제거 |
| `V` | 캔버스 이동 |
| `0` | 화면 맞춤 |
| `1` | 100% 보기 |
| `+` / `-` | 확대 / 축소 |

## 개인정보 처리 방식

- 일반 편집 작업은 브라우저에서 수행합니다.
- 업로드한 이미지를 별도 이미지 편집 서버로 전송하지 않습니다.
- AI 배경 제거에 필요한 런타임과 모델 파일은 외부 CDN 및 Hugging Face Hub에서 내려받습니다.
- AI 추론은 브라우저에서 실행됩니다.
- 최근 작업은 현재 브라우저의 IndexedDB에 저장됩니다.
- `.fixel`, 이미지, ZIP 결과물은 브라우저에서 생성됩니다.

## 지원 범위와 제한

- AI 배경 제거는 인물 중심입니다.
- 상품, 동물, 복잡한 오브젝트에는 결과가 부정확할 수 있습니다.
- 첫 AI 실행은 모델 다운로드로 시간이 걸릴 수 있습니다.
- 저사양 모바일에서는 AI 추론이 느릴 수 있습니다.
- PSD, RAW, HEIC는 지원하지 않습니다.
- 레이어와 비파괴 마스크는 지원하지 않습니다.
- 긴 변 4096px 초과 이미지는 안정성을 위해 축소될 수 있습니다.
- 자동 저장은 브라우저 데이터 삭제 시 사라집니다.
- 장기 보관은 `.fixel` 파일 저장을 사용해야 합니다.

## 검증 상태

다음 항목을 Chromium 기반 브라우저 테스트로 확인했습니다.

- 이미지 업로드
- 기본 편집
- 실행 취소·다시 실행
- 자동 저장 생성·복원
- 프로젝트 저장·불러오기
- 히스토리 이동
- AI 마스크 합성
- 가장자리 보정
- 일괄 변환
- 일괄 워터마크
- ZIP 무결성
- 1000×1000 프리셋 출력
- JavaScript 콘솔 오류 0건

상세 내용은 [TEST_REPORT.md](./TEST_REPORT.md)를 참고하십시오.

## 관련 문서

- [프로젝트 컨텍스트 노트](./context-notes.md)
- [배포 및 운영 체크리스트](./checklist.md)
- [사용자 매뉴얼](./User%20manual.md)
- [변경 기록](./CHANGELOG.md)
- [테스트 보고서](./TEST_REPORT.md)
- [오픈소스 고지](./THIRD_PARTY_NOTICES.md)

## 다음 개발 후보

1. 상품·동물 범용 배경 제거
2. 자동 피사체 선택
3. 선택 영역 도구
4. 비파괴 레이어·마스크
5. 모바일 브러시 UX 개선
6. 상품 사진 전용 일괄 워크플로
7. 계정과 클라우드 프로젝트 동기화

현재 우선순위는 추가 기능 개발보다 공개 베타 배포와 실제 사용자 검증입니다.


## v5.0.1 레이아웃 패치

- 큰 이미지 로드 시 좌/우 패널이 이미지 높이에 끌려가던 문제 수정
- viewport 높이 고정, sidebar 독립 스크롤, canvas 레이아웃 격리

## v5.0.2 캔버스 이동 패치

- `V` 이동 도구: 중앙 작업 영역에서 드래그해 캔버스 이동
- 다른 편집 도구 사용 중 `Space`를 누르는 동안 임시 손 도구 활성화
- `Space + 드래그`: 중앙 캔버스만 이동
- 우측 보정 패널의 슬라이더/숫자 컨트롤에 포커스가 남아 있어도 Space가 sidebar 스크롤로 전달되지 않음
- 텍스트 입력·선택 상자에서는 Space의 기본 입력 동작 유지
- Space 해제 후 크롭/지우개/복원 등 기존 선택 도구로 즉시 복귀

