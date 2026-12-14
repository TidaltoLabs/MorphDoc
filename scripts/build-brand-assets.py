#!/usr/bin/env python3
"""
墨呈（MorphDoc）品牌图标资产一键构建脚本。

从 brand/logo/source/morphdoc-1a-source.jpg 派生全套可复用品牌素材：
  - brand/logo/transparent/     明暗双色物理去底透明大图（512 / 1024 / 2048）
  - brand/logo/tile/            宣纸微黄白底 & 端砚深底 1024 母图（方图与 macOS Squircle）
  - brand/logo/png/{light,dark}/ 16~1024px 全尺寸 PNG 矩阵
  - brand/logo/web/             多尺寸 favicon.ico、明暗 favicon PNG、Apple Touch、PWA 清单
  - brand/logo/desktop/windows/ 多尺寸 app.ico 与 app-dark.ico（16~256px）
  - brand/logo/desktop/macos/   原生 iconutil 生成 app.icns 与 app-dark.icns + 1024 母图

用法：
  python3 scripts/build-brand-assets.py [--verify-out <path>]
"""
from __future__ import annotations

import argparse
import json
import os
import platform
import random
import shutil
import statistics
import subprocess
import tempfile
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

REPO_ROOT = Path(__file__).resolve().parent.parent
BRAND_DIR = REPO_ROOT / "brand"
SOURCE_PATH = BRAND_DIR / "logo" / "source" / "morphdoc-1a-source.jpg"

TRANSPARENT_DIR = BRAND_DIR / "logo" / "transparent"
TILE_DIR = BRAND_DIR / "logo" / "tile"
PNG_LIGHT_DIR = BRAND_DIR / "logo" / "png" / "light"
PNG_DARK_DIR = BRAND_DIR / "logo" / "png" / "dark"
WEB_DIR = BRAND_DIR / "logo" / "web"
WINDOWS_DIR = BRAND_DIR / "logo" / "desktop" / "windows"
MACOS_DIR = BRAND_DIR / "logo" / "desktop" / "macos"

PNG_SIZES = [16, 24, 32, 48, 64, 128, 180, 192, 256, 512, 1024]
ICO_WEB_SIZES = [16, 24, 32, 48, 64]
ICO_WINDOWS_SIZES = [16, 24, 32, 48, 64, 128, 256]

MACOS_ICONSET_SPECS = [
    ("icon_16x16.png", 16),
    ("icon_16x16@2x.png", 32),
    ("icon_32x32.png", 32),
    ("icon_32x32@2x.png", 64),
    ("icon_128x128.png", 128),
    ("icon_128x128@2x.png", 256),
    ("icon_256x256.png", 256),
    ("icon_256x256@2x.png", 512),
    ("icon_512x512.png", 512),
    ("icon_512x512@2x.png", 1024),
]


def clamp_byte(val: float) -> int:
    if val <= 0.0:
        return 0
    if val >= 255.0:
        return 255
    return int(round(val))


def sample_paper_bg(img: Image.Image) -> tuple[float, float, float]:
    """采样四周 32px 边缘像素的中位数作为真实宣纸底色。"""
    w, h = img.size
    px = img.load()
    assert px is not None
    rs, gs, bs = [], [], []
    margin = 32
    for y in range(0, h, 4):
        for x in range(0, w, 4):
            if x < margin or x >= w - margin or y < margin or y >= h - margin:
                r, g, b = px[x, y][:3]
                rs.append(r)
                gs.append(g)
                bs.append(b)
    return (
        float(statistics.median(rs)),
        float(statistics.median(gs)),
        float(statistics.median(bs)),
    )


