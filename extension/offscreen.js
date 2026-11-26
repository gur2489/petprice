// 확장 프로그램 안의 보이지 않는 작업 페이지: 쿠팡 상세 이미지를 받아 글자(OCR)를 읽고 성분 수치를 찾는다.
// - 관리자가 연 쿠팡 페이지에 있던 이미지 주소만 받는다 (content.js 가 모아 보낸다)
// - 글자 읽기는 브라우저 안에서 Tesseract(오픈소스 OCR)로 한다. 외부 AI 서비스로 보내지 않는다.
// - 세로로 긴 상세 이미지는 조각으로 나눠 읽고, 성분 글자가 가장 많이 나온 조각의 위치를 함께 돌려준다 (관리자 확인 화면이 그 부분을 보여 준다)
/* global Tesseract, parseNutrition */

const SLICE = 1600; // 조각 높이(px)
const OVERLAP = 120; // 조각 사이 겹침 (줄이 잘리지 않게)
let workerPromise = null;

function getWorker() {
  workerPromise ??= Tesseract.createWorker("kor+eng", 1, {
    workerPath: chrome.runtime.getURL("vendor/tesseract/worker.min.js"),
    corePath: chrome.runtime.getURL("vendor/tesseract/"),
    langPath: chrome.runtime.getURL("vendor/tesseract/lang"),
    workerBlobURL: false,
    cacheMethod: "none",
    gzip: true,
  });
  return workerPromise;
}

// 표가 있는 성분표는 레이아웃 방식에 따라 읽히는 줄이 달라서 두 방식으로 읽는다 (시험: 4번이 표를 가장 잘 읽고, 11번이 빠진 칸을 보완)
const PASSES = ["4", "11"];

async function readImage(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`이미지 ${res.status}`);
  const bmp = await createImageBitmap(await res.blob());
  const w = await getWorker();
  // 상세 이미지는 보통 가로 800px 안팎이라 글자가 작다. 2배로 키워 읽으면 숫자를 덜 틀린다
  const scale = bmp.width < 1200 ? 2 : 1;
  const out = [];
  for (let y = 0; y < bmp.height; y += SLICE - OVERLAP) {
    const h = Math.min(SLICE, bmp.height - y);
    if (h < 40) break;
    const canvas = new OffscreenCanvas(bmp.width * scale, h * scale);
    const ctx = canvas.getContext("2d");
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(bmp, 0, y, bmp.width, h, 0, 0, bmp.width * scale, h * scale);
    const blob = await canvas.convertToBlob({ type: "image/png" });
    const texts = [];
    for (const psm of PASSES) {
      await w.setParameters({ tessedit_pageseg_mode: psm, preserve_interword_spaces: "1" });
      const { data } = await w.recognize(blob);
      texts.push(data.text || "");
    }
    out.push({ y, h, texts });
    if (y + h >= bmp.height) break;
  }
  return { width: bmp.width, height: bmp.height, slices: out };
}

/** 두 방식으로 읽은 값을 합친다. 서로 다르게 읽힌 칸은 비워 둔다 (관리자가 이미지를 보고 채운다) */
function merge(texts, hint) {
  const results = texts.map((t) => parseNutrition(t, hint));
  const values = {};
  const conflicts = [];
  for (const r of results)
    for (const [k, v] of Object.entries(r.values)) {
      if (conflicts.includes(k)) continue;
      if (values[k] === undefined) values[k] = v;
      else if (values[k] !== v) {
        delete values[k];
        conflicts.push(k);
      }
    }
  const ingredients = results.map((r) => r.ingredients).find(Boolean) || null;
  return { values, ingredients, conflicts, found: Object.keys(values).length };
}

async function run(job) {
  const results = [];
  for (const url of job.urls) {
    try {
      const img = await readImage(url);
      // 이미지 전체 글자로 수치를 찾고, 수치가 가장 많이 나온 조각을 '보여 줄 위치'로 쓴다
      // 상품명·건식 여부로 여러 표 중 이 상품의 표를 고른다
      const hint = { name: job.name || "", dry: true };
      const parsed = merge(PASSES.map((_, i) => img.slices.map((s) => s.texts[i]).join("\n")), hint);
      if (parsed.found === 0) {
        // 원인 분석용: 수치를 못 찾은 이미지도 크기와 읽은 글자 앞부분을 남긴다
        results.push({ imageUrl: url, found: 0, debugText: `[${img.width}x${img.height}] ` + (img.slices[0]?.texts[0] || "").slice(0, 280) });
        continue;
      }
      let best = img.slices[0];
      let bestN = -1;
      for (const s of img.slices) {
        const n = merge(s.texts, hint).found;
        if (n > bestN) {
          best = s;
          bestN = n;
        }
      }
      results.push({
        imageUrl: url,
        crop: { y: best.y, h: best.h, width: img.width, height: img.height },
        values: parsed.values,
        ingredients: parsed.ingredients,
        text: (parsed.conflicts.length ? `[두 번 읽은 값이 달라 비워 둔 칸: ${parsed.conflicts.join(", ")}]\n` : "") + best.texts[0].slice(0, 3000),
        found: parsed.found,
      });
    } catch (e) {
      results.push({ imageUrl: url, error: String(e) });
    }
  }
  return results;
}

chrome.runtime.onMessage.addListener((msg) => {
  if (msg?.type !== "ocr-run" || msg.target !== "offscreen") return;
  run(msg.job).then((results) => chrome.runtime.sendMessage({ type: "ocr-done", job: msg.job, results }));
});
