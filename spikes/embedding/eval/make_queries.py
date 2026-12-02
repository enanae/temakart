"""Writes the theme search queries the harness embeds.

Each theme gets two queries, the way a user might search:
  - "name": just the theme name, a few words.
  - "description": the name plus a one-sentence definition.
"""
import json
from pathlib import Path

from answer_key import themes

OUT = Path(__file__).resolve().parent.parent / "results" / "queries.json"


def main():
    queries = []
    for theme in themes():
        queries.append({"theme": theme.code, "style": "name", "text": theme.name})
        queries.append({"theme": theme.code, "style": "description", "text": f"{theme.name}. {theme.definition}"})
    OUT.parent.mkdir(exist_ok=True)
    OUT.write_text(json.dumps(queries, ensure_ascii=False, indent=2))
    print(f"Wrote {len(queries)} queries to {OUT}")


if __name__ == "__main__":
    main()
