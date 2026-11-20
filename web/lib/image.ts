/**
 * 이미지 서버가 지원하는 크기로 바꿔 요청한다.
 * - 쿠팡: .../thumbnails/remote/212x212ex/...  (230, 492 사용)
 * - 어바웃펫: ...?type=f&w=288&h=288...  (150·288·500만 허용)
 */
export function sizedImage(image: string, size: "sm" | "md" | "lg"): string {
  const coupang = size === "lg" ? "492x492ex" : "230x230ex";
  const aboutpet = size === "lg" ? 500 : size === "md" ? 288 : 150;
  return image
    .replace(/\/thumbnails\/remote\/\d+x\d+ex\//, `/thumbnails/remote/${coupang}/`)
    .replace(/([?&])w=\d+&h=\d+/, `$1w=${aboutpet}&h=${aboutpet}`);
}
