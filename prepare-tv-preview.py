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
                    '<script src="fixture.js?v=2"></script>', source)
    if '<script src="fixture.js?v=2"></script>' not in source or 'src="config.js"' in source:
        raise ValueError("TV screen setup changed. Update the preview generator before publishing.")
    policy = ("default-src 'none'; script-src 'self' https://cdnjs.cloudflare.com; "
              "style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'none'; "
              "form-action 'none'; base-uri 'none'")
    source = source.replace("<head>", f'<head>\n    <meta http-equiv="Content-Security-Policy" content="{policy}">', 1)
    source = source.replace("<title>ТВ-экран - Ayna</title>", "<title>Тестовый ТВ-экран - Ayna</title>", 1)
    source = source.replace('href="ayna-favicon-v2.svg"', 'href="../ayna-favicon-v2.svg"', 1)
    source, review_count = re.subn(
        r'<aside id="tv-review"[^>]*>.*?</aside>',
        '<aside class="tv-review" aria-label="Предпросмотр оформления ТВ">'
        '<span>Предпросмотр оформления · Тестовые данные</span></aside>',
        source, count=1, flags=re.DOTALL,
    )
    if review_count != 1:
        raise ValueError("TV review banner changed. Update the preview generator before publishing.")
    return source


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
