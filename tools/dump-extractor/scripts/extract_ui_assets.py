import json
import os
import re
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path
from PIL import Image

REPO_ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(REPO_ROOT / "tools" / "vendor" / "re" / "gta6-explorer"))
from gta6x.names import hash64  # noqa: E402

DUMP_DIR = Path(os.environ.get("GTA6_DUMP_DIR", r"D:\Jogos\GTA6.Xbox.v1.0.2.1-CYBERLEEK"))
TTDB_UI = DUMP_DIR / "data" / "ttdb" / "ui" / "ttdb_ui.ttpf"
FORGE9 = REPO_ROOT / "tools" / "vendor" / "re" / "forge9" / "target" / "release" / "forge9.exe"
CATALOG_PATH = REPO_ROOT / "tools" / "data" / "output" / "ttpf_catalog.json"
RESOLVED_PATH = REPO_ROOT / "tools" / "data" / "output" / "ttdb_ui_resolved_names.json"
EXISTING_ICONS_DIR = REPO_ROOT / "tools" / "data" / "output" / "extracted_ui_icons" / "ttdb_ui_icons"
OUT_WEBP_DIR = REPO_ROOT / "tools" / "data" / "output" / "webp_assets"
TMP_PNG_DIR = REPO_ROOT / "tools" / "data" / "output" / "_tmp_decoded_png"


def expand_resolved_names(cat_entries: list[dict], initial: dict[str, str]) -> dict[str, str]:
    target_hashes = {e["hash64"]: e for e in cat_entries}
    resolved = dict(initial)

    def try_word(w: str):
        if not w:
            return
        h = f"{hash64(w):016x}"
        if h in target_hashes and h not in resolved:
            resolved[h] = w

    extra_words = [
        "robbery", "robberies", "crime", "crimes", "criminal", "heist", "heists", "gang", "gangs", "gang_ops",
        "collectible", "collectibles", "collection", "collections", "discovery", "discoveries", "landmark", "landmarks",
        "service", "services", "store", "stores", "shop", "shops", "food", "dining", "drink", "drinks", "bar", "bars",
        "club", "clubs", "nightlife", "entertainment", "sport", "sports", "recreation", "race", "races", "racing",
        "stunt", "stunts", "animal", "animals", "wildlife", "hunt", "hunting", "fish", "fishing", "nature", "water",
        "marine", "maritime", "safe", "safes", "safehouse", "safehouses", "property", "properties", "home", "homes",
        "motel", "hotel", "contact", "contacts", "stranger", "strangers", "side", "mission", "missions", "event",
        "events", "random", "ambient", "challenge", "challenges", "gear", "equipment", "clothes", "clothing",
        "wardrobe", "barber", "tattoo", "beauty", "gun", "guns", "ammo", "ammunation", "garage", "garages", "mod",
        "modshop", "repair", "fuel", "gas", "parking", "fast_travel", "travel", "transit", "airport", "port", "marina",
        "helipad", "hospital", "police", "medical", "emergency", "misc", "other", "all", "custom", "user", "waypoint",
        "waypoints", "poi", "pois", "important", "completed", "incomplete", "locked", "unlocked", "active", "available",
        "hidden", "secret", "secrets", "mystery", "treasure", "bounty", "bounties", "money", "cash", "bank", "banks",
        "atm", "atms", "pawn", "fence", "drug", "drugs", "smuggling", "business", "businesses", "fitness", "gym",
        "health", "wellness", "meditation", "basketball", "golf", "tennis", "range", "shooting", "drone", "drones",
        "flamingo", "flamingos", "waink", "cards", "mural", "murals", "art", "street_art", "photo", "photos", "music",
        "radio", "stats", "statistics", "vehicles", "weapons", "story", "story_summary", "summary", "compendium",
        "jason", "lucia", "jason_duval", "lucia_caminos", "general", "total", "completion", "overview", "profile",
        "filter", "map", "radar", "minimap", "hud", "pause", "progress", "transport", "exploration",
    ]
    prefixes = [
        "filter_", "blip_", "radar_", "map_", "map_icon_", "hud_", "pause_", "progress_", "card_",
        "category_", "cat_", "legend_", "ui_", "icon_", "stat_", "stats_", "award_", "menu_", "tab_",
        "progress_card_", "progress_bg_", "tile_", "grid_sml_", "grid_lrg_", "hub_", "bg_", "portrait_",
    ]
    for p in prefixes:
        for w in extra_words:
            try_word(p + w)
            try_word(p + w + "_01")
            try_word(p + w + "_bg")
            try_word(p + w + "_icon")
            try_word(p + w + "_card")

    return resolved


