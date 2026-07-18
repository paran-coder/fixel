const TRANSFORMERS_CDN = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1/+esm';
const MODEL_ID = 'Xenova/modnet';

let segmenterPromise = null;

function emit(onProgress, status, progress) {
  if (typeof onProgress === 'function') onProgress({ status, progress });
}

function loadBrowserImage(src) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('AI 합성용 이미지를 읽지 못했습니다.'));
    image.src = src;
  });
}

async function getSegmenter(onProgress) {
  if (globalThis.__FIXEL_AI_REMOVER__) return null;
  if (!segmenterPromise) {
    segmenterPromise = (async () => {
      emit(onProgress, 'AI 실행 모듈을 불러오는 중', 8);
      const { pipeline, env } = await import(TRANSFORMERS_CDN);
      env.allowLocalModels = false;
      emit(onProgress, '인물 분리 모델을 내려받는 중', 18);
      return pipeline('background-removal', MODEL_ID, {
        dtype: 'fp32',
        progress_callback: (event) => {
          if (!event) return;
          if (event.status === 'progress' && Number.isFinite(event.progress)) {
            const percent = event.progress <= 1 ? event.progress * 100 : event.progress;
            emit(onProgress, `모델 파일 ${Math.round(percent)}%`, 18 + Math.round(percent * 0.62));
          } else if (event.status === 'ready') {
            emit(onProgress, '모델 준비 완료', 82);
          }
        },
      });
    })().catch((error) => {
      segmenterPromise = null;
      throw error;
    });
  }
  return segmenterPromise;
}

async function composeMask(dataUrl, maskImage) {
  const original = await loadBrowserImage(dataUrl);
  const width = original.naturalWidth || original.width;
  const height = original.naturalHeight || original.height;

  const output = document.createElement('canvas');
  output.width = width;
  output.height = height;
  const outputContext = output.getContext('2d', { willReadFrequently: true });
  outputContext.drawImage(original, 0, 0, width, height);
  const source = outputContext.getImageData(0, 0, width, height);

  const maskCanvas = document.createElement('canvas');
  maskCanvas.width = width;
  maskCanvas.height = height;
  const maskContext = maskCanvas.getContext('2d', { willReadFrequently: true });
  maskContext.drawImage(maskImage.toCanvas(), 0, 0, width, height);
  const mask = maskContext.getImageData(0, 0, width, height).data;

  for (let index = 0; index < source.data.length; index += 4) {
    const matte = Math.max(mask[index], mask[index + 1], mask[index + 2]);
    source.data[index + 3] = Math.round(source.data[index + 3] * matte / 255);
  }
  outputContext.putImageData(source, 0, 0);

  return new Promise((resolve, reject) => {
    output.toBlob((blob) => blob ? resolve(blob) : reject(new Error('AI 결과 파일 생성에 실패했습니다.')), 'image/png');
  });
}

export async function removePortraitBackground(dataUrl, onProgress) {
  if (globalThis.__FIXEL_AI_REMOVER__) {
    return globalThis.__FIXEL_AI_REMOVER__(dataUrl, onProgress);
  }

  const segmenter = await getSegmenter(onProgress);
  emit(onProgress, '인물 영역을 분석하는 중', 86);
  const output = await segmenter(dataUrl);
  const mask = output?.[0];
  if (!mask) throw new Error('AI 마스크를 생성하지 못했습니다.');
  emit(onProgress, '투명 영역을 합성하는 중', 96);
  const blob = await composeMask(dataUrl, mask);
  emit(onProgress, '완료', 100);
  return blob;
}

export const aiModelInfo = Object.freeze({
  id: MODEL_ID,
  purpose: 'portrait-matting',
  license: 'Apache-2.0',
});
