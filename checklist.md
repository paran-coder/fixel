## v5.2.1 서비스워커 갱신 패치 체크리스트

- [x] 기존 v5.2.0 소스 보존
- [x] 서비스워커 cache-first 원인 확인
- [x] network-first 전략 적용
- [x] 오프라인 캐시 폴백 유지
- [x] `updateViaCache: 'none'` 적용
- [x] 페이지 로드 직후 서비스워커 업데이트 확인
- [x] 편집 중 자동 새로고침 방지
- [x] 서비스워커 캐시 버전 v5.2.1 갱신
- [x] JavaScript 문법 검사
- [ ] 실제 배포 후 새 버전 전환 확인


## v5.2.0 캔버스 내비게이션 작업 체크리스트

- [x] 작업 시작 전 기존 v5.0.2 소스 보존
- [x] context-notes.md / checklist.md / README.md / User manual.md 작업 범위 기록
- [x] 일반 휠 확대/축소 구현
- [x] 포인터 기준 줌 앵커 구현
- [x] 기본 상태 직접 드래그 Pan 구현
- [x] `V` Pan 회귀 테스트
- [x] `Space + 드래그` 회귀 테스트
- [x] 크롭·지우개·복원 브러시 충돌 테스트
- [x] 큰 이미지에서 줌+Pan 테스트
- [x] JavaScript 문법 검사
- [x] Service Worker 캐시 버전 갱신
- [x] 최종 ZIP 생성 및 무결성 검사

# FIXEL Free 배포 및 운영 체크리스트

이 문서는 GitHub 업로드, Vercel 배포, 공개 베타 전후 검증에 사용합니다.

## 1. 저장소 업로드 전

- [ ] 프로젝트 루트에 `index.html`이 있다.
- [ ] `styles.css`, `app.js`, `ai-bg.js`가 있다.
- [ ] `manifest.json`, `sw.js`, `vercel.json`이 있다.
- [ ] `og-image.png`가 정확히 1200×630이다.
- [ ] `README.md`, `context-notes.md`, `checklist.md`, `User manual.md`가 있다.
- [ ] `CHANGELOG.md`, `TEST_REPORT.md`, `THIRD_PARTY_NOTICES.md`가 있다.
- [ ] ZIP 파일 자체가 아니라 압축을 푼 파일을 저장소에 올린다.
- [ ] API 키, 비밀번호, 개인 경로가 코드에 포함되지 않았다.
- [ ] 브라우저 콘솔 오류가 없다.

## 2. GitHub 업로드

- [ ] 새 GitHub 저장소를 생성했다.
- [ ] 기본 브랜치를 `main`으로 설정했다.
- [ ] 저장소 최상단에 프로젝트 파일을 올렸다.
- [ ] 첫 커밋 메시지를 작성했다.
- [ ] `main` 브랜치 푸시가 성공했다.
- [ ] 저장소에서 `index.html`이 바로 보인다.

예시:

```bash
git init
git add .
git commit -m "Release FIXEL Free v5 public beta"
git branch -M main
git remote add origin https://github.com/USERNAME/fixel-free.git
git push -u origin main
```

## 3. Vercel 프로젝트 설정

- [ ] Vercel에서 GitHub 저장소를 가져왔다.
- [ ] Framework Preset을 `Other`로 선택했다.
- [ ] Root Directory를 `./`로 설정했다.
- [ ] Build Command를 비워뒀다.
- [ ] Install Command를 비워뒀다.
- [ ] Output Directory를 비워뒀다.
- [ ] 첫 배포가 성공했다.
- [ ] 생성된 배포 URL로 접속했다.

## 4. 기본 페이지 점검

- [ ] 페이지가 흰 화면 없이 열린다.
- [ ] CSS가 정상 적용된다.
- [ ] 아이콘과 버튼이 정상 표시된다.
- [ ] 모바일 화면에서 가로 스크롤이 과도하게 생기지 않는다.
- [ ] 브라우저 개발자 도구에서 404 오류가 없다.
- [ ] `/manifest.json`이 열린다.
- [ ] `/sw.js`가 열린다.
- [ ] `/og-image.png`가 열린다.

## 5. 핵심 편집 기능 점검

- [ ] JPG 업로드가 된다.
- [ ] PNG 업로드가 된다.
- [ ] WebP 업로드가 된다.
- [ ] 드래그 앤 드롭 업로드가 된다.
- [ ] 밝기 조정이 된다.
- [ ] 대비 조정이 된다.
- [ ] 채도 조정이 된다.
- [ ] 자동 대비가 된다.
- [ ] 자동 화이트밸런스가 된다.
- [ ] 회전과 반전이 된다.
- [ ] 크롭이 된다.
- [ ] 색상 기반 배경 제거가 된다.
- [ ] 지우개가 된다.
- [ ] 복원 브러시가 된다.
- [ ] 배경색 적용이 된다.
- [ ] 여백 추가가 된다.
- [ ] 텍스트 워터마크가 된다.
- [ ] 로고 워터마크가 된다.
- [ ] 워터마크 드래그 배치가 된다.

