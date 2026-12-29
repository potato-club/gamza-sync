// 이미지를 픽셀로 풀었다가 JPEG로 다시 압축한다. 브라우저에서만 돈다.
export async function toJpeg(file, quality) {
  const bitmap = await createImageBitmap(file);
  const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
  const context = canvas.getContext("2d");
  // JPEG에는 투명이 없어서, 칠하지 않으면 투명한 부분이 검은색이 된다.
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0);
  return canvas.convertToBlob({ type: "image/jpeg", quality });
}
