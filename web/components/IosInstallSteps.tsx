// 아이폰 "홈 화면에 추가" 순서 (홈 화면 안내, 가격 알림 창, 알림 관리 화면이 같이 쓴다)
// iOS 버전마다 공유 버튼 위치가 달라서(아래 도구 막대 / 주소창 옆 ⋯ 메뉴 안) 둘 다 적는다.
export function IosInstallSteps({ forPush = false }: { forPush?: boolean }) {
  return (
    <ol className="list-decimal space-y-1 pl-5 text-[13px] leading-relaxed">
      <li>
        <b>사파리</b>로 엽니다. 카카오톡·네이버 앱 안에서 열었다면 오른쪽 아래(또는 위) 메뉴에서 <b>&lsquo;Safari로 열기&rsquo;</b>를 누르세요.
      </li>
      <li>
        <b>공유 버튼</b>(네모 위로 화살표 ⬆︎)을 누릅니다. 안 보이면 주소창 옆 <b>⋯</b> 을 누른 뒤 <b>공유</b>를 고르세요.
      </li>
      <li>
        아래로 내려 <b>홈 화면에 추가</b>를 누르고, <b>&lsquo;웹 앱으로 열기&rsquo;</b>가 보이면 켠 채로 오른쪽 위 <b>추가</b>를 누릅니다.
      </li>
      {forPush && (
        <li>
          홈 화면에 생긴 <b>멍냥밥</b> 아이콘으로 열어서 다시 🔔을 눌러 주세요. (iOS 16.4 이상)
        </li>
      )}
    </ol>
  );
}