## 6. AI 배경 제거 점검

- [ ] 첫 실행 시 모델 다운로드 상태가 표시된다.
- [ ] 다운로드 실패 시 오류 메시지가 나온다.
- [ ] 인물 사진에서 배경이 투명해진다.
- [ ] 결과에 검은 배경이 생기지 않는다.
- [ ] 가장자리 보정이 적용된다.
- [ ] 가장자리 보정 후 실행 취소가 된다.
- [ ] 저사양 모바일에서 페이지 전체가 멈추지 않는다.
- [ ] AI 실패 후 다른 편집 기능을 계속 사용할 수 있다.

## 7. 프로젝트와 자동 저장 점검

- [ ] `.fixel` 프로젝트 저장이 된다.
- [ ] 저장한 `.fixel` 파일을 다시 열 수 있다.
- [ ] 이미지 크기와 보정값이 복원된다.
- [ ] 최근 작업 목록에 썸네일이 생긴다.
- [ ] 새로고침 후 최근 작업을 다시 열 수 있다.
- [ ] 최근 작업 개별 삭제가 된다.
- [ ] 최근 작업 전체 삭제가 된다.
- [ ] 시크릿 모드에서는 저장 제한 안내가 적절하다.

## 8. 히스토리와 단축키 점검

- [ ] 실행 취소가 된다.
- [ ] 다시 실행이 된다.
- [ ] 히스토리 항목 클릭 시 해당 상태로 이동한다.
- [ ] `Ctrl/Command + Z`가 된다.
- [ ] `Ctrl/Command + Shift + Z`가 된다.
- [ ] `Ctrl/Command + S`가 된다.
- [ ] `Ctrl/Command + E`가 된다.
- [ ] `C`, `E`, `R`, `B`, `V` 단축키가 입력창과 충돌하지 않는다.
- [ ] `0`, `1`, `+`, `-` 확대 단축키가 된다.

## 9. 내보내기 점검

- [ ] PNG 저장이 된다.
- [ ] JPG 저장이 된다.
- [ ] WebP 저장이 된다.
- [ ] JPG 투명 영역이 지정한 배경색으로 채워진다.
- [ ] 상품 이미지 1000×1000 프리셋이 정확하다.
- [ ] Instagram 1080×1080 프리셋이 정확하다.
- [ ] Instagram 1080×1350 프리셋이 정확하다.
- [ ] 스토리·릴스 1080×1920 프리셋이 정확하다.
- [ ] 광고·링크 1200×628 프리셋이 정확하다.
- [ ] 전체 표시 방식의 여백이 정상이다.
- [ ] 영역 채우기 방식의 크롭이 정상이다.

## 10. 일괄 편집 점검

- [ ] 이미지 여러 장을 선택할 수 있다.
- [ ] 최대 50개 제한이 동작한다.
- [ ] 동일한 크기로 변환된다.
- [ ] 비율 유지가 된다.
- [ ] 텍스트 워터마크가 전체 이미지에 적용된다.
- [ ] 로고 워터마크가 전체 이미지에 적용된다.
- [ ] 중복 파일명이 자동 처리된다.
- [ ] ZIP 파일이 정상적으로 열린다.
- [ ] 일부 파일 실패 시 전체 작업이 중단되지 않는다.

## 11. OG 및 공유 미리보기 점검

- [ ] `index.html`에 `property="og:image"`가 있다.
- [ ] `og:image` 경로가 `/og-image.png`로 설정돼 있다.
- [ ] `og:image:width`가 `1200`이다.
- [ ] `og:image:height`가 `630`이다.
- [ ] `twitter:card`가 `summary_large_image`다.
- [ ] 실제 도메인 확정 후 OG 이미지 절대 URL을 적용했다.
- [ ] 카카오톡 공유 미리보기를 확인했다.
- [ ] Facebook Sharing Debugger에서 확인했다.
- [ ] X Card Validator 또는 실제 게시물로 확인했다.

## 12. 서비스 워커 점검

- [ ] 새 배포 후 강력 새로고침으로 최신 버전이 보인다.
- [ ] `sw.js` 캐시 버전이 최신이다.
- [ ] `og-image.png`가 캐시 목록에 포함돼 있다.
- [ ] 외부 AI 모델 요청이 서비스 워커 때문에 실패하지 않는다.
- [ ] 오프라인에서 기본 UI가 열린다.
- [ ] 이전 버전 캐시가 삭제된다.

## 13. 공개 베타 전 필수 문서

- [ ] README가 최신이다.
- [ ] 사용자 매뉴얼이 최신이다.
- [ ] 오픈소스 고지가 최신이다.
- [ ] 개인정보 처리방침을 추가했다.
- [ ] 이용약관을 추가했다.
- [ ] 문의 또는 오류 신고 방법을 추가했다.
- [ ] 지원 브라우저를 안내했다.
- [ ] AI 모델 최초 다운로드 안내가 있다.

