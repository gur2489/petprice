const input = document.getElementById("token");
const msg = document.getElementById("msg");
chrome.storage.local.get("token").then(({ token }) => {
  if (token) msg.textContent = "키가 저장되어 있어요. 바꾸려면 새 키를 넣고 저장하세요.";
});
document.getElementById("save").addEventListener("click", async () => {
  const token = input.value.trim();
  if (!/^[A-Za-z0-9_-]{20,}$/.test(token)) {
    msg.textContent = "키 모양이 아니에요. 다시 복사해 주세요.";
    msg.className = "";
    return;
  }
  await chrome.storage.local.set({ token });
  input.value = "";
  msg.textContent = "저장했어요 ✓";
  msg.className = "ok";
});
