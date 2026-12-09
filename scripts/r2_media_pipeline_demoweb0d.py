#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Pipeline tự động xử lý ảnh WebP, đóng dấu Watermark "DemoWeb0đ",
kiểm tra chống trùng lặp SHA-256 và xuất lệnh đẩy hàng loạt lên Cloudflare R2
cho hệ thống CMS 60 bài viết (190 ảnh độc nhất) — ytuongkh.duyvo.win.

Yêu cầu cài đặt (chỉ cần 1 thư viện):
    pip install pillow

Ví dụ sử dụng:
    # 1. Xử lý ảnh thật có sẵn trong thư mục ./raw_images (khớp cấu trúc cms/p1/.../cover.png|jpg|webp)
    python3 scripts/r2_media_pipeline_demoweb0d.py \\
        --manifests public/assets/aistudio/phase1-20-bai-viet-cms-d1-import_742f885e.json public/assets/aistudio/phase2-20-bai-viet-cms-d1-import_47c9db11.json public/assets/aistudio/phase3-20-bai-viet-cms-d1-import_059aa38d.json \\
        --mode process \\
        --input-dir ./raw_images \\
        --output-dir ./r2_ready_webp

    # 2. Hoặc tự sinh nhanh 190 ảnh đồ họa chuẩn nhận diện DemoWeb0đ (độc nhất 100%) để deploy ngay
    python3 scripts/r2_media_pipeline_demoweb0d.py \\
        --manifests public/assets/aistudio/phase1-20-bai-viet-cms-d1-import_742f885e.json public/assets/aistudio/phase2-20-bai-viet-cms-d1-import_47c9db11.json public/assets/aistudio/phase3-20-bai-viet-cms-d1-import_059aa38d.json \\
        --mode generate-branded \\
        --output-dir ./r2_ready_webp

    # 3. Sau khi chạy xong, đẩy toàn bộ 190 ảnh lên Cloudflare R2 & nạp metadata vào D1:
    bash ./r2_ready_webp/upload_190_r2.sh
    npx wrangler d1 execute ytuongkh-lamwebap-db --remote --file ./r2_ready_webp/seed_core_cms_media.sql
