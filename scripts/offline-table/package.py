"""Pack the built edition for a physical table and a separate player's device."""

from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parents[2]
BUILD = ROOT / "apps/web/build"
DEST = ROOT / "docs/design/offline-table"
PLAYER = {
    "player.html", "tv.html", "common.css", "player.css", "projection.css", "dice.css",
    "common.js", "player.js", "tv.js", "rolls.js", "icons.js", "windows.js",
    "dice-assets.js", "frames.js", "data/player-heroes.generated.js", "NOTICE.txt",
    "art/portrait-asya.webp", "art/portrait-tess.webp", "art/portrait-finn.webp",
    "art/desk.webp", "art/vellum.webp", "art/item-d20.webp", "art/item-d6.webp",
}
BOOK_GUIDE = """Маяк Между Ветрами

Распакуйте папку целиком. Откройте index.html в браузере.
Для второго дисплея подключите телевизор в режиме расширенного рабочего стола.
Нажмите «Показать сцену на ТВ», перенесите новое окно и нажмите «Во весь экран».
«Телевизор» в книге позволяет сначала посмотреть карту, поле боя, портрет или раздатку.
Мастер может продолжать читать независимо от показа.

«Лист игрока» в книге открывает героя этого стола. Для личного броска нажмите
на характеристику. В «Кубиках» доступны d20, d6, 2d6, модификатор и общий показ.
Закладка и здоровье героя сохраняются в браузере на этом устройстве.
"""
PLAYER_GUIDE = """Лист игрока · Маяк Между Ветрами

Распакуйте папку целиком. Откройте player.html в браузере.
Выберите Асю, Тэс или Финна. Нажмите на характеристику для личной проверки.
«Кубики» позволяют выбрать кости и модификатор. Для общего броска с этого
устройства можно открыть своё окно телевизора. Для показа на телевизоре
мастера откройте «Лист игрока» из книги на компьютере мастера.
"""


def pack(name, files, guide):
    path = DEST / name
    temporary = path.with_suffix(".tmp")
    with ZipFile(temporary, "w") as archive:
        contents = files | {"Начать.txt": guide.encode("utf-8")}
        for key, data in sorted(contents.items()):
            info = ZipInfo(key, (2026, 11, 29, 0, 0, 0))
            info.compress_type = ZIP_DEFLATED
            info.external_attr = 0o100644 << 16
            archive.writestr(info, data)
    temporary.replace(path)


if __name__ == "__main__":
    all_files = {p.relative_to(BUILD).as_posix(): p.read_bytes() for p in BUILD.rglob("*") if p.is_file()}
    if not PLAYER.issubset(all_files) or "data/dm-book.js" not in all_files:
        raise SystemExit("Run pnpm --filter @ltw/web run build first.")
    DEST.mkdir(parents=True, exist_ok=True)
    pack("lighthouse-offline.zip", all_files, BOOK_GUIDE)
    player_files = {k: v for k, v in all_files.items() if k in PLAYER or k.startswith(("fonts/", "runtime/"))}
    pack("lighthouse-player.zip", player_files, PLAYER_GUIDE)