def extract_transparent_masters(
    src_path: Path,
) -> tuple[Image.Image, Image.Image]:
    """对原始水墨图执行物理去底与光学居中，产出 1024×1024 浅色/深色透明母版。"""
    src = Image.open(src_path).convert("RGB")
    w, h = src.size
    r_bg, g_bg, b_bg = sample_paper_bg(src)

    light_raw = Image.new("RGBA", (w, h))
    dark_raw = Image.new("RGBA", (w, h))
    src_px = src.load()
    light_px = light_raw.load()
    dark_px = dark_raw.load()
    assert src_px is not None and light_px is not None and dark_px is not None

    noise_low = 16.0
    noise_high = 32.0

    min_x, min_y = w, h
    max_x, max_y = -1, -1

    for y in range(h):
        for x in range(w):
            r, g, b = src_px[x, y]
            dr = max(0.0, r_bg - r)
            dg = max(0.0, g_bg - g)
            db = max(0.0, b_bg - b)
            d_max = max(dr, dg, db)

            if d_max <= noise_low:
                light_px[x, y] = (0, 0, 0, 0)
                dark_px[x, y] = (0, 0, 0, 0)
                continue

            raw_alpha = max(
                dr / max(r_bg, 1.0),
                dg / max(g_bg, 1.0),
                db / max(b_bg, 1.0),
            )
            alpha = min(1.0, raw_alpha * 1.18)

            if d_max < noise_high:
                ramp = (d_max - noise_low) / (noise_high - noise_low)
                alpha *= ramp * ramp

            if alpha <= 0.02:
                light_px[x, y] = (0, 0, 0, 0)
                dark_px[x, y] = (0, 0, 0, 0)
                continue

            denom = max(alpha, 0.14)
            r_ink = max(0.0, min(255.0, (r - (1.0 - alpha) * r_bg) / denom))
            g_ink = max(0.0, min(255.0, (g - (1.0 - alpha) * g_bg) / denom))
            b_ink = max(0.0, min(255.0, (b - (1.0 - alpha) * b_bg) / denom))

            a_byte = clamp_byte(alpha * 255.0)
            light_px[x, y] = (
                clamp_byte(r_ink),
                clamp_byte(g_ink),
                clamp_byte(b_ink),
                a_byte,
            )

            if a_byte > 22:
                if x < min_x:
                    min_x = x
                if y < min_y:
                    min_y = y
                if x > max_x:
                    max_x = x
                if y > max_y:
                    max_y = y

            # 深色反色重映射：保留朱砂印，松烟黛青转月白玉青
            is_seal = (
                (r_ink - b_ink) > 42.0
                and r_ink > 105.0
                and (r_ink - g_ink) > 28.0
            )
            if is_seal:
                r_dark = min(255.0, r_ink * 1.12 + 24.0)
                g_dark = min(255.0, g_ink * 1.18 + 26.0)
                b_dark = min(255.0, b_ink * 1.18 + 24.0)
            else:
                lum = (0.299 * r_ink + 0.587 * g_ink + 0.114 * b_ink) / 255.0
                teal_bias = max(0.0, min(1.0, (b_ink - r_ink + 10.0) / 48.0))
                t = max(0.0, min(1.0, 1.0 - lum))
                base_r = 236.0 * (1.0 - teal_bias * 0.58) + 98.0 * (teal_bias * 0.58)
                base_g = 234.0 * (1.0 - teal_bias * 0.22) + 186.0 * (teal_bias * 0.22)
                base_b = 226.0 * (1.0 - teal_bias * 0.12) + 201.0 * (teal_bias * 0.12)
                gain = 0.72 + 0.30 * t
                r_dark = base_r * gain
                g_dark = base_g * gain
                b_dark = base_b * gain

            dark_px[x, y] = (
                clamp_byte(r_dark),
                clamp_byte(g_dark),
                clamp_byte(b_dark),
                a_byte,
            )

    box_w = max_x - min_x + 1
    box_h = max_y - min_y + 1
    side = int(round(max(box_w, box_h) * 1.14))
    cx = (min_x + max_x) / 2.0
    cy = (min_y + max_y) / 2.0
    crop_x0 = max(0, int(round(cx - side / 2.0)))
    crop_y0 = max(0, int(round(cy - side / 2.0)))
    crop_x1 = min(w, crop_x0 + side)
    crop_y1 = min(h, crop_y0 + side)

    def normalize_square(im: Image.Image) -> Image.Image:
        cropped = im.crop((crop_x0, crop_y0, crop_x1, crop_y1))
        cw, ch = cropped.size
        s = max(cw, ch)
        square = Image.new("RGBA", (s, s), (0, 0, 0, 0))
        square.paste(cropped, ((s - cw) // 2, (s - ch) // 2))
        return square.resize((1024, 1024), Image.Resampling.LANCZOS)

    return normalize_square(light_raw), normalize_square(dark_raw)


def create_gradient_backdrop(
    size: int,
    top_rgb: tuple[int, int, int],
    bottom_rgb: tuple[int, int, int],
    grain: int = 2,
    seed: int = 42,
) -> Image.Image:
    """生成带微妙宣纸/端砚纸感纹理的纵向渐变底图。"""
    rng = random.Random(seed)
    img = Image.new("RGBA", (size, size))
    px = img.load()
    assert px is not None
    for y in range(size):
        t = y / max(size - 1, 1)
        br = top_rgb[0] + (bottom_rgb[0] - top_rgb[0]) * t
        bg = top_rgb[1] + (bottom_rgb[1] - top_rgb[1]) * t
        bb = top_rgb[2] + (bottom_rgb[2] - top_rgb[2]) * t
        for x in range(size):
            jitter = rng.randint(-grain, grain) if grain > 0 else 0
            px[x, y] = (
                clamp_byte(br + jitter),
                clamp_byte(bg + jitter),
                clamp_byte(bb + jitter),
                255,
            )
    return img


def compose_full_tile(
    logo_1024: Image.Image,
    top_rgb: tuple[int, int, int],
    bottom_rgb: tuple[int, int, int],
    border_rgba: tuple[int, int, int, int],
    logo_ratio: float = 0.78,
) -> Image.Image:
    """生成铺满 1024×1024 方形底图（适合 Web PWA 自动裁切与展示）。"""
    size = 1024
    tile = create_gradient_backdrop(size, top_rgb, bottom_rgb, grain=2)
    draw = ImageDraw.Draw(tile, "RGBA")
    draw.rectangle([2, 2, size - 3, size - 3], outline=border_rgba, width=4)

    logo_size = int(round(size * logo_ratio))
    scaled = logo_1024.resize((logo_size, logo_size), Image.Resampling.LANCZOS)
    offset = (size - logo_size) // 2
    tile.alpha_composite(scaled, (offset, offset))
    return tile


def compose_squircle_icon(
    logo_1024: Image.Image,
    top_rgb: tuple[int, int, int],
    bottom_rgb: tuple[int, int, int],
    border_rgba: tuple[int, int, int, int],
    shadow_alpha: int = 44,
    card_size: int = 832,
    corner_radius: int = 186,
    logo_ratio_of_card: float = 0.78,
) -> Image.Image:
    """生成符合 macOS / 现代桌面圆角规范的 1024×1024 图标母版。"""
    canvas_size = 1024
    margin = (canvas_size - card_size) // 2

    # 柔和环境投影
    shadow_layer = Image.new("RGBA", (canvas_size, canvas_size), (0, 0, 0, 0))
    s_draw = ImageDraw.Draw(shadow_layer, "RGBA")
    s_draw.rounded_rectangle(
        [
            margin,
            margin + 14,
            margin + card_size,
            margin + card_size + 14,
        ],
        radius=corner_radius,
        fill=(18, 17, 15, shadow_alpha),
    )
    shadow_layer = shadow_layer.filter(ImageFilter.GaussianBlur(radius=18))

    # 渐变卡片与圆角蒙版
    backdrop_full = create_gradient_backdrop(
        canvas_size, top_rgb, bottom_rgb, grain=2
    )
    mask = Image.new("L", (canvas_size, canvas_size), 0)
    m_draw = ImageDraw.Draw(mask)
    m_draw.rounded_rectangle(
        [margin, margin, margin + card_size, margin + card_size],
        radius=corner_radius,
        fill=255,
    )
    card_layer = Image.new("RGBA", (canvas_size, canvas_size), (0, 0, 0, 0))
    card_layer.paste(backdrop_full, (0, 0), mask)

    # 精致内描边
    b_draw = ImageDraw.Draw(card_layer, "RGBA")
    b_draw.rounded_rectangle(
        [margin + 1, margin + 1, margin + card_size - 1, margin + card_size - 1],
        radius=corner_radius - 1,
        outline=border_rgba,
        width=4,
    )

    out = Image.alpha_composite(shadow_layer, card_layer)

    logo_size = int(round(card_size * logo_ratio_of_card))
    scaled = logo_1024.resize((logo_size, logo_size), Image.Resampling.LANCZOS)
    offset = (canvas_size - logo_size) // 2
    out.alpha_composite(scaled, (offset, offset))
    return out


def save_multi_size_ico(
    master_1024: Image.Image, out_path: Path, sizes: list[int]
) -> None:
    """逐尺寸 Lanczos 采样生成高清多图层 ICO（防止小尺寸模糊）。"""
    out_path.parent.mkdir(parents=True, exist_ok=True)
    layers: list[Image.Image] = []
    for sz in sorted(sizes, reverse=True):
        layer = master_1024.resize((sz, sz), Image.Resampling.LANCZOS)
        if sz <= 32:
            layer = layer.filter(
                ImageFilter.UnsharpMask(radius=0.6, percent=45, threshold=2)
            )
        layers.append(layer)

    largest, rest = layers[0], layers[1:]
    largest.save(out_path, format="ICO", append_images=rest)


def build_macos_icns(master_1024: Image.Image, out_path: Path) -> bool:
    """在 macOS 下调用原生 iconutil 生成多分辨率 .icns。"""
    if platform.system() != "Darwin":
        return False
    iconutil = shutil.which("iconutil")
    if not iconutil:
        return False

    out_path.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp_dir:
        iconset_dir = Path(tmp_dir) / "MorphDoc.iconset"
        iconset_dir.mkdir(parents=True, exist_ok=True)
        for filename, sz in MACOS_ICONSET_SPECS:
            resized = master_1024.resize((sz, sz), Image.Resampling.LANCZOS)
            resized.save(iconset_dir / filename, format="PNG")
        subprocess.run(
            [iconutil, "-c", "icns", str(iconset_dir), "-o", str(out_path)],
            check=True,
        )
    return True


def write_web_manifest(out_path: Path) -> None:
    manifest = {
        "name": "墨呈 · MorphDoc",
        "short_name": "墨呈",
        "start_url": "./",
        "display": "standalone",
        "background_color": "#f8f4ea",
        "theme_color": "#1f5463",
        "icons": [
            {"src": "icon-192.png", "sizes": "192x192", "type": "image/png"},
            {"src": "icon-512.png", "sizes": "512x512", "type": "image/png"},
        ],
    }
    out_path.write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )


def save_verify_sheet(
    verify_path: Path,
    t_light: Image.Image,
    t_dark: Image.Image,
    sq_light: Image.Image,
    sq_dark: Image.Image,
) -> None:
    """生成质检拼图：展示宣纸/端砚图标、透明双色与 16/24/32/48px 实景。"""
    verify_path.parent.mkdir(parents=True, exist_ok=True)
    w, h = 1160, 620
    canvas = Image.new("RGBA", (w, h), (235, 231, 222, 255))

    # 第一行：4 个大图标展示
    cards = [
        ((250, 248, 243, 255), t_light, "透明浅色", 210),
        ((22, 24, 27, 255), t_dark, "透明深色反色", 210),
        ((232, 228, 218, 255), sq_light, "宣纸微黄白底", 224),
        ((26, 28, 33, 255), sq_dark, "端砚深底反色", 224),
    ]
    for idx, (bg, img, _, sz) in enumerate(cards):
        x = 28 + idx * 280
        tile = Image.new("RGBA", (256, 256), bg)
        resized = img.resize((sz, sz), Image.Resampling.LANCZOS)
        off = (256 - sz) // 2
        tile.alpha_composite(resized, (off, off))
        canvas.alpha_composite(tile, (x, 28))

    # 第二行：小尺寸浏览器标签与 Windows/macOS Dock 模拟条
    light_bar = Image.new("RGBA", (540, 260), (250, 248, 243, 255))
    dark_bar = Image.new("RGBA", (540, 260), (22, 24, 27, 255))
    small_sizes = [16, 24, 32, 48, 64, 128]
    cx = 24
    for sz in small_sizes:
        l_ic = sq_light.resize((sz, sz), Image.Resampling.LANCZOS)
        d_ic = sq_dark.resize((sz, sz), Image.Resampling.LANCZOS)
        light_bar.alpha_composite(l_ic, (cx, (260 - sz) // 2))
        dark_bar.alpha_composite(d_ic, (cx, (260 - sz) // 2))
        cx += sz + 26
    canvas.alpha_composite(light_bar, (28, 320))
    canvas.alpha_composite(dark_bar, (592, 320))

    canvas.save(verify_path, format="PNG")


def main() -> None:
    parser = argparse.ArgumentParser(description="构建墨呈全套品牌图标资产")
    parser.add_argument("--verify-out", type=Path, default=None)
    args = parser.parse_args()

    if not SOURCE_PATH.exists():
        raise FileNotFoundError(f"未找到原始 LOGO 母版: {SOURCE_PATH}")

    for directory in (
        TRANSPARENT_DIR,
        TILE_DIR,
        PNG_LIGHT_DIR,
        PNG_DARK_DIR,
        WEB_DIR,
        WINDOWS_DIR,
        MACOS_DIR,
    ):
        directory.mkdir(parents=True, exist_ok=True)

    # 1. 去底透明母版
    t_light_1024, t_dark_1024 = extract_transparent_masters(SOURCE_PATH)
    for sz in (2048, 1024, 512):
        t_light_1024.resize((sz, sz), Image.Resampling.LANCZOS).save(
            TRANSPARENT_DIR / f"logo-light-{sz}.png", format="PNG"
        )
        t_dark_1024.resize((sz, sz), Image.Resampling.LANCZOS).save(
            TRANSPARENT_DIR / f"logo-dark-{sz}.png", format="PNG"
        )

    # 2. 宣纸微黄白底 & 端砚深底母版（铺满方形 + 圆角 Squircle）
    xuan_top = (250, 245, 232)
    xuan_bottom = (241, 232, 213)
    xuan_border = (30, 29, 27, 22)

    ink_top = (32, 36, 42)
    ink_bottom = (20, 22, 26)
    ink_border = (236, 234, 227, 28)

    tile_light_full = compose_full_tile(
        t_light_1024, xuan_top, xuan_bottom, xuan_border
    )
    tile_dark_full = compose_full_tile(
        t_dark_1024, ink_top, ink_bottom, ink_border
    )
    squircle_light = compose_squircle_icon(
        t_light_1024, xuan_top, xuan_bottom, xuan_border, shadow_alpha=42
    )
    squircle_dark = compose_squircle_icon(
        t_dark_1024, ink_top, ink_bottom, ink_border, shadow_alpha=90
    )

    tile_light_full.save(TILE_DIR / "icon-xuan-light-1024.png", format="PNG")
    tile_dark_full.save(TILE_DIR / "icon-ink-dark-1024.png", format="PNG")
    squircle_light.save(TILE_DIR / "icon-xuan-squircle-1024.png", format="PNG")
    squircle_dark.save(TILE_DIR / "icon-ink-squircle-1024.png", format="PNG")

    # 3. 全尺寸 PNG 矩阵（浅色宣纸圆角 & 深色端砚圆角）
    for sz in PNG_SIZES:
        squircle_light.resize((sz, sz), Image.Resampling.LANCZOS).save(
            PNG_LIGHT_DIR / f"logo-{sz}.png", format="PNG"
        )
        squircle_dark.resize((sz, sz), Image.Resampling.LANCZOS).save(
            PNG_DARK_DIR / f"logo-{sz}.png", format="PNG"
        )

    # 4. 网站 Web 图标包
    save_multi_size_ico(squircle_light, WEB_DIR / "favicon.ico", ICO_WEB_SIZES)
    squircle_light.resize((64, 64), Image.Resampling.LANCZOS).save(
        WEB_DIR / "favicon-light.png", format="PNG"
    )
    squircle_dark.resize((64, 64), Image.Resampling.LANCZOS).save(
        WEB_DIR / "favicon-dark.png", format="PNG"
    )
    tile_light_full.resize((180, 180), Image.Resampling.LANCZOS).save(
        WEB_DIR / "apple-touch-icon.png", format="PNG"
    )
    for sz in (192, 512):
        tile_light_full.resize((sz, sz), Image.Resampling.LANCZOS).save(
            WEB_DIR / f"icon-{sz}.png", format="PNG"
        )
        tile_dark_full.resize((sz, sz), Image.Resampling.LANCZOS).save(
            WEB_DIR / f"icon-dark-{sz}.png", format="PNG"
        )
    write_web_manifest(WEB_DIR / "site.webmanifest")

    # 5. Windows 多尺寸 ICO（含 16~256 全图层）
    save_multi_size_ico(
        squircle_light, WINDOWS_DIR / "app.ico", ICO_WINDOWS_SIZES
    )
    save_multi_size_ico(
        squircle_dark, WINDOWS_DIR / "app-dark.ico", ICO_WINDOWS_SIZES
    )

    # 6. macOS 原生 ICNS 与 1024 母图
    squircle_light.save(MACOS_DIR / "app-icon-1024.png", format="PNG")
    squircle_dark.save(MACOS_DIR / "app-icon-dark-1024.png", format="PNG")
    icns_light_ok = build_macos_icns(squircle_light, MACOS_DIR / "app.icns")
    icns_dark_ok = build_macos_icns(squircle_dark, MACOS_DIR / "app-dark.icns")

    if args.verify_out:
        save_verify_sheet(
            args.verify_out,
            t_light_1024,
            t_dark_1024,
            squircle_light,
            squircle_dark,
        )

    print(
        f"品牌素材构建完成：transparent(2048/1024/512) + png({len(PNG_SIZES)}×2) + web + windows.ico + macos.icns(built={icns_light_ok and icns_dark_ok})"
    )


if __name__ == "__main__":
    main()
