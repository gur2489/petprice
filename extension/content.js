// 쿠팡 상품 페이지에서 총 중량·100g당 가격을 읽어 멍냥밥에 저장한다.
// 멍냥밥 관리자 목록에서 연 페이지(주소 끝 #mnbap=<상품id>)에서만 동작한다. 그 밖의 쿠팡 페이지는 읽지 않는다.
// 페이지를 자동으로 열거나 다른 페이지로 이동하지 않는다. 사람이 연 화면에 보이는 글자만 읽는다.
(() => {
  const ours = (location.hash.match(/mnbap=([\w-]+)/) || [])[1];
  if (!ours) return;

  const params = new URLSearchParams(location.search);
  const vendorItemId = params.get("vendorItemId");
  const itemId = params.get("itemId");
  const productId = (location.pathname.match(/products\/(\d+)/) || [])[1];

  const toast = (text, ok) => {
    const el = document.createElement("div");
    el.textContent = text;
    el.style.cssText = `position:fixed;z-index:2147483647;right:16px;bottom:16px;max-width:360px;padding:12px 16px;border-radius:12px;font:600 14px/1.4 sans-serif;color:#fff;background:${ok ? "#12a594" : "#e5483d"};box-shadow:0 4px 16px rgba(0,0,0,.2)`;
    document.body.appendChild(el);
  };
  const num = (s) => Number(String(s).replace(/,/g, ""));

  /** 화면 글자에서 값 읽기. 확실하지 않으면 null (엉뚱한 값을 저장하지 않는다) */
  function read() {
    const text = document.body.innerText;
    // 판매가 바로 옆에 붙은 단위 가격: "185,000원 (100g당 1,850원)"
    const m = text.match(/([\d,]+)\s*원\s*\(\s*([\d.]+)\s*(g|kg)\s*당\s*([\d,]+)\s*원\s*\)/i);
    if (!m) {
      // 가격 대신 품절·판매 종료 안내가 보이면 그 이유를 알린다 (매일 판매 확인이 이 상품을 다시 연결하거나 숨긴다)
      if (/일시\s*품절|품절\s*되었|판매가?\s*종료|판매\s*중지|존재하지\s*않는\s*상품|찾을\s*수\s*없는\s*상품/.test(text)) return { error: "쿠팡에서 품절·판매 종료로 보여요" };
      return null;
    }
    const price = num(m[1]);
    const per = num(m[2]) * (m[3].toLowerCase() === "kg" ? 1000 : 1);
    const unitPrice = Math.round((num(m[4]) * 100) / per); // 100g당으로 맞춘다
    // 쿠팡이 보여 준 단위 가격으로 계산한 총 중량
    const fromUnit = (price / (num(m[4]) / per));
    // '필수 표기 정보'의 총 중량 (있으면 서로 맞는지 확인)
    const w = text.match(/총\s*중량\s*[:：]?\s*([\d.,]+)\s*(kg|g)\b/i);
    const q = text.match(/총\s*수량\s*[:：]?\s*(\d+)\s*개/);
    let grams = Math.round(fromUnit);
    if (w) {
      const stated = num(w[1]) * (w[2].toLowerCase() === "kg" ? 1000 : 1);
      const qty = q ? Number(q[1]) : 1;
      const near = (a) => Math.abs(a - fromUnit) / a < 0.03;
      // 여러 개 묶음("1kg, 4개")이면 '총 중량'이 낱개 무게로 적혀 있다. 쿠팡 100g당 가격이 낱개 무게의 정수배를 가리키면 그 총량을 쓴다
      const k = Math.round(fromUnit / stated);
      if (near(stated)) grams = stated;
      else if (near(stated * qty)) grams = stated * qty;
      else if (k >= 2 && k <= 50 && near(stated * k)) grams = stated * k;
      else return { error: `총 중량(${w[1]}${w[2]})과 100g당 가격이 맞지 않아요` };
    }
    // 옵션 값 줄 (예: "흰살생선 × 10kg × 1개"). 제목 줄("주원료 × 개당 중량 × 수량")은 숫자가 없어 건너뛴다
    const option = (text.match(/[^\n]*×[^\n]*\d[^\n]*×[^\n]*/) || [""])[0].trim();
    // 쿠팡이 보여 주는 상품명 (옵션이 붙은 이름, 예: "…, 1kg, 4개"). 사이트 상품명으로 쓴다
    const og = document.querySelector('meta[property="og:title"]');
    const title = ((og && og.content) || document.title || "").replace(/\s*-\s*[^-]*\|\s*(쿠팡|Coupang).*$/i, "").replace(/\s*[-|]\s*(쿠팡|Coupang).*$/i, "").trim();
    return { price, unitPrice, grams, option, title };
  }

  // 성분 확인 목록에서 연 페이지(#mnbap=<id>&ocr=1): 상세 이미지 주소를 모아 확장 프로그램이 뒤에서 글자를 읽게 한다
  if (/[#&]ocr=1/.test(location.hash)) {
    // 쿠팡 상세 이미지는 페이지를 내려야 불러오는 경우가 많다. 이 탭 안에서만 조금씩 내리며 주소를 모으고,
    // 주소가 더 늘지 않으면(3초) 멈춘다. 최대 25초. 늦게 불러오는 이미지의 data-* 속성과 페이지 원문 속 주소도 본다.
    const CDN = /^https:\/\/[^/]*coupangcdn\.com\//;
    const THUMB = /\/\d{2,3}x\d{2,3}(ex|cr)?\//; // 작은 썸네일
    const stats = { img: 0, cdn: 0 };
    const collect = () => {
      const docs = [document];
      for (const f of document.querySelectorAll("iframe")) {
        try {
          if (f.contentDocument) docs.push(f.contentDocument);
        } catch {
          // 다른 출처의 iframe 은 읽지 않는다
        }
      }
      const urls = new Set();
      const add = (raw, img) => {
        if (!raw) return;
        const u = (raw.trim().split(/\s+/)[0] || "").replace(/^\/\//, "https://");
        if (!CDN.test(u)) return;
        stats.cdn++;
        if (THUMB.test(u)) return;
        if (img && img.naturalWidth && img.naturalWidth < 400) return;
        urls.add(u);
      };
      for (const d of docs) {
        const imgs = d.querySelectorAll("img");
        stats.img = imgs.length;
        for (const img of imgs) {
          for (const a of ["src", "data-src", "data-img-src", "data-original", "data-lazy-src"]) add(img.getAttribute(a), img);
          if (img.currentSrc) add(img.currentSrc, img);
          for (const part of (img.getAttribute("srcset") || "").split(",")) add(part, img);
        }
        // 아직 그려지지 않은 상세 HTML(원문) 속 이미지 주소
        const html = d.documentElement ? d.documentElement.innerHTML : "";
        for (const m of html.matchAll(/(?:https?:)?\/\/[a-z0-9.-]*coupangcdn\.com\/[^"'\s)<>]+?\.(?:jpe?g|png|webp|gif)/gi)) add(m[0].startsWith("//") ? `https:${m[0]}` : m[0]);
      }
      return [...urls];
    };
    let last = 0;
    let stable = 0;
    let waited = 0;
    const tick = setInterval(() => {
      waited++;
      window.scrollBy(0, Math.max(600, window.innerHeight)); // 이 탭 안에서만 내려 늦게 불러오는 이미지를 깨운다
      const n = collect().length;
      stable = n > 0 && n === last ? stable + 1 : 0;
      last = n;
      if (stable < 3 && waited < 25) return;
      clearInterval(tick);
      // 아이콘·배지·로고·화면 장식 이미지는 빼고, 상세 내용 이미지로 보이는 주소를 앞으로 (판매자 상세·상품 상세 경로)
      // assets(사이트 아이콘)·displayitem(광고 배너)·productreview(후기 사진)도 뺀다
      const UI = /assets\.coupangcdn|\/displayitem\/|productreview|\/image\/(cmg|coupang|badges?|icons?|mobile|ccm|rocket|delivery|sprite|common|banner)\/|logo|icon|badge|sprite|\.gif$|\/thumbnails\/remote\/(\d+x\d+|[a-z]\d+x\d+)/i;
      const DETAIL = /vendor_inventory|\/retail\/images\/|product\/content|\/remote\/q\d+\//i;
      const all = collect().filter((u) => !UI.test(u));
      const list = [...all.filter((u) => DETAIL.test(u)), ...all.filter((u) => !DETAIL.test(u))].slice(0, 30);
      if (!list.length) {
        const why = `상세 이미지를 찾지 못했어요 (img ${stats.img}개, 쿠팡 이미지 주소 ${stats.cdn}개, 화면 ${document.visibilityState})`;
        toast(`멍냥밥: ${why}`, false);
        chrome.runtime.sendMessage({ type: "size-fail", vendorItemId, error: why });
        return;
      }
      const name = decodeURIComponent((location.hash.match(/[#&]n=([^&]*)/) || [])[1] || "");
      chrome.runtime.sendMessage({ type: "ocr", body: { ourId: ours, vendorItemId, name, urls: list, pageUrl: location.href.split("#")[0], allUrls: collect().slice(0, 200) } });
      toast(`멍냥밥: 상세 이미지 ${list.length}장의 성분표를 뒤에서 읽고 있어요. 탭을 닫아도 돼요`, true);
      chrome.runtime.sendMessage({ type: "close-me" });
    }, 1000);
    return;
  }

  let tries = 0;
  const timer = setInterval(() => {
    tries++;
    const r = read();
    if (!r && tries < 20) return; // 페이지가 다 그려질 때까지 최대 20초 기다린다
    clearInterval(timer);
    // 못 읽으면 이 탭에 안내를 남기고, 관리자 화면에도 실패로 알린다
    const fail = (why) => {
      toast(`멍냥밥: ${why}`, false);
      chrome.runtime.sendMessage({ type: "size-fail", vendorItemId, error: why });
    };
    if (!r) return fail("이 페이지에서 100g당 가격을 찾지 못했어요");
    if (r.error) return fail(`${r.error}. 저장하지 않았어요`);
    if (!vendorItemId) return fail("주소에 쿠팡 옵션 번호가 없어요");
    chrome.runtime.sendMessage(
      { type: "save-size", body: { vendorItemId, itemId, productId, grams: r.grams, unitPrice: r.unitPrice, price: r.price, optionText: r.option, title: r.title } },
      (res) => {
        if (res && res.ok) {
          toast(`멍냥밥에 저장됨 ✓  ${r.grams.toLocaleString()}g · 100g당 ${r.unitPrice.toLocaleString()}원`, true);
          chrome.runtime.sendMessage({ type: "close-me" });
        } else toast(`멍냥밥: 저장 실패 (${(res && res.error) || "연결 오류"})`, false);
      },
    );
  }, 1000);
})();
