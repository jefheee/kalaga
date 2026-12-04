import json
import math
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

REPO_ROOT = Path(__file__).resolve().parents[3]
WEBP_DIR = REPO_ROOT / "tools" / "data" / "output" / "webp_assets"
CORE_CATALOG = REPO_ROOT / "web" / "public" / "snapshots" / "core-catalog.json"
OUT_SPRITES_DIR = REPO_ROOT / "web" / "public" / "sprites"
REPORT_PATH = REPO_ROOT / "tools" / "data" / "output" / "sprite_sheet_report.json"

# Map catalog icon_key -> official extracted ttdb_ui.ttpf WebP (relative to WEBP_DIR)
OFFICIAL_DUMP_ICON_MAP: dict[str, str] = {
    "cat_mission": "icons/filter_story.webp",
    "cat_weapon": "icons/filter_weapons.webp",
    "cat_weapon_variant": "icons/filter_weapons.webp",
    "cat_store": "icons/filter_shop.webp",
    "cat_convenience": "icons/filter_shop.webp",
    "cat_vehicle": "icons/filter_vehicles.webp",
    "cat_vehicle_distinct": "icons/vehicle_garage.webp",
    "cat_race": "icons/veh_boost.webp",
    "cat_notable_race": "icons/veh_boost.webp",
    "cat_race_challenge": "icons/trophy.webp",
    "cat_stunt": "icons/veh_engine.webp",
    "cat_stunt_jump": "icons/veh_engine.webp",
    "cat_challenge": "icons/trophy.webp",
    "cat_range": "icons/map_crosshair.webp",
    "cat_range_unlocked": "icons/map_crosshair.webp",
    "cat_range_medal": "icons/trophy.webp",
    "cat_basketball": "icons/filter_activities.webp",
    "cat_meditation": "icons/filter_activities.webp",
    "cat_fitness": "icons/filter_activities.webp",
    "cat_styles": "icons/filter_activities.webp",
    "cat_style": "icons/filter_activities.webp",
    "cat_fish": "icons/equipment_fishing.webp",
    "cat_maritime": "icons/vehicle_anchor.webp",
    "cat_submerged": "icons/vehicle_anchor.webp",
    "cat_wreck": "icons/vehicle_anchor.webp",
    "cat_gear": "icons/equipment_armor.webp",
    "cat_safe": "icons/lock.webp",
    "cat_safehouse": "icons/veh_key.webp",
    "cat_property": "icons/veh_key.webp",
    "cat_armored": "icons/veh_cargo.webp",
    "cat_landmark": "icons/filter_exploration.webp",
    "cat_pin": "icons/filter_exploration.webp",
    "cat_contact": "portraits/contact_jason.webp",
    "cat_kenton": "portraits/contact_kenton.webp",
    "cat_bret": "portraits/contact_brian.webp",
}


def hex_to_rgb(hex_color: str) -> tuple[int, int, int]:
    h = (hex_color or "#FF2E93").lstrip("#")
    if len(h) == 3:
        h = "".join(c * 2 for c in h)
    try:
        return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16))
    except Exception:
        return (255, 46, 147)


