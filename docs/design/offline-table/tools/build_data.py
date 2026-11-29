"""The offline table demo's data and pictures, cut from the repository (2026-11-29).

Reads each campaign's DM book (`fixtures/campaign-library/<id>/book.json`), its table edition
(heroes, creatures, fights, the world map's pins), its picture manifests and its book materials;
writes `generated/data/<id>.json` and `generated/img/<id>/…` (re-encoded WebP: a full picture for
the TV and a thumbnail for the book). No text is written here: every word is the campaign's own.

Run from the repository root: python3 -B docs/design/offline-table/tools/build_data.py
"""

from __future__ import annotations

import json
import re
import shutil
import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[4]
OUT = ROOT / "docs/design/offline-table/generated"
KIT = ROOT / "apps/web/src/assets/ui-kit"

CAMPAIGNS = [
    {
        "id": "marrow-crown",
        "dir": "campaigns/dark-fantasy-2026/marrow-crown",
        "edition": "assets/table-editions/4-players.json",
    },
    {
        "id": "lighthouse",
        "dir": "campaigns/lighthouse",
        "edition": "assets/table-editions/four-players.json",
    },
]

# Pictures for the heroes' weapons and spells: the product's GPT UI kit (decorative art only).
WEAPON_ART = {
    "longsword": "items/arming-sword",
    "handaxe": "items/guard-battleaxe",
    "rapier": "items/duelist-rapier",
    "shortbow": "weapons/shortbow",
    "quarterstaff": "items/ash-staff",
}
SPELL_ART = {name: f"spells/{name}" for name in ("healing-word", "detect-magic", "misty-step")}


def load(path: Path):
    with path.open(encoding="utf-8") as handle:
        return json.load(handle)


def save_picture(source: Path, target: Path, longest: int, quality: int) -> None:
    """Re-encodes a picture as WebP no longer than `longest` on its long side (alpha kept)."""
    if target.exists() and target.stat().st_mtime >= source.stat().st_mtime:
        return
    target.parent.mkdir(parents=True, exist_ok=True)
    image = Image.open(source)
    keep_alpha = image.mode in ("RGBA", "LA") or "transparency" in image.info
    image = image.convert("RGBA" if keep_alpha else "RGB")
    image.thumbnail((longest, longest), Image.LANCZOS)
    image.save(target, "WEBP", quality=quality, method=6)


class Pictures:
    """Copies a campaign's pictures once each and answers their URLs (relative to the page)."""

    def __init__(self, campaign: str):
        self.campaign = campaign
        self.done: dict[str, dict] = {}

    def add(self, key: str, source: Path, kind: str) -> dict | None:
        if not source.exists():
            return None
        if key in self.done:
            return self.done[key]
        sizes = {
            "scene": (1600, 82, 640),
            "portrait": (1200, 82, 520),
            "item": (640, 82, 256),
            "token": (320, 84, None),
            "map": (1800, 84, 720),
            "material": (None, None, None),
        }[kind]
        folder = OUT / "img" / self.campaign
        url = f"img/{self.campaign}/{key}.webp"
        if kind == "material":
            folder.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(source, folder / f"{key}.webp")
            entry = {"src": url}
        else:
            longest, quality, thumb = sizes
            save_picture(source, folder / f"{key}.webp", longest, quality)
            entry = {"src": url}
            if thumb:
                save_picture(source, folder / f"{key}.t.webp", thumb, 76)
                entry["thumb"] = f"img/{self.campaign}/{key}.t.webp"
        self.done[key] = entry
        return entry


def stems(name: str) -> list[str]:
    words = [w for w in re.findall(r"[а-яёa-z]+", name.lower()) if len(w) > 2]
    return [w[: max(4, len(w) - 2)] for w in words]


def mention_at(text: str, name: str) -> int:
    """Where a place's name (any case ending) first appears in `text`, or -1."""
    parts = stems(name)
    if not parts:
        return -1
    low = text.lower()
    start = 0
    while True:
        first = low.find(parts[0], start)
        if first < 0:
            return -1
        window = low[first : first + 18 * len(parts) + 20]
        if all(part in window for part in parts[1:]):
            # The first stem must start a word.
            if first == 0 or not low[first - 1].isalpha():
                return first
        start = first + 1


