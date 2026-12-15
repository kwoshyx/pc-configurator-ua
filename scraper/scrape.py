"""Lisi4ka Configurator crawler -> db/<category>.json
  python scraper/scrape.py                  - crawl shop catalogs (all pages): prices, stock, photos
  python scraper/scrape.py --query TEXT     - search all shops for TEXT and add results to the db
Prom/OLX are intentionally not used. Parsing is heuristic: product link + price inside the card."""
import re, json, time, sys, hashlib, pathlib
from urllib.parse import urljoin, quote
import requests
from bs4 import BeautifulSoup
from parse import guess_cat, build

ROOT = pathlib.Path(__file__).resolve().parent.parent
DB = ROOT / 'db'
DB.mkdir(exist_ok=True)
HEAD = {'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/124 Safari/537.36',
        'Accept-Language': 'uk-UA,uk;q=0.9,ru;q=0.8'}
MAXP = 60
CRAWL = [
    ('Telemart', 'https://telemart.ua', {'gpu': ['/ua/videocard/'], 'cpu': ['/ua/processor/'], 'mb': ['/ua/motherboard/'], 'ram': ['/ua/ram/'],
        'ssd': ['/ua/ssd/'], 'psu': ['/ua/powersuply/'], 'case': ['/ua/case/', '/ua/korpus/'], 'cooler': ['/ua/cooler/', '/ua/cooling/']}, '?page={n}'),
    ('Rozetka', 'https://hard.rozetka.com.ua', {'ram': ['/memory/c80081/'], 'ssd': ['/ssd/c80109/'], 'psu': ['/ua/psu/c80086/']}, 'page={n}/'),
]
SEARCH = {
    'Telemart': 'https://telemart.ua/ua/search/?search_que=', 'Elmir': 'https://elmir.ua/ua/search/?search_que=',
    'Rozetka': 'https://rozetka.com.ua/ua/search/?text=', 'Allo': 'https://allo.ua/ua/catalogsearch/result/?q=',
    'Comfy': 'https://comfy.ua/ua/search/?q=', 'Brain': 'https://brain.com.ua/ukr/search/?Search=',
    'Citrus': 'https://www.citrus.ua/search?query=', 'Foxtrot': 'https://www.foxtrot.com.ua/uk/search?query=',
}
PRICE = re.compile(r'(\d[\d\s\u00a0\u202f]{2,8})\s*(?:₴|грн)')
JUNK = re.compile(r'(?:від|от|Від)\s*\**\s*\d[\d\s\u00a0]*\s*(?:₴|грн)[^.,;]{0,14}')
NO = re.compile(r'немає в наявності|нема в наявності|нет в наличии|закінчився|відсутні', re.I)
WAIT = re.compile(r'очіку|ожида|під замовлення|под заказ', re.I)


def get(url):
    try:
        r = requests.get(url, headers=HEAD, timeout=25)
        time.sleep(1.5)
        return r.text if r.status_code == 200 else ''
    except Exception as e:
        print('ERR', url, e)
        return ''


def candidates(html, base):
    soup = BeautifulSoup(html, 'html.parser')
    seen, out = set(), []
    for a in soup.find_all('a', href=True):
        title = a.get_text(' ', strip=True)
        if len(title) < 12:
            continue
        url = urljoin(base, a['href']).split('#')[0]
        if url in seen:
            continue
        node, price, txt, img = a, None, '', None
        for _ in range(4):
            node = node.parent
            if node is None:
                break
            txt = JUNK.sub(' ', node.get_text(' ', strip=True))
            ms = [int(re.sub(r'\D', '', x)) for x in PRICE.findall(txt)]
            if 1 <= len(ms) <= 3:
                price = min(ms)
                im = node.find('img')
                if im:
                    img = im.get('src') or im.get('data-src')
                    img = urljoin(base, img) if img and not img.startswith('data:') else None
                break
            if len(ms) > 3:
                break
        if not price:
            continue
        seen.add(url)
        stock = 'out' if NO.search(txt) else ('order' if WAIT.search(txt) else 'in')
        out.append({'title': title, 'price': price, 'url': url, 'stock': stock, 'img': img})
    return out


def pid(cat, b):
    key = b['mpn'] or re.sub(r'\W+', '', b['name'].lower())
    return cat + '-' + hashlib.md5(key.encode()).hexdigest()[:8]


def load_db(cat):
    f = DB / f'{cat}.json'
    return {p['id']: p for p in json.loads(f.read_text(encoding='utf-8'))} if f.exists() else {}


def save_db(cat, d):
    items = list(d.values())
    prices = sorted(min(o['price'] for o in p['offers']) for p in items if p['offers'])
    for p in items:
        if p['offers'] and len(prices) > 1:
            p['perf'] = round(30 + 70 * prices.index(min(o['price'] for o in p['offers'])) / (len(prices) - 1))
        else:
            p.setdefault('perf', 50)
    (DB / f'{cat}.json').write_text(json.dumps(items, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')


def merge(d, cat, store, cands, replace=False):
    touched = set()
    for c in cands:
        b = build(cat, c['title'])
        i = pid(cat, b)
        p = d.get(i) or {**b, 'id': i, 'img': '', 'offers': []}
        p.update({k: b[k] for k in ('attrs', 'color', 'rgb', 'tdp', 'brand', 'mpn')})
        p.pop('seed', None)
        p['offers'] = [o for o in p['offers'] if o['store'] != store]
        p['offers'].append({'store': store, 'price': c['price'], 'url': c['url'], 'stock': c['stock'], 'img': c['img']})
        if c['img'] and not p.get('img'):
            p['img'] = c['img']
        d[i] = p
        touched.add(i)
    if replace:
        for i, p in list(d.items()):
            if i not in touched:
                p['offers'] = [o for o in p['offers'] if o['store'] != store]
                if p.get('seed'):
                    del d[i]
    for p in d.values():
        p['offers'].sort(key=lambda o: o['price'])
    return len(touched)


def crawl():
    for store, base, cats, pager in CRAWL:
        for cat, paths in cats.items():
            d = load_db(cat)
            for path in paths:
                allc, seen = [], set()
                for n in range(1, MAXP + 1):
                    url = base + path + ('' if n == 1 else pager.format(n=n))
                    cs = [c for c in candidates(get(url), base) if c['url'] not in seen]
                    if not cs:
                        break
                    seen.update(c['url'] for c in cs)
                    allc += cs
                print(store, cat, path, len(allc))
                if len(allc) >= 5:
                    merge(d, cat, store, allc, replace=True)
                    break
            save_db(cat, d)


def discover(query):
    qs = set(re.split(r'\W+', query.lower()))
    for store, base in SEARCH.items():
        for c in candidates(get(base + quote(query)), base)[:12]:
            cat = guess_cat(c['title'])
            if not cat or not (qs & set(re.split(r'\W+', c['title'].lower()))):
                continue
            d = load_db(cat)
            merge(d, cat, store, [c])
            save_db(cat, d)
            print('added', store, cat, c['title'][:60])


if __name__ == '__main__':
    if len(sys.argv) > 2 and sys.argv[1] == '--query':
        discover(sys.argv[2])
    else:
        crawl()
