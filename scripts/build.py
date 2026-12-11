"""Build the static portfolio with Python's standard library: python3 scripts/build.py."""
from pathlib import Path
from html import escape
import json

ROOT = Path(__file__).resolve().parents[1]
PAGES = ROOT / 'site/pages'
PROJECTS = json.loads((ROOT / 'site/work.json').read_text())
ICONS = {
 'home': '<path d="m3 10 9-7 9 7v10H3Z"/><path d="M9 20v-7h6v7"/>',
 'work': '<rect x="3" y="7" width="18" height="14" rx="2"/><path d="M8 7V3h8v4M3 12h18M10 12v3h4v-3"/>',
 'about': '<circle cx="12" cy="7" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/>',
 'contact': '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 6 9 7 9-7"/>',
 'quiz': '<path d="m9 3-6 9h7l-1 9 12-13h-8l2-5Z"/>',
}
def icon(key):
 return f'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{ICONS[key]}</svg>'
def render(path, title, active, body, demo=False):
 dest = ROOT / path
 prefix = '../' * (len(Path(path).parts)-1) or './'
 nav = ''
 for key, label, target in [('home','Home',''),('work','Work','work/'),('about','About me','about/'),('contact','Contact','contact/')]:
  current = ' aria-current="page"' if active == key else ''
  nav += f'<a id="nav-{key}" href="{prefix}{target}"{current}>{icon(key)}<span>{label}</span></a>'
 back = f'<a class="back-link" href="{prefix}work/">← Back to work</a>' if active == 'work' and path != 'work/index.html' else f'<span class="page-crumb">{escape(title)}</span>'
 extra = '<link rel="stylesheet" href="demo.css">' if demo else ''
 extra_script = '<script type="module" src="demo.mjs"></script>' if demo else ''
 html = f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>{escape(title)} · Palmer Zukerman Schure</title>
<meta name="description" content="I'm Palmer, a math and computer science graduate in Toronto. Here are the things I've built, researched, and learned along the way.">
<meta property="og:title" content="{escape(title)} · Palmer Zukerman Schure">
<meta property="og:description" content="A few things I've built, some research, and a little about me.">
<meta property="og:image" content="https://remlap4.github.io/Portfolio/og-image.png">
<script src="{prefix}theme.js"></script>
{extra}<link rel="stylesheet" href="{prefix}styles.css">
<script src="{prefix}script.js" defer></script>{extra_script}
{'<script src="../quiz.js" defer></script>' if active == 'quiz' else ''}
</head>
<body class="portfolio {'home-page' if active == 'home' else ''} {'demo-page' if demo else ''}">
<a class="skip-link" href="#main">Skip to content</a>
<aside class="sidebar" id="sidebar">
 <a class="identity" href="{prefix}" aria-label="Palmer Zukerman Schure, home"><span class="monogram">p<span>.</span></span><span>Palmer Zukerman Schure<small>A little corner of the internet.</small></span></a>
 <p class="nav-label">Have a look around</p>
 <nav class="primary-nav" aria-label="Main navigation">{nav}</nav>
 <div class="sidebar-bottom">
  <a class="quiz-link" href="{prefix}quiz/" {'aria-current="page"' if active == 'quiz' else ''}>{icon('quiz')}<span>A little quiz<small>For the curious</small></span><span aria-hidden="true">↗</span></a>
  <div class="social-links"><a href="https://github.com/remlap4">GitHub ↗</a><a href="https://www.linkedin.com/in/palmer-zukerman-schure/">LinkedIn ↗</a></div>
  <div class="sidebar-note"><span class="status-dot"></span> Toronto, Canada</div>
 </div>
</aside>
<div class="site-body">
 <header class="topbar">
  <button class="mobile-menu" type="button" aria-label="Menu" aria-controls="sidebar" aria-expanded="false" hidden>☰ <span>Menu</span></button>
  {back}
  <div class="header-actions">
   <button class="theme-toggle" type="button" aria-label="Switch colour theme" hidden><span class="theme-icon" aria-hidden="true">◐</span><span class="theme-label">Theme</span></button>
   <details class="resume-menu" id="resume"><summary>Résumé <span aria-hidden="true">↓</span></summary><div class="resume-options">
    <span class="menu-caption">Choose a version</span>
    <a href="{prefix}resumes/SWE%20Resume/Palmer_Zukerman_Schure_Resume.pdf" download>Software engineering <span>PDF ↓</span></a>
    <a href="{prefix}resumes/ML%20Resume/Palmer_Zukerman_Schure_Resume.pdf" download>Machine learning <span>PDF ↓</span></a>
   </div></details>
  </div>
 </header>
 <main id="main" class="{'home-main' if active == 'home' else 'content'}" tabindex="-1">{body}</main>
 {'<footer class="page-footer"><span>Palmer Zukerman Schure</span><a href="mailto:palmer.schure@gmail.com">Say hello ↗</a></footer>' if active != 'home' else ''}
</div>
</body></html>'''
 dest.parent.mkdir(parents=True,exist_ok=True)
 dest.write_text("\n".join(line.rstrip() for line in html.splitlines()) + "\n")

for key,title in [('home','Home'),('about','About me'),('contact','Contact'),('quiz','A little quiz')]:
 render('index.html' if key=='home' else f'{key}/index.html',title,key,(PAGES / f'{key}.html').read_text())

cards = []
for i,p in enumerate(PROJECTS,1):
 cards.append(f'''<article class="work-card" data-category="{p['category']}">
 <div class="card-top"><span class="category-label">{p['label']}</span><span class="card-index">0{i}</span></div>
 <h2><a href="../projects/{p['slug']}/">{escape(p['title'])}</a></h2>
 <p class="card-description">{escape(p['description'])}</p>
 <div class="card-metric"><strong>{escape(p['metric'])}</strong><span>{escape(p['metric_label'])}</span></div>
 <div class="card-tags">{''.join(f'<span>{escape(t)}</span>' for t in p['tags'])}</div>
 <div class="card-bottom"><span>{escape(p['context'])}</span><span class="card-arrow" aria-hidden="true">↗</span></div>
 </article>''')
 if p['slug'] != 'order-book':
  subtitle = f'<p class="project-subtitle">{escape(p["subtitle"])}</p>' if p.get('subtitle') else ''
  body = f'''<article class="case-study"><p class="eyebrow">{p['label']} · {p['context']}</p><h1>{escape(p['title'])}</h1>{subtitle}<p class="page-intro">{escape(p['description'])}</p><div class="card-tags">{''.join(f'<span>{escape(t)}</span>' for t in p['tags'])}</div>{(PAGES / (p['slug']+'.html')).read_text()}<a class="text-link" href="../../work/">← Back to all work</a></article>'''
  render(f"projects/{p['slug']}/index.html",p['title'],'work',body)
filters = ''.join(f'<button type="button" data-filter="{key}" aria-pressed="{str(key=="all").lower()}">{label}<span>{count}</span></button>' for key,label,count in [('all','All work',6),('projects','Projects',2),('internships','Internships',2),('research','Research',2)])
render('work/index.html','Work','work',f'''<p class="eyebrow">Things I've spent time on</p><h1>My work<span class="accent">.</span></h1><p class="page-intro">Some things I built on my own, some with a team, and a few questions I chased at university.</p><div class="work-filters" role="group" aria-label="Filter work" hidden>{filters}</div><p class="sr-only" id="filter-status" role="status"></p><div class="work-grid">{''.join(cards)}</div>''')
render('projects/order-book/index.html','Limit Order Book & Matching Engine','work',(PAGES / 'order-book.html').read_text(),demo=True)
print('Built 11 static pages.')
