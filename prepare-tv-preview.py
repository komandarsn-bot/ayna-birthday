"""Build the independently published TV preview from the working copy."""

from argparse import ArgumentParser
from pathlib import Path
import re


ROOT = Path(__file__).resolve().parent
PREVIEW = ROOT / "tv-staging"


def preview_html():
    source = (ROOT / "screen.html").read_text(encoding="utf-8")
    source = re.sub(r'<script src="https://cdn\.jsdelivr\.net/npm/@supabase/[^"]+"></script>\s*'
                    r'<script src="config\.js"></script>',
                    '<script src="fixture.js"></script>', source)
    if '<script src="fixture.js"></script>' not in source or 'src="config.js"' in source:
        raise ValueError("TV screen setup changed. Update the preview generator before publishing.")
    policy = ("default-src 'none'; script-src 'self' https://cdnjs.cloudflare.com; "
              "style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'none'; "
              "form-action 'none'; base-uri 'none'")
    source = source.replace("<head>", f'<head>\n    <meta http-equiv="Content-Security-Policy" content="{policy}">', 1)
    source = source.replace("<title>ТВ-экран - Ayna</title>", "<title>Тестовый ТВ-экран - Ayna</title>", 1)
    source = source.replace('href="ayna-favicon-v2.svg"', 'href="../ayna-favicon-v2.svg"', 1)
    return source.replace("<body>", """<body>
    <nav class="tv-review" aria-label="Слайды тестового ТВ-экрана">
      <strong>Тестовый ТВ-экран</strong>
      <button type="button" data-preview-scene="all">Все слайды</button>
      <button type="button" data-preview-scene="ranking">Рейтинг</button>
      <button type="button" data-preview-scene="news">Объявление</button>
      <button type="button" data-preview-scene="birthdays">День рождения</button>
    </nav>""", 1)


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="Check the generated files without changing them.")
    args = parser.parse_args()
    assets = {name: (ROOT / name).read_bytes() for name in ("screen.js", "screen.css", "skillset-logo.png")}
    assets["index.html"] = preview_html().encode("utf-8")
    if args.check:
        stale = [name for name, content in assets.items()
                 if not (PREVIEW / name).is_file() or (PREVIEW / name).read_bytes() != content]
        if stale:
            parser.exit(1, f"Preview is out of date: {', '.join(stale)}\n")
        return
    PREVIEW.mkdir(exist_ok=True)
    for name, content in assets.items():
        (PREVIEW / name).write_bytes(content)


if __name__ == "__main__":
    main()