## 14. 공개 후 24시간 점검

- [ ] 실제 사용자 3명 이상이 업로드를 완료했다.
- [ ] 내보내기 성공 여부를 확인했다.
- [ ] AI 모델 다운로드 오류를 확인했다.
- [ ] 모바일 브라우저 오류를 확인했다.
- [ ] Vercel 로그에 반복 오류가 없는지 확인했다.
- [ ] OG 이미지가 캐시되어 정상 노출되는지 확인했다.
- [ ] 사용자 피드백을 한 곳에 정리했다.

## 15. 공개 베타 판단 기준

- [ ] 업로드 후 내보내기 완료율 50% 이상
- [ ] 첫 결과까지 평균 3분 이내
- [ ] 치명적 오류율 2% 이하
- [ ] AI 배경 제거 완료율 70% 이상
- [ ] 7일 내 재방문율 15% 이상

위 수치는 업계 표준이 아니라 초기 제품 판단을 위한 내부 목표입니다.


## v5.0.1 큰 이미지 사이드바 스크롤 패치

### 작업 전
- [x] context-notes.md 생성 및 기록
- [x] checklist.md 생성 및 기록
- [x] README.md 작업 상태 기록
- [x] User manual.md 생성 및 기록

### 분석·수정
- [x] Grid/Flex intrinsic height 원인 확인
- [x] app shell viewport 높이 격리
- [x] 좌/우 sidebar 독립 스크롤 적용
- [x] workspace `min-height: 0` 적용
- [x] canvas-stage 크기 격리
- [x] Grid row `minmax(0, 1fr)` 적용
- [x] 서비스 워커 cache v5.0.1 갱신

### 검증
- [x] 패치 전 큰 캔버스에서 sidebar 스크롤 불가 재현
- [x] 패치 후 좌측 sidebar `scrollTop=500` 정상
- [x] 패치 후 우측 sidebar `scrollTop=500` 정상
- [x] body 높이가 viewport를 넘지 않음
- [x] 중앙 canvas-stage가 독립 스크롤됨
- [x] app.js 문법 검사
- [x] ai-bg.js 문법 검사
- [x] sw.js 문법 검사
- [x] manifest.json / vercel.json JSON 검사
- [x] 최종 ZIP 생성


## v5.0.2 캔버스 이동 패치

### 문서 선행
- [x] context-notes.md 작업 범위 기록
- [x] checklist.md 검증 항목 기록
- [x] README.md 작업 상태 기록
- [x] User manual.md 사용 흐름 기록

### 분석·수정
- [x] 기존 Space Pan 미구현 원인 확인
- [x] `state.spacePanning` 추가
- [x] Space 기본 스크롤 `preventDefault()` 처리
- [x] range/number/button 포커스 상태 Space Pan 처리
- [x] 텍스트 입력 컨트롤 Space 예외 처리
- [x] `canvasStage` 전체 Pan 입력 영역 적용
- [x] 포인터 캡처 기반 드래그 이동
- [x] V 이동 도구와 Space 임시 이동 엔진 통합
- [x] Space 해제 시 기존 편집 도구 복원
- [x] 창 blur 시 stuck Pan 상태 방지
- [x] Pan 커서/touch-action 상태 적용
- [x] 서비스 워커 cache v5.0.2 갱신

### 회귀 검증
- [x] 1124×4096 이미지 업로드
- [x] 100% 확대 시 중앙 스크롤 영역 생성
- [x] 우측 sidebar `scrollTop=220` 상태 유지
- [x] 밝기 슬라이더 포커스 상태에서 Space 기본 스크롤 차단
- [x] Space+드래그 중앙 Pan
- [x] V 이동 도구 드래그 Pan
- [x] textarea Space 입력 예외
- [x] 지우개 동작 유지
- [x] 복원 브러시 동작 유지
- [x] 크롭 드래그 동작 유지
- [x] 크롭 선택 중 Space 임시 Pan 충돌 없음
- [x] Runtime/Console 오류 0건
- [x] app.js / ai-bg.js / sw.js 문법 검사
- [x] manifest.json / vercel.json JSON 검사
- [x] 최종 ZIP 무결성 검사


## v5.2.0 검증

- [x] 240×160 작은 이미지 초기 중앙 표시
- [x] 작은 이미지 일반 드래그 자유 이동
- [x] 일반 휠 부드러운 포인터 중심 줌
- [x] Alt + 휠 미세 줌
- [x] 포인터 앵커 오차 2px 이내
- [x] 1800×3000 큰 이미지 스크롤 Pan 유지
- [x] Space 임시 Pan에서 우측 패널 스크롤 위치 유지
- [x] 크롭 도구 회귀 테스트
- [x] 우측 패널 위 휠이 캔버스 줌을 변경하지 않음
- [x] JavaScript 문법 검사
- [x] 서비스 워커 캐시 v5.2.0
- [x] OG 이미지 태그 유지
