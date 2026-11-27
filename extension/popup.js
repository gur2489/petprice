// 확장 프로그램 아이콘을 누르면 뜨는 창
// 1) 지금 보는 탭이 쿠팡 상품 페이지면: [멍냥밥에 추가] (관리자가 고른 상품을 사이트에 등록 요청)
// 2) 용량을 모르는 상품의 쿠팡 링크 목록 (누르면 뒤쪽 탭으로 열리고 content.js 가 값을 읽어 저장한 뒤 탭을 닫는다)
const SITE = "https://mnbap.com";
const $ = (id) => document.getElementById(id);

const DOG = /강아지|반려견|애견|도그|\bdog\b|퍼피/i;
const CAT = /고양이|반려묘|캣|\bcat\b|키튼/i;
const SUPP = /영양제|유산균|오메가|츄어블|캡슐|파우더|타블렛|태블릿|라이신|루테인|프로바이오틱스/;
// tools/coupang_discover.py 의 GOODS·TREAT 와 같은 기준
const GOODS = /배변|패드|모래(?!집|주머니)|화장실|장난감|노즈워크|방석|쿠션|하우스|숨숨집|캣타워|스크래쳐|급식기|급수기|식기|밥그릇|물그릇|정수기|샴푸|린스|브러쉬|빗|발톱|미용|치약|칫솔|물티슈|탈취|세정제|목줄|하네스|리드줄|가슴줄|이동장|캐리어|유모차|울타리|안전문|매트|켄넬|의류|넥카라|보관통|스쿱/;
const TREAT = /간식|츄르|져키|저키|육포|트릿|개껌|덴탈껌|껌|비스킷|쿠키|동결건조|사사미|스낵|큐브/;

/** 상품명으로 분류 짐작 (강아지·고양이가 둘 다 있거나 없으면 비워 두고 관리자가 고른다) */
function guessCategory(title) {
  const dog = DOG.test(title);
  const cat = CAT.test(title);
  if (dog === cat) return "";
  const kind = GOODS.test(title) ? "goods" : SUPP.test(title) ? "supplement" : TREAT.test(title) ? "treat" : "food";
  return `${dog ? "dog" : "cat"}-${kind}`;
}

async function setupAdd(token) {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab || !/^https:\/\/www\.coupang\.com\/vp\/products\/\d+/.test(tab.url || "")) return;
  const info = await chrome.tabs.sendMessage(tab.id, { type: "read-page" }).catch(() => null);
  const box = $("add");
  box.style.display = "block";
  if (!info) {
    $("addTitle").textContent = "페이지를 읽지 못했어요. 쿠팡 페이지를 새로 고침한 뒤 다시 눌러 주세요.";
    $("addBtn").disabled = true;
    return;
  }
  $("addTitle").textContent = info.title || "(상품명을 읽지 못했어요)";
  $("addPrice").textContent = info.price ? `판매가 ${info.price.toLocaleString()}원` : info.soldOut ? "품절로 보여요" : "판매가를 읽지 못했어요";
  // 관리자 '상품 추가' 목록에서 [쿠팡에서 찾기]로 온 경우: 그 후보 정보 (2시간 안에 누른 것만)
  const { pendingAdd } = await chrome.storage.local.get("pendingAdd");
  const pending = pendingAdd && Date.now() - (pendingAdd.at || 0) < 2 * 3600_000 ? pendingAdd : null;
  $("addCat").value = (pending && pending.category) || guessCategory(info.title || "");
  $("addBrand").value = (pending && pending.brand) || ((info.title || "").replace(/^\[[^\]]*\]\s*/, "").split(/\s+/)[0] || "");
  if (pending && pending.aboutpetId) {
    $("addPending").innerHTML = '<label><input type="checkbox" id="addLink" checked /> 성분표 연결: <span></span></label>';
    $("addPending").querySelector("span").textContent = pending.name || pending.aboutpetId;
  }
  if (!token || !info.price || !info.vendorItemId) $("addBtn").disabled = true;
  if (!info.vendorItemId) $("addMsg").textContent = "주소에 옵션 번호가 없어요. 쿠팡에서 옵션(용량)을 고른 뒤 다시 열어 주세요.";

  $("addBtn").addEventListener("click", async () => {
    const category = $("addCat").value;
    if (!category) {
      $("addMsg").textContent = "분류를 골라 주세요.";
      return;
    }
    $("addBtn").disabled = true;
    $("addMsg").textContent = "보내는 중…";
    const link = $("addLink");
    const body = {
      productId: info.productId,
      itemId: info.itemId,
      vendorItemId: info.vendorItemId,
      title: info.title,
      price: info.price,
      image: info.image,
      category,
      brand: $("addBrand").value.trim(),
      aboutpetId: link && link.checked ? pending.aboutpetId : null,
    };
    try {
      const r = await fetch(`${SITE}/api/adds`, {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
        body: JSON.stringify(body),
      });
      const d = await r.json().catch(() => ({}));
      if (r.ok) {
        $("addMsg").style.color = "#12a594";
        $("addMsg").textContent = "추가 요청됨 ✓ 다음 정각 작업(또는 관리자 [지금 반영])에서 사이트에 들어가요.";
        chrome.storage.local.remove("pendingAdd");
      } else {
        $("addMsg").style.color = "#c0392b";
        $("addMsg").textContent = d.error || `서버 오류 ${r.status}`;
        $("addBtn").disabled = false;
      }
    } catch (e) {
      $("addMsg").textContent = String(e);
      $("addBtn").disabled = false;
    }
  });
}

async function load() {
  const { token } = await chrome.storage.local.get("token");
  if (!token) {
    $("warn").innerHTML = '<p class="warn">먼저 설정에 키를 넣어 주세요. (확장 프로그램 아이콘 오른쪽 클릭 → 옵션)</p>';
  }
  setupAdd(token).catch(() => null);
  const [todo, saved] = await Promise.all([
    fetch(`${SITE}/size-todo.json`, { cache: "no-store" }).then((r) => r.json()),
    fetch(`${SITE}/api/sizes`, { cache: "no-store" }).then((r) => r.json()).catch(() => ({ items: [] })),
  ]);
  const done = new Set((saved.items || []).map((x) => String(x.vendorItemId)));
  const left = (todo.items || []).filter((t) => !done.has(String(t.vendorItemId)));
  $("sub").textContent = `용량 확인 남은 상품 ${left.length}개 · 가격 확인·상품 추가 목록은 관리자 화면에 있어요`;
  const list = $("list");
  list.innerHTML = "";
  if (!left.length) {
    list.innerHTML = '<li class="empty">확인할 상품이 없어요 👍</li>';
    return;
  }
  for (const t of left) {
    const li = document.createElement("li");
    const a = document.createElement("a");
    a.href = t.url;
    a.innerHTML = `<b></b><span></span>`;
    a.querySelector("b").textContent = t.brand || "";
    a.querySelector("span").textContent = t.name;
    a.addEventListener("click", (e) => {
      e.preventDefault();
      // 목록 창이 닫히지 않게 뒤쪽 탭으로, 천천히 줄 세워 연다 (쿠팡 차단 방지, background.js)
      chrome.runtime.sendMessage({ type: "open-bg", url: t.url });
      a.classList.add("done");
    });
    li.appendChild(a);
    list.appendChild(li);
  }
}

load().catch((e) => {
  $("sub").textContent = `목록을 불러오지 못했어요: ${e}`;
});