def first_place(texts: list[str], places: dict[str, dict], fallback: str) -> str:
    for text in texts:
        found = [(mention_at(text, p["name"]), key) for key, p in places.items() if p.get("img")]
        found = [item for item in found if item[0] >= 0]
        if found:
            return min(found)[1]
    return fallback


def build(spec: dict) -> dict:
    cid = spec["id"]
    base = ROOT / spec["dir"]
    book = load(ROOT / f"fixtures/campaign-library/{cid}/book.json")
    edition = load(base / spec["edition"])
    theme = next(t for t in load(ROOT / "apps/web/src/visual/campaign-themes/catalog.json") if t["id"] == cid)
    manifest = load(base / "assets/manifest.json")["assets"]
    battle = load(base / "assets/battle-maps/manifest.json")["maps"]
    pictures = Pictures(cid)
    runtime = {a["id"]: base / "assets" / a["runtimeFile"] for a in manifest if a.get("runtimeFile")}
    entities = {e["key"]: e for e in edition["entities"]}

    materials = {}
    mat = ROOT / "apps/web/public/book-materials" / cid
    for name in ("cover", "paper", "tray", "ribbon", "part-story", "part-world", "part-heroes",
                 "part-hero", "part-scene", "part-journal", "part-rules", "part-table"):
        entry = pictures.add(f"m-{name}", mat / f"{name}.webp", "material")
        if entry:
            materials[name] = entry["src"]
    ornament = pictures.add("m-ornament", ROOT / f"apps/web/public/table-materials/{cid}.webp", "material")
    if ornament:
        materials["ornament"] = ornament["src"]

    cover = pictures.add("cover", runtime["cover"], "scene")

    places = {}
    for key, e in entities.items():
        if e["kind"] != "location" or key == "world-map":
            continue
        img = pictures.add(key, runtime[key], "scene") if key in runtime else None
        places[key] = {"key": key, "name": e["name"], "description": e["description"], "img": img}
    pins = edition["maps"][0]["pins"] if edition.get("maps") else []
    world = pictures.add("world-map", base / "assets/world-map/world-map.webp", "map")

    items = {}
    catalog_of = {p["item"]: p.get("catalog") for p in edition.get("possessions", [])}
    for key, e in entities.items():
        if e["kind"] != "item":
            continue
        img = None
        if key in runtime:
            img = pictures.add(key, runtime[key], "item")
        elif catalog_of.get(key):
            img = pictures.add(f"kit-{catalog_of[key]}", KIT / f"catalog/items/{catalog_of[key]}.webp", "item")
        items[key] = {"key": key, "name": e["name"], "description": e["description"], "img": img}

    def mini(prefix: str, key: str):
        return pictures.add(f"mini-{key}", base / f"assets/table/{prefix}-{key}.webp", "token")

    people = []
    for person in book["people"]:
        key = person["key"]
        entity = entities.get(key, {})
        people.append({
            **person,
            "description": entity.get("description", ""),
            "img": pictures.add(key, runtime[key], "portrait") if key in runtime else None,
            "mini": mini("npcs", key),
        })

    heroes = []
    for key in edition["party"]:
        e = entities[key]
        held = [p["item"] for p in edition.get("possessions", []) if p["holder"] == key]
        weapons = [{"id": w, "art": pictures.add(f"kit-{w}", KIT / f"catalog/{WEAPON_ART[w]}.webp", "item")}
                   for w in e["sheet"]["weapons"] if w in WEAPON_ART]
        spells = [s for block in e["sheet"]["spellcasting"] for s in block["spells"]]
        heroes.append({
            "key": key,
            "name": e["name"],
            "description": e["description"],
            "sheet": e["sheet"],
            "img": pictures.add(key, runtime[key], "portrait") if key in runtime else None,
            "mini": mini("heroes", key),
            "weapons": weapons,
            "spells": [{"id": s, "art": pictures.add(f"kit-{s}", KIT / f"catalog/{SPELL_ART[s]}.webp", "item")
                        if s in SPELL_ART else None} for s in spells],
            "items": [items[i] for i in held if i in items and not i.endswith("travel-kit")],
        })

    tokens = {a["id"]: a for a in manifest if (a.get("kind") == "token")}
    encounters = []
    for enc in edition["encounters"]:
        bmap = next((m for m in battle if m.get("encounter") == enc["key"]), None)
        foes = {}
        for c in enc["combatants"]:
            if c["side"] == "party":
                continue
            e = entities[c["entity"]]
            token = None
            for tid in tokens:
                tail = tid.removeprefix("token-")
                if tail and tail in c["entity"]:
                    token = pictures.add(tid, runtime[tid], "token")
            if token is None:
                # A picture whose subjects name this creature (lighthouse's service automaton).
                shown = next((a for a in manifest if c["entity"] in (a.get("subjects") or [])), None)
                if shown and shown["id"] in runtime:
                    token = pictures.add(f"token-{shown['id']}", runtime[shown["id"]], "token")
            if token is None:
                token = mini("npcs", c["entity"]) or None
            foes[c["entity"]] = {"key": c["entity"], "name": e["name"], "description": e["description"],
                                 "statBlock": e["statBlock"], "token": token}
        encounters.append({
            **{k: enc[k] for k in ("key", "title", "location", "trigger", "battlefield", "combatants")},
            "map": {**pictures.add(f"battle-{enc['key']}", base / "assets/battle-maps" / bmap["file"], "map"),
                    "grid": bmap["grid"]} if bmap else None,
            "foes": foes,
        })

    chapters = []
    for chapter in book["chapters"]:
        pages = []
        for page in chapter["pages"]:
            place = first_place([page["title"], page["readAloud"], page["text"]], places, chapter["place"])
            pages.append({**page, "place": place})
        for key in chapter["encounters"]:
            enc = next((e for e in encounters if e["key"] == key), None)
            if not enc:
                continue
            target = next((p for p in pages if p["place"] == enc["location"]), None)
            target = target or next((p for p in pages if "бой" in p["text"].lower()), pages[-1])
            target.setdefault("encounters", []).append(key)
        chapters.append({**chapter, "pages": pages})

    return {
        "id": cid,
        "title": book["title"],
        "accent": theme["accent"],
        "lettering": theme["lettering"],
        "brief": edition["brief"],
        "world": {k: edition["world"].get(k) for k in ("worldName", "opening", "startLocation")},
        "materials": materials,
        "cover": cover,
        "worldMap": {**world, "pins": pins} if world else None,
        "places": places,
        "people": people,
        "heroes": heroes,
        "items": items,
        "encounters": encounters,
        "chapters": chapters,
        "clues": book["clues"],
        "handouts": book["handouts"],
        "routes": book.get("routes"),
        "pocket": book.get("pocket"),
    }


def main() -> None:
    (OUT / "data").mkdir(parents=True, exist_ok=True)
    shelf = []
    for spec in CAMPAIGNS:
        data = build(spec)
        with (OUT / "data" / f"{spec['id']}.json").open("w", encoding="utf-8") as handle:
            json.dump(data, handle, ensure_ascii=False, separators=(",", ":"))
        shelf.append({"id": data["id"], "title": data["title"], "accent": data["accent"],
                      "lettering": data["lettering"], "cover": data["cover"], "materials": data["materials"],
                      "intent": data["brief"].get("intent", ""), "duration": data["brief"].get("duration", ""),
                      "partySize": data["brief"].get("partySize"), "partyLevel": data["brief"].get("partyLevel"),
                      "heroes": [{"key": h["key"], "name": h["name"], "img": h["img"]} for h in data["heroes"]]})
        sys.stdout.write(f"{spec['id']}: {len(data['chapters'])} chapters, {len(data['people'])} people\n")
    with (OUT / "data" / "shelf.json").open("w", encoding="utf-8") as handle:
        json.dump(shelf, handle, ensure_ascii=False, separators=(",", ":"))


if __name__ == "__main__":
    main()
