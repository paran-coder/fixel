# 제3자 소프트웨어 및 모델 고지

FIXEL Free v4의 일반 이미지 편집 기능은 프로젝트 자체 JavaScript로 구현되어 있습니다. AI 인물 배경 제거 기능은 실행 시 다음 외부 오픈소스 구성 요소를 동적으로 불러옵니다.

## Transformers.js

- 프로젝트: Hugging Face Transformers.js
- 사용 버전: `@huggingface/transformers@3.8.1`
- 용도: 브라우저에서 ONNX 모델 로드 및 추론
- 라이선스: Apache License 2.0
- 프로젝트: https://github.com/huggingface/transformers.js
- 라이선스 원문: https://www.apache.org/licenses/LICENSE-2.0

## Xenova/modnet

- 모델: `Xenova/modnet`
- 용도: 인물 사진 배경 매팅
- 라이선스: Apache License 2.0
- 모델 카드: https://huggingface.co/Xenova/modnet
- 라이선스 원문: https://www.apache.org/licenses/LICENSE-2.0

각 구성 요소의 저작권은 해당 저작권자와 기여자에게 있습니다. FIXEL Free는 해당 프로젝트나 저작권자의 보증 또는 공식 후원을 의미하지 않습니다.
