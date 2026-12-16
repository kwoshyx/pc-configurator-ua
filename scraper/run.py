"""Entry point: python scraper/run.py [--query TEXT]
Patches scrape.py: currency-aware page parsing (USD/EUR -> UAH via NBU), colours from specs,
time budget for cross-shop search, and a git commit after every finished category."""
import os, subprocess, sys, time
import scrape
import enrich

enrich.load_rates()
T0 = time.time()
COL = {}
READY = False
CROSS_BUDGET = 4 * 60


def pinfo(url):
    i = enrich.page_info(url)
    if i and i.get('color'):
        COL[url] = i['color']
    return i


scrape.page_info = pinfo
_enrich, _cross, _save = scrape.enrich, scrape.cross, scrape.save_db


def cross2(cat, d, stats):
    old = scrape.DEADLINE
    scrape.DEADLINE = min(old, time.time() + CROSS_BUDGET)
    try:
        _cross(cat, d, stats)
    finally:
        scrape.DEADLINE = old


def enrich2(cat, d, stats):
    global READY
    _enrich(cat, d, stats)
    n = 0
    for p in d.values():
        for o in p['offers']:
            if o['url'] in COL:
                p['color'] = COL[o['url']]
                n += 1
                break
    stats['colors'] = n
    READY = True


def git(*a):
    return subprocess.run(['git', *a], capture_output=True, text=True)


def save2(cat, d):
    global READY
    _save(cat, d)
    if READY and os.environ.get('GITHUB_ACTIONS'):
        READY = False
        git('config', 'user.name', 'price-bot')
        git('config', 'user.email', 'bot@users.noreply.github.com')
        git('add', 'db', 'img')
        if git('diff', '--cached', '--quiet').returncode:
            git('commit', '-m', 'Update db: ' + cat)
            git('pull', '--rebase', '-X', 'theirs')
            print('push', cat, git('push').returncode)


scrape.cross, scrape.enrich, scrape.save_db = cross2, enrich2, save2

if len(sys.argv) > 2 and sys.argv[1] == '--query':
    scrape.discover(sys.argv[2])
else:
    scrape.crawl()
