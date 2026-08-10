# FIXEL Free v5.2.1 검증 보고서

## 서비스워커 캐시 패치

- `sw.js` 문법 검사 통과
- `app.js` 문법 검사 통과
- 캐시 키 `fixel-free-v5.2.1` 확인
- 동일 출처 GET 요청에 network-first 적용 확인
- 네트워크 실패 시 캐시 폴백 코드 확인
- 서비스워커 등록에 `updateViaCache: 'none'` 적용 확인
- 로드 직후 `registration.update()` 호출 확인
- 편집 중 자동 새로고침 대신 안내 토스트 분기 확인
- Node VM 모의 서비스워커 테스트 통과: 온라인 network-first / 오프라인 asset cache fallback / navigation index fallback

---

# FIXEL Free v5.2.0 검증 보고서

검증일: 2026-08-10  
검증 환경: Chromium Headless, 1440×900 viewport, 1800×3000 PNG

## 캔버스 탐색 검증

| 항목 | 결과 | 측정/확인 |
|---|---|---|
| 기본 상태 직접 드래그 Pan | 통과 | scroll delta `+120 / +100` |
| 일반 마우스 휠 줌 | 통과 | 보조키 없이 `100% → 120%` |
| 포인터 중심 줌 X 오차 | 통과 | 원본 좌표 `-0.06px` |
| 포인터 중심 줌 Y 오차 | 통과 | 원본 좌표 `+0.04px` |
| `V` 이동 도구 Pan | 통과 | `+55 / +45` |
| `V` 해제 후 기본 드래그 | 통과 | `+40 / +35` |
| 크롭 우선순위 | 통과 | stage scroll 변화 0, selection 생성 |
| 크롭 + Space 임시 Pan | 통과 | Pan 후 크롭 도구 유지 |
| 지우개 회귀 | 통과 | alpha `255 → 0` |
| 복원 브러시 회귀 | 통과 | alpha `0 → 255` |
| 우측 패널 휠 | 통과 | 줌 `22% → 22%`, sidebar `120 → 340` |
| Runtime/Console 오류 | 통과 | 0건 |

## 정적 검사

- `app.js`: Node.js 문법 검사 통과
- `ai-bg.js`: Node.js 문법 검사 통과
- `sw.js`: Node.js 문법 검사 통과
- `manifest.json`: JSON 파싱 통과
- `vercel.json`: JSON 파싱 통과
- Open Graph `property="og:image"` 및 `og-image.png` 유지 확인

---

# FIXEL Free v5.0.2 검증 보고서

검증일: 2026-08-10  
검증 환경: Chromium 144 Headless, 1440×760 viewport, 1124×4096 PNG

## 캔버스 이동 회귀 검증

| 항목 | 결과 | 측정/확인 |
|---|---|---|
| 이미지 업로드 | 통과 | 1124×4096 |
| 100% 확대 중앙 영역 | 통과 | client 845×595 / scroll 1204×4176 |
| 우측 sidebar 스크롤 유지 | 통과 | `scrollTop 220 → 220` |
| range 포커스 + Space | 통과 | sidebar 기본 스크롤 차단 |
| Space+드래그 Pan | 통과 | `[160,900] → [280,1040]` |
| V 이동 도구 Pan | 통과 | `[280,1040] → [190,940]` |
| Space 해제 상태 복원 | 통과 | 임시 Pan 클래스 제거 |
| textarea Space 입력 | 통과 | `A → A `, Pan 비활성 |
| 지우개 | 통과 | alpha `255 → 0` |
| 복원 브러시 | 통과 | alpha `0 → 255` |
| 크롭 | 통과 | 110×90px selection |
| 크롭 + Space 임시 Pan | 통과 | selection 유지, stage만 이동 |
| Runtime/Console 오류 | 통과 | 0건 |

## 정적 검사

- `app.js`: Node.js 문법 검사 통과
- `ai-bg.js`: Node.js 문법 검사 통과
- `sw.js`: Node.js 문법 검사 통과
- `manifest.json`: JSON 파싱 통과
- `vercel.json`: JSON 파싱 통과

---

# FIXEL Free v5.0.1 검증 보고서

검증일: 2026-08-10  
검증 환경: Chromium Headless, 큰 캔버스 레이아웃 회귀 테스트

## v5.0.1 핵심 레이아웃 검증

| 항목 | 패치 전 | 패치 후 |
|---|---:|---:|
| viewport 높이 | 761px | 761px |
| app-shell 높이 | 697px | 697px |
| body scrollHeight | 4331px | 761px |
| 좌측 sidebar 높이 | 4267px | 697px |
| 좌측 sidebar scrollTop 설정값 | 0 | 500 |
| 우측 sidebar 높이 | 4267px | 697px |
| 우측 sidebar scrollTop 설정값 | 0 | 500 |
| workspace 높이 | 4267px | 697px |
| canvas-stage 높이 | 4176px | 606px |
| canvas-stage scrollHeight | 4176px | 4176px |

