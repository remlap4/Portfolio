"""Check static relative links, assets, downloads, and fragment destinations."""
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit, unquote

ROOT = Path(__file__).resolve().parents[1]
class Links(HTMLParser):
    def __init__(self):
        super().__init__()
        self.links = []
        self.ids = set()
    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if 'id' in attrs:
            assert attrs['id'] not in self.ids, f'Duplicate id: {attrs["id"]}'
            self.ids.add(attrs['id'])
        for key in ('href', 'src'):
            if key in attrs:
                self.links.append(attrs[key])

def parse(path):
    result = Links()
    result.feed(path.read_text())
    return result

count = 0
for page in ROOT.rglob('index.html'):
    if 'node_modules' in page.parts:
        continue
    count += 1
    for link in parse(page).links:
        url = urlsplit(link)
        if url.scheme or url.netloc:
            continue
        target = page.parent / unquote(url.path) if url.path else page
        if target.is_dir():
            target = target / 'index.html'
        assert target.exists(), f'{page}: missing {link}'
        if url.fragment:
            assert unquote(url.fragment) in parse(target).ids, f'{page}: missing fragment {link}'
print(f'PASS: links, assets, downloads, anchors, and unique IDs across {count} pages.')
