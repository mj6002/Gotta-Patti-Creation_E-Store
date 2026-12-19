import json
import re
from pathlib import Path


ROOT = Path(__file__).resolve().parent
CATEGORIES = {
    "Bajjot_Giddi": "Bajjot Giddi",
    "Lehnga": "Lehnga",
    "Pankhi": "Pankhi",
    "Potli": "Potli",
    "Rajputi_Poshakh": "Rajputi Poshakh",
    "Saaree": "Saaree",
    "Thaal_Cover": "Thaal Cover",
    "iidani": "Iidani",
    "salvar_Suit": "Salwar Suit",
}
IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}


def slug(value):
    return re.sub(r"[^a-z0-9]+", "-", value.lower()).strip("-")


def build_catalog():
    products = []
    for folder, category in CATEGORIES.items():
        images = sorted(
            (path for path in (ROOT / folder).iterdir()
             if path.is_file() and path.suffix.lower() in IMAGE_EXTENSIONS),
            key=lambda path: path.name.lower(),
        )
        for index, image in enumerate(images, start=1):
            products.append({
                "id": f"{slug(folder)}-{slug(image.stem)}",
                "name": f"{category} · {index:03d}",
                "category": category,
                "image": f"{folder}/{image.name}",
                "label": "From our collection",
            })
    return products


def main():
    products = build_catalog()
    output = "window.GPC_CATALOG = " + json.dumps(
        products, ensure_ascii=True, separators=(",", ":")
    ) + ";\n"
    (ROOT / "catalog-data.js").write_text(output, encoding="utf-8")
    print(f"Generated catalog-data.js with {len(products)} product images.")


if __name__ == "__main__":
    main()