"""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import shlex
import sys
import textwrap
import time
from pathlib import Path
from typing import Any

from PIL import Image, ImageDraw, ImageFont, ImageOps

DEFAULT_BUCKET = "ytuongkh-lamwebap-r2"
WATERMARK_BRAND = "DemoWeb0đ"
WATERMARK_DOMAIN = "ytuongkh.duyvo.win"
MAX_WEBP_BYTES = 500 * 1024  # 500 KB

# Bảng màu nhận diện theo 3 Giai đoạn
PHASE_PALETTES = {
    1: {
        "name": "Giai đoạn 1 · Nền tảng Edge & Tảng băng 3/7",
        "bg_top": (15, 23, 42),       # #0F172A
        "bg_bottom": (30, 41, 59),    # #1E293B
        "accent": (220, 38, 38),      # #DC2626
        "soft": (56, 189, 248),       # #38BDF8
        "card_bg": (24, 35, 56),
        "text": (248, 250, 252),
        "muted": (148, 163, 184),
    },
    2: {
        "name": "Giai đoạn 2 · Thực chiến & Case Study",
        "bg_top": (17, 24, 39),       # #111827
        "bg_bottom": (31, 41, 55),    # #1F2937
        "accent": (239, 68, 68),      # #EF4444
        "soft": (16, 185, 129),       # #10B981
        "card_bg": (28, 37, 52),
        "text": (249, 250, 251),
        "muted": (156, 163, 175),
    },
    3: {
        "name": "Giai đoạn 3 · Bảng giá, Lộ trình & Chốt đơn",
        "bg_top": (248, 250, 252),    # #F8FAFC
        "bg_bottom": (226, 232, 240), # #E2E8F0
        "accent": (220, 38, 38),      # #DC2626
        "soft": (37, 99, 235),        # #2563EB
        "card_bg": (255, 255, 255),
        "text": (15, 23, 42),
        "muted": (71, 85, 105),
    },
}


def find_vietnamese_font(bold: bool = False) -> str | None:
    """Tìm font hỗ trợ đầy đủ dấu tiếng Việt (bao gồm chữ 'đ') trên Linux/macOS/Windows."""
    candidates = (
        [
            "/usr/share/fonts/truetype/noto/NotoSans-Bold.ttf",
            "/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc",
            "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
            "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf",
            "/System/Library/Fonts/Supplemental/Arial Bold.ttf",
            "/Library/Fonts/Arial Bold.ttf",
            "C:/Windows/Fonts/segoeui.ttf",
            "C:/Windows/Fonts/arialbd.ttf",
        ]
        if bold
        else [
            "/usr/share/fonts/truetype/noto/NotoSans-Regular.ttf",
            "/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc",
            "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
            "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf",
            "/System/Library/Fonts/Supplemental/Arial.ttf",
            "/Library/Fonts/Arial.ttf",
            "C:/Windows/Fonts/segoeui.ttf",
            "C:/Windows/Fonts/arial.ttf",
        ]
    )
    for path in candidates:
        if os.path.exists(path):
            return path
    return None


def load_font(size: int, bold: bool = False) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    font_path = find_vietnamese_font(bold=bold)
    if font_path:
        try:
            return ImageFont.truetype(font_path, size=size)
        except OSError:
            pass
    return ImageFont.load_default()


def sha256_bytes(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def resize_by_role(img: Image.Image, role: str) -> Image.Image:
    """Chuẩn hóa kích thước: cover -> 1200x630 (16:9 OG), inline -> max width 1280px."""
    img = ImageOps.exif_transpose(img).convert("RGBA")
    if role == "cover":
        return ImageOps.fit(img, (1200, 630), method=Image.Resampling.LANCZOS)
    max_w = 1280
    if img.width > max_w:
        ratio = max_w / float(img.width)
        new_h = max(1, int(round(img.height * ratio)))
        return img.resize((max_w, new_h), resample=Image.Resampling.LANCZOS)
    return img


def sample_corner_luminance(img: Image.Image, box: tuple[int, int, int, int]) -> float:
    """Đo độ sáng trung bình (0..255) tại vùng gắn watermark để tự đảo màu sáng/tối."""
    crop = img.crop(box).convert("RGB")
    pixels = list(crop.getdata())
    if not pixels:
        return 128.0
    total = sum(0.299 * r + 0.587 * g + 0.114 * b for r, g, b in pixels)
    return total / len(pixels)


def apply_watermark(
    img: Image.Image,
    brand: str = WATERMARK_BRAND,
    domain: str = WATERMARK_DOMAIN,
    subtle_center_mark: bool = False,
) -> Image.Image:
    """Đóng dấu Pill Badge 'DemoWeb0đ · ytuongkh.duyvo.win' tự đảo màu theo độ sáng nền."""
    base = img.convert("RGBA")
    overlay = Image.new("RGBA", base.size, (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)

    w, h = base.size
    margin = max(16, int(w * 0.018))
    font_brand = load_font(max(16, int(w * 0.016)), bold=True)
    font_domain = load_font(max(12, int(w * 0.0115)), bold=False)

    brand_bbox = draw.textbbox((0, 0), brand, font=font_brand)
    domain_bbox = draw.textbbox((0, 0), domain, font=font_domain)
    brand_w = brand_bbox[2] - brand_bbox[0]
    brand_h = brand_bbox[3] - brand_bbox[1]
    domain_w = domain_bbox[2] - domain_bbox[0]
    domain_h = domain_bbox[3] - domain_bbox[1]

    dot_r = max(5, int(brand_h * 0.34))
    pad_x = 14
    pad_y = 9
    sep_gap = 10

    pill_w = pad_x + dot_r * 2 + 8 + brand_w + sep_gap + 1 + sep_gap + domain_w + pad_x
    pill_h = max(brand_h, domain_h) + pad_y * 2

    x1 = w - margin - pill_w
    y1 = h - margin - pill_h
    x2 = w - margin
    y2 = h - margin

    lum = sample_corner_luminance(base, (max(0, x1), max(0, y1), min(w, x2), min(h, y2)))
    is_dark_bg = lum < 130.0

    if is_dark_bg:
        pill_fill = (15, 23, 42, 210)       # Nền tối bán trong suốt
        pill_border = (255, 255, 255, 55)
        brand_color = (255, 255, 255, 248)
        domain_color = (203, 213, 225, 220)
        sep_color = (148, 163, 184, 120)
        dot_color = (239, 68, 68, 255)      # #EF4444
    else:
        pill_fill = (255, 255, 255, 225)    # Nền sáng bán trong suốt
        pill_border = (15, 23, 42, 40)
        brand_color = (15, 23, 42, 248)
        domain_color = (71, 85, 105, 225)
        sep_color = (148, 163, 184, 140)
        dot_color = (220, 38, 38, 255)      # #DC2626

    # Dấu chìm chống sao chép nhẹ ở giữa (tùy chọn cho infographic/sơ đồ)
    if subtle_center_mark:
        center_font = load_font(max(36, int(w * 0.055)), bold=True)
        cb = draw.textbbox((0, 0), brand, font=center_font)
        cw, ch = cb[2] - cb[0], cb[3] - cb[1]
        ghost_color = (255, 255, 255, 18) if is_dark_bg else (15, 23, 42, 16)
        draw.text(((w - cw) // 2, (h - ch) // 2), brand, font=center_font, fill=ghost_color)

    # Vẽ Pill Badge ở góc dưới phải
    radius = pill_h // 2
    draw.rounded_rectangle([x1, y1, x2, y2], radius=radius, fill=pill_fill, outline=pill_border, width=1)

    cx = x1 + pad_x + dot_r
    cy = y1 + pill_h // 2
    draw.ellipse([cx - dot_r, cy - dot_r, cx + dot_r, cy + dot_r], fill=dot_color)

    tx_brand = cx + dot_r + 8
    ty_brand = y1 + (pill_h - brand_h) // 2 - brand_bbox[1]
    draw.text((tx_brand, ty_brand), brand, font=font_brand, fill=brand_color)

    sx = tx_brand + brand_w + sep_gap
    draw.line([(sx, y1 + 8), (sx, y2 - 8)], fill=sep_color, width=1)

    tx_domain = sx + 1 + sep_gap
    ty_domain = y1 + (pill_h - domain_h) // 2 - domain_bbox[1]
    draw.text((tx_domain, ty_domain), domain, font=font_domain, fill=domain_color)

    return Image.alpha_composite(base, overlay)


def generate_branded_graphic(item: dict[str, Any], post_meta: dict[str, Any]) -> Image.Image:
    """Sinh ảnh đồ họa WebP chuẩn nhận diện thương hiệu độc nhất 100% theo từng bài & vai trò."""
    role = item["role"]
    phase = int(item.get("phase", 1))
    palette = PHASE_PALETTES.get(phase, PHASE_PALETTES[1])

    w, h = (1200, 630) if role == "cover" else (1280, 720)
    img = Image.new("RGBA", (w, h), palette["bg_top"] + (255,))
    draw = ImageDraw.Draw(img)

    # Gradient nền mượt dọc
    r1, g1, b1 = palette["bg_top"]
    r2, g2, b2 = palette["bg_bottom"]
    for y in range(h):
        t = y / float(max(1, h - 1))
        r = int(r1 + (r2 - r1) * t)
        g = int(g1 + (g2 - g1) * t)
        b = int(b1 + (b2 - b1) * t)
        draw.line([(0, y), (w, y)], fill=(r, g, b, 255))

    # Họa tiết hình học độc nhất băm từ r2_key (bảo đảm 0% trùng lặp SHA-256)
    seed_bytes = hashlib.sha256(item["r2_key"].encode("utf-8")).digest()
    accent = palette["accent"]
    soft = palette["soft"]

    for i in range(4):
        cx = int(w * (0.62 + (seed_bytes[i] / 255.0) * 0.34))
        cy = int(h * (0.12 + (seed_bytes[i + 4] / 255.0) * 0.72))
        rad = 55 + int((seed_bytes[i + 8] / 255.0) * 140)
        color = (accent if i % 2 == 0 else soft) + (28,)
        draw.ellipse([cx - rad, cy - rad, cx + rad, cy + rad], fill=color)

    # Lưới chấm kỹ thuật nhẹ ở nửa phải
    grid_color = palette["muted"] + (40,)
    for gx in range(w - 380, w - 40, 28):
        for gy in range(60, h - 90, 28):
            draw.ellipse([gx - 1, gy - 1, gx + 1, gy + 1], fill=grid_color)

    # Thanh nhấn bên trái
    draw.rounded_rectangle([48, 48, 56, h - 48], radius=4, fill=accent + (255,))

    # Nhãn giai đoạn & thứ tự bài
    order = post_meta.get("series_order", 0)
    cluster = post_meta.get("topic_cluster", "core")
    role_label = "ẢNH ĐẠI DIỆN · COVER" if role == "cover" else f"MINH HỌA NỘI DUNG · {role.upper()}"
    badge_text = f"BÀI {order:02d}/60 · {palette['name'].upper()} · {role_label}"

    font_badge = load_font(17, bold=True)
    draw.text((82, 56), badge_text, font=font_badge, fill=accent + (255,))

    # Tiêu đề chính (Cover dùng title bài, Inline dùng alt_text)
    headline = post_meta.get("title", item["alt_text"]) if role == "cover" else item["alt_text"]
    font_title = load_font(44 if role == "cover" else 38, bold=True)
    wrapped_title = textwrap.wrap(headline, width=36 if role == "cover" else 42)[:4]

    y_cursor = 112
    for line in wrapped_title:
        draw.text((82, y_cursor), line, font=font_title, fill=palette["text"] + (255,))
        y_cursor += 56 if role == "cover" else 50

    # Khối mô tả caption trong thẻ nổi
    caption = item.get("caption", "")
    font_cap = load_font(22, bold=False)
    wrapped_cap = textwrap.wrap(caption, width=64)[:3]
    card_top = max(y_cursor + 26, h - 220)
    card_bottom = min(h - 92, card_top + 38 + len(wrapped_cap) * 32)
    draw.rounded_rectangle(
        [82, card_top, w - 82, card_bottom],
        radius=16,
        fill=palette["card_bg"] + (220,),
        outline=soft + (90,),
        width=2,
    )
    cy = card_top + 18
    for line in wrapped_cap:
        draw.text((106, cy), line, font=font_cap, fill=palette["muted"] + (255,))
        cy += 32

    # Chip metadata góc dưới trái
    font_meta = load_font(16, bold=True)
    draw.text(
        (82, h - 66),
        f"Cluster: #{cluster}  |  R2 Key: {item['r2_key']}",
        font=font_meta,
        fill=palette["muted"] + (200,),
    )

    return img


def save_optimized_webp(img: Image.Image, dest: Path, max_bytes: int = MAX_WEBP_BYTES) -> tuple[int, int, int]:
    """Lưu định dạng WebP tối ưu, tự giảm nhẹ quality nếu vượt 500KB."""
    dest.parent.mkdir(parents=True, exist_ok=True)
    rgb = img.convert("RGB")
    for quality in (86, 80, 74, 68, 60):
        rgb.save(dest, format="WEBP", quality=quality, method=6)
        size = dest.stat().st_size
        if size <= max_bytes or quality == 60:
            return rgb.width, rgb.height, size
    return rgb.width, rgb.height, dest.stat().st_size


def find_source_image(input_dir: Path, r2_key: str) -> Path | None:
    """Tìm ảnh nguồn khớp với r2_key (hỗ trợ .png, .jpg, .jpeg, .webp)."""
    rel_no_ext = Path(r2_key).with_suffix("")
    for ext in (".webp", ".png", ".jpg", ".jpeg", ".WEBP", ".PNG", ".JPG", ".JPEG"):
        candidate = input_dir / f"{rel_no_ext}{ext}"
        if candidate.exists():
            return candidate
    return None


def sql_escape(val: str) -> str:
    return val.replace("'", "''")


def run_pipeline(args: argparse.Namespace) -> int:
    output_dir = Path(args.output_dir).resolve()
    output_dir.mkdir(parents=True, exist_ok=True)

    all_items: list[dict[str, Any]] = []
    posts_by_slug: dict[str, dict[str, Any]] = {}

    for mf_path_str in args.manifests:
        mf_path = Path(mf_path_str)
        if not mf_path.exists():
            print(f"[ERROR] Không tìm thấy file manifest: {mf_path}", file=sys.stderr)
            return 1
        data = json.loads(mf_path.read_text(encoding="utf-8"))
        for post in data.get("posts", []):
            posts_by_slug[post["slug"]] = post
        all_items.extend(data.get("media_manifest", []))

    if args.limit and args.limit > 0:
        all_items = all_items[: args.limit]

    print(f"[INFO] Nạp thành công {len(all_items)} mục ảnh từ {len(args.manifests)} tệp JSON.")

    seen_source_hashes: dict[str, str] = {}
    seen_output_hashes: dict[str, str] = {}
    upload_commands: list[str] = []
    sql_statements: list[str] = [
        "-- Tự động sinh bởi r2_media_pipeline_demoweb0d.py",
        "-- Chạy lệnh: npx wrangler d1 execute ytuongkh-lamwebap-db --remote --file seed_core_cms_media.sql",
        "",
    ]

    version_ts = int(time.time())
    processed_count = 0
    missing_sources: list[str] = []
    duplicates: list[tuple[str, str]] = []

    for idx, item in enumerate(all_items, start=1):
        r2_key = item["r2_key"]
        role = item["role"]
        slug = item["post_slug"]
        phase = int(item.get("phase", 1))
        post_meta = posts_by_slug.get(slug, {"series_order": idx, "topic_cluster": "cms", "title": item["alt_text"]})

        if args.mode == "process":
            if not args.input_dir:
                print("[ERROR] Chế độ --mode process bắt buộc phải truyền --input-dir.", file=sys.stderr)
                return 1
            src_path = find_source_image(Path(args.input_dir), r2_key)
            if not src_path:
                missing_sources.append(r2_key)
                continue
            src_hash = sha256_file(src_path)
            if src_hash in seen_source_hashes:
                duplicates.append((r2_key, seen_source_hashes[src_hash]))
                continue
            seen_source_hashes[src_hash] = r2_key
            raw_img = Image.open(src_path)
            prepared = resize_by_role(raw_img, role)
        else:
            prepared = generate_branded_graphic(item, post_meta)

        watermarked_img = apply_watermark(
            prepared,
            brand=args.brand,
            domain=args.domain,
            subtle_center_mark=(args.subtle_center_mark and role != "cover"),
        )

        out_file = output_dir / r2_key
        width, height, size_bytes = save_optimized_webp(watermarked_img, out_file)
        out_hash = sha256_file(out_file)

        if out_hash in seen_output_hashes:
            duplicates.append((r2_key, seen_output_hashes[out_hash]))
            continue
        seen_output_hashes[out_hash] = r2_key

        # Sinh lệnh wrangler r2 object put chuẩn
        cmd = (
            f"npx wrangler r2 object put {shlex.quote(f'{args.bucket}/{r2_key}')} "
            f"--file {shlex.quote(str(out_file))} "
            f"--content-type image/webp "
            f"--cache-control \"public, max-age=31536000, immutable\" "
            f"--remote"
        )
        upload_commands.append(cmd)

        # Sinh SQL INSERT/UPSERT vào core_cms_media (Cloudflare D1)
        media_id = f"media-p{phase}-{slug}-{role}"
        sql = (
            "INSERT INTO core_cms_media "
            "(id, r2_key, post_slug, phase, role, sha256_hash, mime_type, width, height, size_bytes, "
            "alt_text, caption, watermarked, watermark_label, version_ts) VALUES ("
            f"'{sql_escape(media_id)}', "
            f"'{sql_escape(r2_key)}', "
            f"'{sql_escape(slug)}', "
            f"{phase}, "
            f"'{sql_escape(role)}', "
            f"'{out_hash}', "
            "'image/webp', "
            f"{width}, {height}, {size_bytes}, "
            f"'{sql_escape(item['alt_text'])}', "
            f"'{sql_escape(item['caption'])}', "
            "1, "
            f"'{sql_escape(args.brand)}', "
            f"{version_ts}) "
            "ON CONFLICT(r2_key) DO UPDATE SET "
            "sha256_hash=excluded.sha256_hash, mime_type=excluded.mime_type, width=excluded.width, height=excluded.height, "
            "size_bytes=excluded.size_bytes, alt_text=excluded.alt_text, caption=excluded.caption, "
            "version_ts=excluded.version_ts, updated_at=CURRENT_TIMESTAMP;"
        )
        sql_statements.append(sql)
        processed_count += 1

    if duplicates:
        print("\n[ERROR] PHÁT HIỆN ẢNH TRÙNG LẶP SHA-256 (BỊ CHẶN THEO QUY TẮC 0% TRÙNG):", file=sys.stderr)
        for dup_key, orig_key in duplicates:
            print(f"  - {dup_key} trùng hoàn toàn với {orig_key}", file=sys.stderr)
        return 2

    # Xuất script upload_190_r2.sh chạy song song an toàn (6 luồng)
    upload_sh = output_dir / "upload_190_r2.sh"
    cmds_txt = output_dir / "r2_upload_commands.txt"
    cmds_txt.write_text("\n".join(upload_commands) + "\n", encoding="utf-8")

    sh_body = f"""#!/usr/bin/env bash
