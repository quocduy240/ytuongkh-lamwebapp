# ytuongkh.duyvo.win — Web & Webapp Studio Platform

## Tối ưu ảnh WebP (Local)

Toàn bộ ảnh công khai trong `src/assets/images/` đã được nén sẵn sang hai phiên bản WebP (`1600w` cho desktop và `-800w.webp` cho mobile, giữ nguyên file `.jpg` gốc cho Admin/in ấn).

Khi bổ sung ảnh mới vào `src/assets/images/`, chạy script tự động nén:

```bash
# Tuỳ chọn: cài sharp để nén nhanh hơn (nếu máy đã có ImageMagick `convert` thì chạy ngay không cần cài)
npm install -D sharp

# Sinh bộ <ten>.webp (<=1600px, q78) và <ten>-800w.webp (<=800px, q76)
node scripts/optimize-images.mjs
```

Sau khi sinh ảnh WebP, đăng ký thêm vào `src/utils/responsiveImages.ts` để Vite tự băm hash và bật `srcSet` + cache bất biến `max-age=31536000, immutable`.
