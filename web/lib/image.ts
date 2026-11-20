/**
 * 이미지 서버가 지원하는 크기로 바꿔 요청한다. 휴대폰은 화면 배율이 2~3배라 표시 크기의 약 3배를 받는다.
 * - 쿠팡: .../thumbnails/remote/212x212ex/...  (230, 492)
 * - 어바웃펫: ...?type=f&w=288&h=288...  (150·288·500만 허용)
 *
 * xs: 60px 안팎(비교 보드), sm: 100px 안팎(목록 줄), md: 150px 안팎(카드), lg: 화면 너비(상세)
 */
export function sizedImage(image: string, size: "xs" | "sm" | "md" | "lg"): string {
  const coupang = size === "xs" ? "230x230ex" : "492x492ex";
  const aboutpet = size === "xs" ? 150 : size === "sm" ? 288 : 500;
  return image
    .replace(/\/thumbnails\/remote\/\d+x\d+ex\//, `/thumbnails/remote/${coupang}/`)
    .replace(/([?&])w=\d+&h=\d+/, `$1w=${aboutpet}&h=${aboutpet}`);
}