set -euo pipefail

# Đẩy hàng loạt {processed_count} ảnh WebP lên Cloudflare R2 ({args.bucket})
# Chạy tối đa 6 luồng song song để tối ưu tốc độ mà không vượt giới hạn API.

SCRIPT_DIR="$(cd "$(dirname "${{BASH_SOURCE[0]}}")" && pwd)"
CMD_FILE="$SCRIPT_DIR/r2_upload_commands.txt"

echo "Bắt đầu tải {processed_count} ảnh WebP đóng dấu {args.brand} lên R2 bucket {args.bucket}..."
cat "$CMD_FILE" | xargs -I {{}} -P 6 bash -c '{{}}'
echo "Hoàn tất đẩy {processed_count} ảnh lên Cloudflare R2!"
"""
    upload_sh.write_text(sh_body, encoding="utf-8")
    os.chmod(upload_sh, 0o755)

    # Xuất tệp SQL seed cho bảng core_cms_media trên Cloudflare D1
    sql_path = output_dir / "seed_core_cms_media.sql"
    sql_path.write_text("\n".join(sql_statements) + "\n", encoding="utf-8")

    # Xuất báo cáo JSON
    report = {
        "mode": args.mode,
        "bucket": args.bucket,
        "watermark_brand": args.brand,
        "processed_images": processed_count,
        "unique_sha256_verified": len(seen_output_hashes),
        "missing_sources": len(missing_sources),
        "upload_script": str(upload_sh),
        "sql_seed_file": str(sql_path),
    }
    (output_dir / "pipeline_report.json").write_text(
        json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8"
    )

    print("PIPELINE_OK")
    print(json.dumps(report, ensure_ascii=False, indent=2))
    if missing_sources:
        print(f"[WARN] Thiếu {len(missing_sources)} ảnh nguồn trong --input-dir (ví dụ: {missing_sources[:5]})")
    return 0


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Tự động xử lý ảnh WebP, đóng dấu Watermark DemoWeb0đ, chống trùng SHA-256 và xuất lệnh đẩy Cloudflare R2."
    )
    parser.add_argument(
        "--manifests",
        nargs="+",
        required=True,
        help="Danh sách 1 hoặc nhiều tệp JSON (phase1/phase2/phase3-20-bai-viet-cms-d1-import.json).",
    )
    parser.add_argument(
        "--mode",
        choices=["process", "generate-branded"],
        default="generate-branded",
        help="'process' để xử lý ảnh thật từ --input-dir; 'generate-branded' để tự sinh bộ 190 ảnh chuẩn nhận diện DemoWeb0đ.",
    )
    parser.add_argument("--input-dir", default="", help="Thư mục chứa ảnh nguồn khi chạy --mode process.")
    parser.add_argument("--output-dir", default="./r2_ready_webp", help="Thư mục lưu ảnh WebP đầu ra, script upload và SQL seed.")
    parser.add_argument("--bucket", default=DEFAULT_BUCKET, help=f"Tên Cloudflare R2 bucket (mặc định: {DEFAULT_BUCKET}).")
    parser.add_argument("--brand", default=WATERMARK_BRAND, help=f"Chữ watermark (mặc định: {WATERMARK_BRAND}).")
    parser.add_argument("--domain", default=WATERMARK_DOMAIN, help=f"Tên miền phụ trong badge (mặc định: {WATERMARK_DOMAIN}).")
    parser.add_argument("--subtle-center-mark", action="store_true", help="Bật thêm dấu chìm mờ ở giữa cho các ảnh minh họa nội dung.")
    parser.add_argument("--limit", type=int, default=0, help="Giới hạn số ảnh để chạy thử nhanh (0 = chạy toàn bộ 190 ảnh).")
    return parser.parse_args()


if __name__ == "__main__":
    sys.exit(run_pipeline(parse_args()))
