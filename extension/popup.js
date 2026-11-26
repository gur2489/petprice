// 확장 프로그램 아이콘을 누르면 뜨는 목록: 용량을 모르는 상품의 쿠팡 링크.
// 링크를 누르면 쿠팡 상품 페이지가 새 탭으로 열리고, content.js 가 값을 읽어 저장한 뒤 탭을 닫는다.
const SITE = "https://mnbap.com";
const list = document.getElementById("list");
const sub = document.getElementById("sub");

async function load() {
  const { token } = await chrome.storage.local.get("token");
  if (!token) {
    document.getElementById("warn").innerHTML = '<p class="warn">먼저 설정에 키를 넣어 주세요. (확장 프로그램 아이콘 오른쪽 클릭 → 옵션)</p>';
  }
  const [todo, saved] = await Promise.all([
    fetch(`${SITE}/size-todo.json`, { cache: "no-store" }).then((r) => r.json()),
    fetch(`${SITE}/api/sizes`, { cache: "no-store" }).then((r) => r.json()).catch(() => ({ items: [] })),
  ]);
  const done = new Set((saved.items || []).map((x) => String(x.vendorItemId)));
  const items = todo.items || [];
  const left = items.filter((t) => !done.has(String(t.vendorItemId)));
  sub.textContent = `남은 상품 ${left.length}개 · 링크를 누르면 열리고 자동으로 저장돼요`;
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
      // 목록 창이 닫히지 않게 뒤쪽 탭으로 연다 (여러 개를 연달아 누를 수 있다)
      chrome.tabs.create({ url: t.url, active: false });
      a.classList.add("done");
    });
    li.appendChild(a);
    list.appendChild(li);
  }
}

load().catch((e) => {
  sub.textContent = `목록을 불러오지 못했어요: ${e}`;
});
