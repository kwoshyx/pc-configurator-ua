"""Entry point: python scraper/run.py [--query TEXT]
Patches scrape.py with currency-aware page parsing (USD/EUR -> UAH via NBU) and page colours."""
import sys
import scrape
import enrich

enrich.load_rates()
COL = {}


def pinfo(url):
    i = enrich.page_info(url)
    if i and i.get('color'):
        COL[url] = i['color']
    return i


scrape.page_info = pinfo
_enrich = scrape.enrich


def enrich2(cat, d, stats):
    _enrich(cat, d, stats)
    n = 0
    for p in d.values():
        for o in p['offers']:
            if o['url'] in COL:
                p['color'] = COL[o['url']]
                n += 1
                break
    stats['colors'] = n


scrape.enrich = enrich2

if len(sys.argv) > 2 and sys.argv[1] == '--query':
    scrape.discover(sys.argv[2])
else:
    scrape.crawl()