def draw_vector_glyph(draw: ImageDraw.ImageDraw, icon_key: str, cx: int, cy: int, r: int):
    """Crisp high-contrast white vector glyph drawn at 4x supersampling."""
    fg = (255, 255, 255, 255)
    w = max(3, r // 5)

    if "gang" in icon_key or "faction" in icon_key:
        # Shield / skull diamond
        pts = [(cx, cy - r), (cx + r, cy - r // 3), (cx + int(r * 0.7), cy + r), (cx, cy + int(r * 1.15)), (cx - int(r * 0.7), cy + r), (cx - r, cy - r // 3)]
        draw.polygon(pts, outline=fg, width=w)
        draw.ellipse((cx - r // 3, cy - r // 3, cx + r // 3, cy + r // 3), fill=fg)
    elif "bank" in icon_key or "payday" in icon_key or "smash" in icon_key or "fence" in icon_key or "bounty" in icon_key:
        # Bank / vault / dollar bar
        draw.rectangle((cx - r, cy - int(r * 0.7), cx + r, cy + int(r * 0.7)), outline=fg, width=w)
        draw.ellipse((cx - r // 3, cy - r // 3, cx + r // 3, cy + r // 3), fill=fg)
        draw.line((cx - r, cy, cx + r, cy), fill=fg, width=w)
    elif "drone" in icon_key:
        # Quadcopter X + rotors
        d = int(r * 0.65)
        draw.line((cx - d, cy - d, cx + d, cy + d), fill=fg, width=w)
        draw.line((cx - d, cy + d, cx + d, cy - d), fill=fg, width=w)
        rr = max(4, r // 3)
        for ox, oy in [(-d, -d), (d, -d), (-d, d), (d, d)]:
            draw.ellipse((cx + ox - rr, cy + oy - rr, cx + ox + rr, cy + oy + rr), outline=fg, width=w)
    elif "flamingo" in icon_key or "animal" in icon_key:
        # Paw / wildlife star
        draw.ellipse((cx - int(r * 0.45), cy, cx + int(r * 0.45), cy + int(r * 0.75)), fill=fg)
        tr = max(4, int(r * 0.24))
        for ox, oy in [(-int(r * 0.65), -int(r * 0.2)), (-int(r * 0.25), -int(r * 0.65)), (int(r * 0.25), -int(r * 0.65)), (int(r * 0.65), -int(r * 0.2))]:
            draw.ellipse((cx + ox - tr, cy + oy - tr, cx + ox + tr, cy + oy + tr), fill=fg)
    elif "card" in icon_key or "waink" in icon_key:
        # Playing card / star collectible
        draw.rounded_rectangle((cx - int(r * 0.65), cy - int(r * 0.85), cx + int(r * 0.65), cy + int(r * 0.85)), radius=r // 4, outline=fg, width=w)
        pts = [(cx, cy - r // 2), (cx + r // 3, cy), (cx, cy + r // 2), (cx - r // 3, cy)]
        draw.polygon(pts, fill=fg)
    elif "food" in icon_key or "club" in icon_key:
        # Cup / dining icon
        pts = [(cx - int(r * 0.75), cy - int(r * 0.7)), (cx + int(r * 0.75), cy - int(r * 0.7)), (cx, cy + int(r * 0.15))]
        draw.polygon(pts, fill=fg)
        draw.line((cx, cy + int(r * 0.1), cx, cy + int(r * 0.8)), fill=fg, width=w)
        draw.line((cx - int(r * 0.45), cy + int(r * 0.8), cx + int(r * 0.45), cy + int(r * 0.8)), fill=fg, width=w)
    elif "event" in icon_key or "cheat" in icon_key:
        # Lightning bolt
        pts = [(cx + int(r * 0.15), cy - r), (cx - int(r * 0.65), cy + int(r * 0.05)), (cx - int(r * 0.05), cy + int(r * 0.05)), (cx - int(r * 0.2), cy + r), (cx + int(r * 0.65), cy - int(r * 0.1)), (cx + int(r * 0.05), cy - int(r * 0.1))]
        draw.polygon(pts, fill=fg)
    else:
        # Crisp 4-point star / diamond pin
        pts = [(cx, cy - r), (cx + int(r * 0.75), cy), (cx, cy + r), (cx - int(r * 0.75), cy)]
        draw.polygon(pts, fill=fg)


def render_badge(icon_key: str, color_hex: str, size_px: int) -> tuple[Image.Image, str]:
    """Render a crisp circular map pin badge at size_px x size_px.
    Returns (Image, source_type: 'official_dump' | 'vector_fallback').
    """
    ss = 4  # 4x supersampling for razor-sharp anti-aliasing
    S = size_px * ss
    canvas = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    draw = ImageDraw.Draw(canvas)

    rgb = hex_to_rgb(color_hex)
    pad = int(S * 0.08)
    # Dark outer halo for map legibility
    draw.ellipse((pad - 2, pad - 2, S - pad + 2, S - pad + 2), fill=(10, 12, 18, 220))
    # Colored main circle
    inner_pad = int(S * 0.13)
    draw.ellipse((inner_pad, inner_pad, S - inner_pad, S - inner_pad), fill=(*rgb, 255))
    # Subtle inner dark vignette for icon contrast
    ring_pad = int(S * 0.17)
    draw.ellipse((ring_pad, ring_pad, S - ring_pad, S - ring_pad), fill=(14, 16, 24, 145))

    dump_rel = OFFICIAL_DUMP_ICON_MAP.get(icon_key)
    dump_path = (WEBP_DIR / dump_rel) if dump_rel else None

    if dump_path and dump_path.exists():
        with Image.open(dump_path) as raw_icon:
            icon = raw_icon.convert("RGBA")
            # For portraits, circular mask!
            icon_box = int(S * 0.56)
            icon.thumbnail((icon_box, icon_box), Image.Resampling.LANCZOS)
            if dump_rel.startswith("portraits/"):
                mask = Image.new("L", icon.size, 0)
                ImageDraw.Draw(mask).ellipse((0, 0, icon.width, icon.height), fill=255)
                icon.putalpha(mask)
            ox = (S - icon.width) // 2
            oy = (S - icon.height) // 2
            canvas.alpha_composite(icon, (ox, oy))
        source_type = "official_dump"
    else:
        draw_vector_glyph(draw, icon_key, S // 2, S // 2, int(S * 0.25))
        source_type = "vector_fallback"

    out = canvas.resize((size_px, size_px), Image.Resampling.LANCZOS)
    return out, source_type


def pack_sprite_sheet(icons: list[tuple[str, Image.Image]], pixel_ratio: int) -> tuple[Image.Image, dict]:
    if not icons:
        return Image.new("RGBA", (1, 1), (0, 0, 0, 0)), {}
    cell = icons[0][1].width
    pad = 2 * pixel_ratio
    step = cell + pad
    cols = math.ceil(math.sqrt(len(icons)))
    rows = math.ceil(len(icons) / cols)
    sheet = Image.new("RGBA", (cols * step, rows * step), (0, 0, 0, 0))
    meta = {}
    for idx, (name, im) in enumerate(icons):
        c = idx % cols
        r = idx // cols
        x = c * step
        y = r * step
        sheet.paste(im, (x, y))
        meta[name] = {
            "x": x,
            "y": y,
            "width": im.width,
            "height": im.height,
            "pixelRatio": pixel_ratio,
        }
    return sheet, meta


def main():
    core = json.loads(CORE_CATALOG.read_text(encoding="utf-8"))
    categories = core.get("categories", [])

    # Collect unique icon_key -> representative color_hex
    icon_colors: dict[str, str] = {}
    for cat in categories:
        ik = cat.get("icon_key") or "cat_pin"
        if ik not in icon_colors:
            icon_colors[ik] = cat.get("color_hex") or "#FF2E93"

    sorted_keys = sorted(icon_colors.keys())
    OUT_SPRITES_DIR.mkdir(parents=True, exist_ok=True)

    icons_1x: list[tuple[str, Image.Image]] = []
    icons_2x: list[tuple[str, Image.Image]] = []
    mapped_dump: list[str] = []
    mapped_vector: list[str] = []

    for ik in sorted_keys:
        color = icon_colors[ik]
        im1, src = render_badge(ik, color, 32)
        im2, _ = render_badge(ik, color, 64)
        icons_1x.append((ik, im1))
        icons_2x.append((ik, im2))
        if src == "official_dump":
            mapped_dump.append(ik)
        else:
            mapped_vector.append(ik)

    sheet1, meta1 = pack_sprite_sheet(icons_1x, 1)
    sheet2, meta2 = pack_sprite_sheet(icons_2x, 2)

    sheet1.save(OUT_SPRITES_DIR / "kalaga-map.png", format="PNG", optimize=True)
    (OUT_SPRITES_DIR / "kalaga-map.json").write_text(json.dumps(meta1, indent=2), encoding="utf-8")
    sheet2.save(OUT_SPRITES_DIR / "kalaga-map@2x.png", format="PNG", optimize=True)
    (OUT_SPRITES_DIR / "kalaga-map@2x.json").write_text(json.dumps(meta2, indent=2), encoding="utf-8")

    report = {
        "total_icon_keys": len(sorted_keys),
        "official_dump_mapped_count": len(mapped_dump),
        "vector_fallback_count": len(mapped_vector),
        "official_dump_keys": mapped_dump,
        "vector_fallback_keys": mapped_vector,
        "files": {
            "1x_png_bytes": (OUT_SPRITES_DIR / "kalaga-map.png").stat().st_size,
            "2x_png_bytes": (OUT_SPRITES_DIR / "kalaga-map@2x.png").stat().st_size,
            "1x_size": list(sheet1.size),
            "2x_size": list(sheet2.size),
        },
    }
    REPORT_PATH.write_text(json.dumps(report, indent=2), encoding="utf-8")
    print(f"[build_sprite_sheet] Compiled {len(sorted_keys)} icon_keys -> {OUT_SPRITES_DIR}")
    print(f"[build_sprite_sheet] Official dump blips mapped: {len(mapped_dump)} | Vector fallbacks: {len(mapped_vector)}")
    print(f"[build_sprite_sheet] 1x: {sheet1.size} ({report['files']['1x_png_bytes']} B) | 2x: {sheet2.size} ({report['files']['2x_png_bytes']} B)")


if __name__ == "__main__":
    main()
