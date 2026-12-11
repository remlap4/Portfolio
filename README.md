# Palmer's portfolio

A static portfolio with Home, Work, About, Contact, a quiz, and individual project pages. The light/dark palette is inspired by [Tania Rascia](https://www.taniarascia.com/). Fonts are hosted locally; licenses are in `assets/fonts/`.

## Preview

Open `Start Portfolio.command`, or run:

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Then visit <http://127.0.0.1:8000/>. No build step or external service is needed to browse the checked-in pages.

## Edit

- `site/pages/`: page content, including each project write-up and the order-book walkthrough.
- `site/work.json`: work cards and project metadata.
- `scripts/build.py`: shared navigation, header, and static page generation.
- `styles.css`: the site layout and light/dark colour tokens.
- `script.js`, `theme.js`, `quiz.js`: navigation helpers, saved theme, filters, and quiz.
- `projects/order-book/demo.css` and `.mjs` files: the interactive matching-engine demo.

After changing page content or the shared shell, regenerate the checked-in HTML:

```sh
python3 scripts/build.py
```

The generated pages use relative links, including on GitHub Pages under `/Portfolio/`. Navigation and project content work without JavaScript. The theme follows the system until the visitor chooses a preference; the selection is saved locally. Work filters are reflected in the URL. Home is separate from the longer content pages, and there are no scroll-triggered effects or automatic demo playback.

## Checks

```sh
python3 tests/links.py
node --test projects/order-book/engine.test.mjs projects/order-book/simulation.test.mjs
```

With the preview server running, Playwright installed in your development environment, and Google Chrome available:

```sh
node tests/browser.cjs
```

The browser checks cover all 11 pages in both themes at five viewport widths, navigation and browser history, mobile menu, PDFs, the quiz, demo scenarios, and navigation without JavaScript. Set `PORTFOLIO_URL` to test another server or a deployment subpath.
