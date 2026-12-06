#!/usr/bin/env python3
"""Replace audited mismatches with English-language, attributed source images.

Run in CI, never in the player. No translations or generated labels are baked
over the photographs. The modern map uses published NGA cartography.
"""
import json
import pathlib
import runpy
from PIL import Image, ImageOps

ROOT = pathlib.Path(__file__).resolve().parents[1]
venues = runpy.run_path(str(ROOT / "scripts/source_story_venues.py"))
relics = runpy.run_path(str(ROOT / "scripts/source_real_relics.py"))
SOURCES = {
    "stormglass": "London traffic showing as light trails (11689362676).jpg",
    "bleakwater": "DCUSA.Gallery10.TargetBlackFriday.Wikipedia.jpg",
    "condoms": "Condom box durex.jpg",
    "worldmap": "World map, 2023.jpg",
}


def main():
    manifest_path = ROOT / "assets/story-venues/sources.json"
    manifest = json.loads(manifest_path.read_text())
    for place in ("stormglass", "bleakwater"):
        original = venues["get_image"](SOURCES[place])
        for shot in range(3):
            venues["render"](original, shot, ROOT / f"assets/story-venues/{place}-{shot+1}.webp")
        manifest[place]["source_name"] = SOURCES[place]
    relics["process"](relics["fetch"](SOURCES["condoms"]), ROOT / "assets/objects-photography/condoms.webp")
    # A square centre crop would remove the Americas and the Pacific. Preserve
    # the entire published map with a neutral border instead.
    original = relics["fetch"](SOURCES["worldmap"])
    paper = Image.new("RGB", (820, 820), "#19252c")
    fitted = ImageOps.contain(original, (796, 756), Image.Resampling.LANCZOS)
    paper.paste(fitted, ((820-fitted.width)//2, (820-fitted.height)//2))
    paper.save(ROOT / "assets/objects-photography/worldmap.webp", "WEBP", quality=90, method=6)
    manifest_path.write_text(json.dumps(manifest, indent=2)+"\n")
    (ROOT / "assets/english-sources.json").write_text(json.dumps({
        key: {"file": name, "source": "https://commons.wikimedia.org/wiki/File:"+name.replace(" ", "_")}
        for key, name in SOURCES.items()
    }, indent=2)+"\n")
    print("English packaging, London night traffic, actual Black Friday crowds and modern world map sourced.")


if __name__ == "__main__":
    main()