테스트 캔버스는 `1124×4096`으로 설정했습니다. 패치 후 원본 캔버스 높이는 중앙 영역의 내부 scrollHeight로만 유지되고, 좌·우 사이드바 및 전체 페이지 높이를 확장하지 않았습니다.

## 정적 검사

- `app.js`: Node.js 문법 검사
- `ai-bg.js`: Node.js 문법 검사
- `sw.js`: Node.js 문법 검사
- `manifest.json`: JSON 파싱 검사
- `vercel.json`: JSON 파싱 검사

---

# FIXEL Free v5 검증 보고서

검증일: 2026-07-18  
검증 환경: Chromium Headless, 1550×980 viewport

## 정적 검사

| 항목 | 결과 |
|---|---|
| `app.js` 문법 검사 | 통과 |
| `ai-bg.js` 문법 검사 | 통과 |
| `sw.js` 문법 검사 | 통과 |
| HTML ID 중복 | 0건 |
| JavaScript에서 참조하지만 HTML에 없는 ID | 0건 |

## 브라우저 통합 검사

| 항목 | 결과 |
|---|---|
| 이미지 업로드 | 통과 |
| 최근 작업 자동 저장 | 통과 |
| 최근 작업 목록 표시 | 통과 |
| 자동 저장 작업 다시 열기 | 통과 |
| 히스토리 작업명 표시 | 통과 |
| 히스토리 항목 클릭 실행 취소 | 통과 |
| 이동 도구 단축키 | 통과 |
| 100%·확대 단축키 | 통과 |
| AI 마스크 알파 합성 | 통과 |
| 투명 경계 보정 | 통과 |
| 1000×1000 내보내기 프리셋 | 통과 |
| PNG 투명 여백 유지 | 통과 |
| `Ctrl/Command + S` 프로젝트 저장 | 통과 |
| 단축키 안내 대화상자 | 통과 |
| 브라우저 콘솔·페이지 오류 | 0건 |

## 측정값

- 자동 저장 최근 작업: `1개`
- 원본 이미지: `640×420`
- 회전 후 이미지: `420×640`
- 히스토리 복원 후 이미지: `640×420`
- 가장자리 보정 전 테스트 알파: `93`
- 가장자리 보정 후 테스트 알파: `0`
- 프리셋 출력: `1000×1000`
- PNG 좌상단 여백 알파: `0`
- 프로젝트 형식 버전: `5`

## 자동 저장 검증 범위

브라우저 테스트 페이지의 보안상 IndexedDB 접근 제한을 피하기 위해 IndexedDB 요청·트랜잭션 인터페이스와 호환되는 메모리 저장소를 주입하여 자동 저장 생성, 목록 조회, 프로젝트 열기 흐름을 검증했습니다.

배포 환경에서는 브라우저의 실제 IndexedDB가 사용됩니다. 실제 저장 가능 용량은 브라우저, 기기 여유 공간, 시크릿 모드와 개인정보 설정에 따라 달라집니다.

## AI 검증 범위

UI 진행 상태, AI 결과 Blob 처리, 원본 알파 채널 합성, 가장자리 후처리는 로컬 모의 추론 모듈로 통합 검증했습니다.

검증 환경의 외부 네트워크 정책 때문에 실제 CDN에서 Transformers.js를 가져오고 Hugging Face Hub에서 MODNet 모델을 내려받는 전체 경로는 자동 브라우저 테스트에서 실행하지 못했습니다.


## v5.2.0 캔버스 인터랙션 회귀 테스트

테스트 환경: Chromium headless, 1440×900 viewport.

- 작은 이미지: 240×160 PNG
  - 기본 드래그 이동: X +120px / Y +80px 정확히 반영
  - 휠 줌: 100% → 128%
  - 포인터 앵커 오차: X 0.0px / Y 0.0px
  - Alt + 휠: 128% → 149%
- 우측 패널 위 휠: 캔버스 줌 149% 유지, 패널 scrollTop 100 → 400
- 큰 이미지: 1800×3000 PNG, 100%
  - V 이동 도구 Pan: X -80px / Y +120px 스크롤 이동 확인
  - Space 임시 Pan 중 우측 패널 scrollTop 200 유지
  - 크롭 오버레이 생성 정상
- Runtime/Console 오류: 0건

정적 검사: `node --check app.js`, `node --check sw.js` 통과.
