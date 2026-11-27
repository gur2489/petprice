// 쿠팡 상품 페이지에서 멍냥밥 관리자 작업을 돕는다. 관리자가 직접 연 페이지에 보이는 글자만 읽고, 다른 페이지로 이동하지 않는다.
//
// 1) 용량 확인  (주소 끝 #mnbap=<상품id>)       : 총 중량·100g당 가격을 읽어 저장 (판매가도 함께 가격 기록으로 저장)
// 2) 가격 확인  (주소 끝 #mnbap-price=<id>&p=<마지막 가격>) : 판매가를 읽어 저장. 마지막 가격과 너무 다르면 저장하지 않는다
// 3) 상품 추가  (확장 프로그램 창에서 [멍냥밥에 추가]를 누를 때만) : 상품명·판매가·사진·상품 번호를 창에 넘긴다
// 표시가 없는 쿠팡 페이지는 관리자가 확장 프로그램 창에서 직접 누르기 전까지 아무것도 읽지 않는다.
(() => {
  const params = new URLSearchParams(location.search);
  const vendorItemId = params.get("vendorItemId");
  const itemId = params.get("itemId");
  const productId = (location.pathname.match(/products\/(\d+)/) || [])[1];

  // 쿠팡이 접속을 막은 화면 (영어: 보안 시스템, 한글: 쿠팡 차단 안내)
  const BLOCKED = /Access Denied|You don't have permission to access|사용권한이 없습니다|사용권한이 제한된 페이지/i;
  const SOLD = /일시\s*품절|품절\s*되었|판매가?\s*종료|판매\s*중지|존재하지\s*않는\s*상품|찾을\s*수\s*없는\s*상품/;
  const num = (s) => Number(String(s).replace(/[^\d.]/g, ""));

  const toast = (text, ok) => {
    const el = document.createElement("div");
    el.textContent = text;
    el.style.cssText = `position:fixed;z-index:2147483647;right:16px;bottom:16px;max-width:360px;padding:12px 16px;border-radius:12px;font:600 14px/1.4 sans-serif;color:#fff;background:${ok ? "#12a594" : "#e5483d"};box-shadow:0 4px 16px rgba(0,0,0,.2)`;
    document.body.appendChild(el);
  };

  /** 쿠팡이 보여 주는 상품명 (옵션이 붙은 이름, 예: "…, 1kg, 4개") */
  function title() {
    const og = document.querySelector('meta[property="og:title"]');
    return ((og && og.content) || document.title || "").replace(/\s*-\s*[^-]*\|\s*(쿠팡|Coupang).*$/i, "").replace(/\s*[-|]\s*(쿠팡|Coupang).*$/i, "").trim();
  }

  /** 판매가. 확실하지 않으면 null (엉뚱한 값을 저장하지 않는다) */
  function readPrice() {
    const text = document.body.innerText;
    // 판매가 바로 옆에 단위 가격이 붙은 경우가 가장 확실하다: "26,000원 (100g당 1,733원)", "(1개당 …)", "(10정당 …)"
    const m = text.match(/([\d,]+)\s*원\s*\(\s*[\d.]+\s*[a-zA-Z가-힣]*\s*당\s*[\d,]+\s*원\s*\)/);
    if (m) return num(m[1]);
    // 단위 가격이 없는 상품: 가격 칸에서 읽는다 (쿠팡 화면 구조가 바뀌면 못 읽을 수 있다 → 저장하지 않음)
    for (const sel of [".final-price-amount", ".prod-sale-price .total-price strong", ".total-price strong", "[class*='final-price'] [class*='amount']"]) {
      const el = document.querySelector(sel);
      const v = el ? num((el.textContent.match(/[\d,]{3,}/) || [""])[0]) : 0;
      if (v >= 100) return v;
    }
    return null;
  }

  // 3) 상품 추가: 확장 프로그램 창이 물어볼 때만 읽어서 넘긴다
  chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
    if (msg?.type !== "read-page") return;
    const og = document.querySelector('meta[property="og:image"]');
    reply({
      productId,
      itemId,
      vendorItemId,
      title: title(),
      price: readPrice(),
      soldOut: SOLD.test(document.body.innerText) && !readPrice(),
      image: og ? og.content : "",
    });
  });

  const sizeMode = (location.hash.match(/mnbap=([\w-]+)/) || [])[1];
  const priceMode = location.hash.match(/mnbap-price=([\w-]+)(?:&p=(\d+))?/);
  if (!sizeMode && !priceMode) return;

  // 쿠팡 보안 시스템이 접속을 막은 화면: 더 열지 않도록 알리고 멈춘다 (계속 열면 차단이 길어질 수 있다)
  if (BLOCKED.test(document.title) || BLOCKED.test(document.body.innerText)) {
    toast("멍냥밥: 쿠팡이 접속을 잠시 막았어요. 1시간 동안 목록에서 새로 열지 않아요.", false);
    chrome.runtime.sendMessage({ type: "blocked" });
    return;
  }

  const fail = (why) => {
    toast(`멍냥밥: ${why}`, false);
    chrome.runtime.sendMessage({ type: "size-fail", vendorItemId, error: why });
  };

  // 쿠팡에 로그인한 채로 보면 와우 회원가 등 회원 가격이 보일 수 있다. 자동 수집(쿠팡 API)은 일반 판매가라
  // 섞이면 가격 기록이 틀어진다 (2026-11-27 겪음). 로그인 상태(화면에 '로그아웃'이 보임)에서는 가격을 저장하지 않는다.
  const loggedIn = () => /로그아웃/.test(document.body.innerText);

  // 2) 가격 확인
  if (priceMode) {
    if (loggedIn()) {
      fail("쿠팡에 로그인된 상태라 와우 회원가가 보일 수 있어 저장하지 않았어요. 쿠팡에서 로그아웃하거나 로그인하지 않은 브라우저 프로필에서 열어 주세요");
      return;
    }
    const last = Number(priceMode[2] || 0);
    let tries = 0;
    const timer = setInterval(() => {
      tries++;
      const price = readPrice();
      const soldOut = !price && SOLD.test(document.body.innerText);
      if (!price && !soldOut && tries < 20) return; // 페이지가 다 그려질 때까지 최대 20초
      clearInterval(timer);
      if (!vendorItemId) return fail("주소에 쿠팡 옵션 번호가 없어요");
      if (!price && !soldOut) return fail("이 페이지에서 판매가를 찾지 못했어요. 저장하지 않았어요");
      // 지난 기록과 너무 다르면 다른 옵션·묶음 가격을 읽었을 수 있다
      if (price && last && (price < last * 0.5 || price > last * 2))
        return fail(`읽은 가격 ${price.toLocaleString()}원이 지난 기록 ${last.toLocaleString()}원과 너무 달라요. 옵션을 확인해 주세요. 저장하지 않았어요`);
      chrome.runtime.sendMessage(
        { type: "save-price", body: { vendorItemId, itemId, productId, price, soldOut, title: title() } },
        (res) => {
          if (res && res.ok) {
            toast(soldOut ? "멍냥밥: 품절로 표시했어요" : `멍냥밥에 가격 저장됨 ✓  ${price.toLocaleString()}원`, true);
            chrome.runtime.sendMessage({ type: "close-me" });
          } else toast(`멍냥밥: 저장 실패 (${(res && res.error) || "연결 오류"})`, false);
        },
      );
    }, 1000);
    return;
  }

  // 1) 용량 확인
  function readSize() {
    const text = document.body.innerText;
    // 판매가 바로 옆에 붙은 단위 가격: "185,000원 (100g당 1,850원)"
    const m = text.match(/([\d,]+)\s*원\s*\(\s*([\d.]+)\s*(g|kg)\s*당\s*([\d,]+)\s*원\s*\)/i);
    if (!m) {
      if (SOLD.test(text)) return { error: "쿠팡에서 품절·판매 종료로 보여요" };
      return null;
    }
    const price = num(m[1]);
    const per = num(m[2]) * (m[3].toLowerCase() === "kg" ? 1000 : 1);
    const unitPrice = Math.round((num(m[4]) * 100) / per); // 100g당으로 맞춘다
    const fromUnit = price / (num(m[4]) / per); // 쿠팡 단위 가격으로 계산한 총 중량
    const w = text.match(/총\s*중량\s*[:：]?\s*([\d.,]+)\s*(kg|g)\b/i);
    const q = text.match(/총\s*수량\s*[:：]?\s*(\d+)\s*개/);
    let grams = Math.round(fromUnit);
    if (w) {
      const stated = num(w[1]) * (w[2].toLowerCase() === "kg" ? 1000 : 1);
      const qty = q ? Number(q[1]) : 1;
      const near = (a) => Math.abs(a - fromUnit) / a < 0.03;
      // 여러 개 묶음("1kg, 4개")이면 '총 중량'이 낱개 무게로 적혀 있다. 100g당 가격이 낱개 무게의 정수배를 가리키면 그 총량을 쓴다
      const k = Math.round(fromUnit / stated);
      if (near(stated)) grams = stated;
      else if (near(stated * qty)) grams = stated * qty;
      else if (k >= 2 && k <= 50 && near(stated * k)) grams = stated * k;
      else return { error: `총 중량(${w[1]}${w[2]})과 100g당 가격이 맞지 않아요` };
    }
    const option = (text.match(/[^\n]*×[^\n]*\d[^\n]*×[^\n]*/) || [""])[0].trim();
    return { price, unitPrice, grams, option };
  }

  let tries = 0;
  const timer = setInterval(() => {
    tries++;
    const r = readSize();
    if (!r && tries < 20) return;
    clearInterval(timer);
    if (!r) return fail("이 페이지에서 100g당 가격을 찾지 못했어요");
    if (r.error) return fail(`${r.error}. 저장하지 않았어요`);
    if (!vendorItemId) return fail("주소에 쿠팡 옵션 번호가 없어요");
    chrome.runtime.sendMessage(
      // 로그인 상태면 용량만 저장하고 판매가는 가격 기록으로 보내지 않는다 (회원가일 수 있음)
      { type: "save-size", body: { vendorItemId, itemId, productId, grams: r.grams, unitPrice: r.unitPrice, price: r.price, optionText: r.option, title: title(), priceOk: !loggedIn() } },
      (res) => {
        if (res && res.ok) {
          toast(`멍냥밥에 저장됨 ✓  ${r.grams.toLocaleString()}g · 100g당 ${r.unitPrice.toLocaleString()}원`, true);
          chrome.runtime.sendMessage({ type: "close-me" });
        } else toast(`멍냥밥: 저장 실패 (${(res && res.error) || "연결 오류"})`, false);
      },
    );
  }, 1000);
})();