def decode_texture(index: int, hash64_hex: str) -> Path:
    # Reuse already-extracted <=128px PNG if present
    existing = EXISTING_ICONS_DIR / f"{index}_{hash64_hex}.png"
    if existing.exists():
        return existing
    TMP_PNG_DIR.mkdir(parents=True, exist_ok=True)
    out_png = TMP_PNG_DIR / f"{index}_{hash64_hex}.png"
    if out_png.exists():
        return out_png
    subprocess.run(
        [str(FORGE9), "texture", str(TTDB_UI), "--decode", str(index), "-o", str(out_png)],
        check=True,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    return out_png


def save_webp(src_png: Path, dst_webp: Path, max_w: int, max_h: int, quality: int = 82) -> dict:
    dst_webp.parent.mkdir(parents=True, exist_ok=True)
    with Image.open(src_png) as im:
        im = im.convert("RGBA")
        if im.width > max_w or im.height > max_h:
            im.thumbnail((max_w, max_h), Image.Resampling.LANCZOS)
        im.save(dst_webp, format="WEBP", quality=quality, method=6)
        w, h = im.size
    return {
        "file": str(dst_webp.relative_to(OUT_WEBP_DIR)).replace("\\", "/"),
        "w": w,
        "h": h,
        "bytes": dst_webp.stat().st_size,
    }


def classify_asset(name: str) -> tuple[str, int, int, int]:
    """Return (folder, max_w, max_h, quality)."""
    if name.startswith("contact_"):
        return ("portraits", 128, 128, 84)
    if name.startswith("region_"):
        return ("regions", 512, 128, 82)
    if name.startswith(("filter_", "veh_", "vehicle_", "weather_icon_", "stat_", "map_", "menu_")) or name in ("lock", "trophy"):
        return ("icons", 128, 128, 86)
    if name.startswith(("equipment_", "weapon_", "weaponspec_")):
        return ("thumbs", 512, 256, 82)
    if name.startswith(("grid_", "save_game_", "weather_bg_")):
        return ("cards", 640, 320, 80)
    return ("misc", 256, 256, 82)


def main():
    cat = json.loads(CATALOG_PATH.read_text(encoding="utf-8"))
    entries = cat["ttdb_ui"]["entries"]
    by_hash = {e["hash64"]: e for e in entries}

    initial = {}
    if RESOLVED_PATH.exists():
        prev = json.loads(RESOLVED_PATH.read_text(encoding="utf-8"))
        initial = {h: v["name"] for h, v in prev.items()}

    resolved = expand_resolved_names(entries, initial)
    out_resolved = {}
    for h, name in resolved.items():
        e = by_hash[h]
        out_resolved[h] = {
            "index": e["index"],
            "w": e["w"],
            "h": e["h"],
            "format": e["format"],
            "name": name,
        }
    RESOLVED_PATH.write_text(json.dumps(out_resolved, indent=2), encoding="utf-8")
    print(f"[extract_ui_assets] Total resolved official ttdb_ui textures: {len(out_resolved)}")

    # Decode & convert all resolved textures in parallel
    results = []
    errors = []

    def process_one(h: str, info: dict):
        name = info["name"]
        folder, max_w, max_h, quality = classify_asset(name)
        src_png = decode_texture(info["index"], h)
        dst_webp = OUT_WEBP_DIR / folder / f"{name}.webp"
        meta = save_webp(src_png, dst_webp, max_w, max_h, quality)
        return {
            "name": name,
            "folder": folder,
            "index": info["index"],
            "hash64": h,
            "src_png": str(src_png),
            **meta,
        }

    with ThreadPoolExecutor(max_workers=8) as pool:
        futs = {pool.submit(process_one, h, info): info["name"] for h, info in out_resolved.items()}
        for fut in as_completed(futs):
            nm = futs[fut]
            try:
                results.append(fut.result())
            except Exception as exc:
                errors.append((nm, str(exc)))

    results.sort(key=lambda r: (r["folder"], r["name"]))
    by_folder = {}
    total_bytes = 0
    for r in results:
        by_folder[r["folder"]] = by_folder.get(r["folder"], 0) + 1
        total_bytes += r["bytes"]

    manifest_out = {
        "generated_at": __import__("datetime").datetime.now(__import__("datetime").timezone.utc).isoformat(),
        "total_extracted": len(results),
        "total_bytes": total_bytes,
        "by_folder": by_folder,
        "errors": errors,
        "assets": results,
    }
    (OUT_WEBP_DIR / "extraction_manifest.json").write_text(
        json.dumps(manifest_out, indent=2), encoding="utf-8"
    )
    print(f"[extract_ui_assets] Extracted {len(results)} WebP assets ({total_bytes / 1024 / 1024:.2f} MB), errors={len(errors)}")
    print(f"[extract_ui_assets] Breakdown by folder: {by_folder}")


if __name__ == "__main__":
    main()
