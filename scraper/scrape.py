"""Lisi4ka Configurator crawler -> db/<category>.json + img/<id>.jpg
  python scraper/scrape.py               - crawl catalogs, add cross-shop offers by MPN, verify every offer on its product page
  python scraper/scrape.py --query TEXT  - search all shops for TEXT and add results
Price, availability and photo are taken from the product page itself (JSON-LD / meta), dead links (404) are removed.
Prom/OLX are intentionally not used."""
import re, json, time, sys, hashlib, pathlib, io, os
from concurrent.futures import ThreadPoolExecutor
from urllib.parse import urljoin, quote
import requests
from bs4 import BeautifulSoup
from parse import guess_cat, build
try:
    from PIL import Image
except Exception:
    Image = None

ROOT = pathlib.Path(__file__).resolve().parent.parent
DB = ROOT / 'db'
IMG = ROOT / 'img'
DB.mkdir(exist_ok=True)
IMG.mkdir(exist_ok=True)
HEAD = {'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36',
        'Accept-Language': 'uk-UA,uk;q=0.9,ru;q=0.8', 'Accept': 'text/html,application/xhtml+xml,*/*;q=0.8'}
S = requests.Session()
S.headers.update(HEAD)
MAXP = 60
DEADLINE = time.time() + 100 * 60
FLOOR = {'cpu': 800, 'mb': 900, 'ram': 400, 'gpu': 2500, 'ssd': 400, 'psu': 400, 'case': 350, 'cooler': 150}
LINK = {'Telemart': re.compile(r'/products/'), 'Rozetka': re.compile(r'/p\d+/?'), 'Elmir': re.compile(r'\.html')}
CRAWL = [
    ('Telemart', 'https://telemart.ua', {'gpu': ['/ua/videocard/'], 'cpu': ['/ua/processor/'], 'mb': ['/ua/motherboard/'], 'ram': ['/ua/ram/'],
        'ssd': ['/ua/ssd/'], 'psu': ['/ua/powersuply/'], 'case': ['/ua/case/', '/ua/korpus/'],
        'cooler': ['/ua/cooler/', '/ua/cooling/', '/ua/kulery/', '/ua/cpu-cooler/', '/ua/cooling-system/', '/ua/ohlazhdenie/']}, '?page={n}'),
    ('Rozetka', 'https://hard.rozetka.com.ua', {'ram': ['/memory/c80081/'], 'ssd': ['/ssd/c80109/'], 'psu': ['/ua/psu/c80086/']}, 'page={n}/'),
]
SEARCH = {
    'Telemart': 'https://telemart.ua/ua/search/?search_que=', 'Elmir': 'https://elmir.ua/ua/search/?search_que=',
    'Rozetka': 'https://rozetka.com.ua/ua/search/?text=', 'Allo': 'https://allo.ua/ua/catalogsearch/result/?q=',
    'Comfy': 'https://comfy.ua/ua/search/?q=', 'Brain': 'https://brain.com.ua/ukr/search/?Search=',
    'Citrus': 'https://www.citrus.ua/search?query=', 'Foxtrot': 'https://www.foxtrot.com.ua/uk/search?query=',
}
BASE = {'Telemart': 'https://telemart.ua', 'Elmir': 'https://elmir.ua', 'Rozetka': 'https://rozetka.com.ua', 'Allo': 'https://allo.ua',
        'Comfy': 'https://comfy.ua', 'Brain': 'https://brain.com.ua', 'Citrus': 'https://www.citrus.ua', 'Foxtrot': 'https://www.foxtrot.com.ua'}
PRICE = re.compile(r'(\d[\d\s\u00a0\u202f]{2,8})\s*(?:₴|грн)')
JUNK = re.compile(r'(?:від|от|Від)\s*\**\s*\d[\d\s\u00a0]*\s*(?:₴|грн)[^.,;]{0,14}|\d[\d\s\u00a0]*\s*(?:₴|грн)\s*/\s*(?:міс|мес)[^.,;]{0,10}')
NO = re.compile(r'немає в наявності|нема в наявності|нет в наличии|закінчив|відсутні', re.I)
WAIT = re.compile(r'очіку|ожида|під замовлення|под заказ', re.I)
BADIMG = re.compile(r'no-?image|placeholder|no-?photo|default|logo|delivery|truck|sprite|icon|stub|banner', re.I)


def fetch(url, pause=0.3):
    try:
        r = S.get(url, timeout=25)
        time.sleep(pause)
        return r.status_code, r.text
    except Exception as e:
        return 0, ''


def get(url):
    st, t = fetch(url, 1.5)
    return t if st == 200 else ''


def candidates(html, base, store=None, floor=150):
    soup = BeautifulSoup(html, 'html.parser')
    rx = LINK.get(store)
    seen, out = set(), []
    for a in soup.find_all('a', href=True):
        title = a.get_text(' ', strip=True)
        if len(title) < 12:
            continue
        url = urljoin(base, a['href']).split('#')[0]
        if url in seen or (rx and not rx.search(url)):
            continue
        node, price, txt, img = a, None, '', None
        for _ in range(4):
            node = node.parent
            if node is None:
                break
            txt = JUNK.sub(' ', node.get_text(' ', strip=True))
            ms = [int(re.sub(r'\D', '', x)) for x in PRICE.findall(txt)]
            ms = [m for m in ms if m >= floor]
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


def num(v):
    try:
        return int(round(float(str(v).replace(' ', '').replace('\u00a0', '').replace(',', '.'))))
    except Exception:
        return None


def ld_products(soup):
    out = []
    for s in soup.find_all('script', type='application/ld+json'):
        try:
            data = json.loads(s.string or s.get_text())
        except Exception:
            continue
        stack = [data]
        while stack:
            x = stack.pop()
            if isinstance(x, list):
                stack.extend(x)
            elif isinstance(x, dict):
                t = x.get('@type')
                if t == 'Product' or (isinstance(t, list) and 'Product' in t):
                    out.append(x)
                stack.extend(v for v in x.values() if isinstance(v, (dict, list)))
    return out


def page_info(url):
    st, txt = fetch(url)
    if st in (404, 410):
        return {'dead': True}
    if st != 200 or not txt:
        return None
    soup = BeautifulSoup(txt, 'html.parser')
    title = soup.title.get_text(' ', strip=True) if soup.title else ''
    if re.search(r'\b404\b|не знайден|не найден|сторінк[аи] не|страниц[аы] не', title, re.I):
        return {'dead': True}
    info = {}
    for p in ld_products(soup):
        offs = p.get('offers')
        offs = offs if isinstance(offs, list) else ([offs] if offs else [])
        for o in offs:
            if not isinstance(o, dict):
                continue
            pr = num(o.get('price') or o.get('lowPrice'))
            if pr and 'price' not in info:
                info['price'] = pr
            av = str(o.get('availability', ''))
            if av and 'stock' not in info:
                info['stock'] = 'in' if 'InStock' in av else 'order' if re.search('PreOrder|BackOrder|PreSale|LimitedAvailability', av) else 'out'
        im = p.get('image')
        if isinstance(im, list):
            im = im[0] if im else None
        if isinstance(im, dict):
            im = im.get('url')
        if im and 'img' not in info:
            info['img'] = urljoin(url, im)
    if 'price' not in info:
        m = soup.find('meta', {'property': 'product:price:amount'}) or soup.find('meta', {'itemprop': 'price'})
        if m and m.get('content'):
            info['price'] = num(m['content'])
    if 'img' not in info:
        m = soup.find('meta', {'property': 'og:image'})
        if m and m.get('content'):
            info['img'] = urljoin(url, m['content'])
    return info


def save_img(pid, url):
    f = IMG / f'{pid}.jpg'
    if f.exists():
        return f'img/{pid}.jpg'
    if not url or BADIMG.search(url):
        return None
    try:
        r = S.get(url, timeout=25, headers={'Referer': url})
        if r.status_code != 200 or len(r.content) < 3000 or 'image' not in r.headers.get('content-type', ''):
            return None
        if Image:
            im = Image.open(io.BytesIO(r.content))
            if im.mode in ('RGBA', 'LA', 'P'):
                im = im.convert('RGBA')
                bg = Image.new('RGB', im.size, 'white')
                bg.paste(im, mask=im.split()[3])
                im = bg
            else:
                im = im.convert('RGB')
            if min(im.size) < 120:
                return None
            im.thumbnail((360, 360))
            im.save(f, 'JPEG', quality=80, optimize=True)
        else:
            f.write_bytes(r.content)
        return f'img/{pid}.jpg'
    except Exception:
        return None


def pid(cat, b):
    key = b['mpn'] or re.sub(r'\W+', '', b['name'].lower())
    return cat + '-' + hashlib.md5(key.encode()).hexdigest()[:8]


def load_db(cat):
    f = DB / f'{cat}.json'
    return {p['id']: p for p in json.loads(f.read_text(encoding='utf-8'))} if f.exists() else {}


def save_db(cat, d):
    items = [p for p in d.values() if p['offers']]
    prices = sorted(min(o['price'] for o in p['offers']) for p in items)
    for p in items:
        if len(prices) > 1:
            p['perf'] = round(30 + 70 * prices.index(min(o['price'] for o in p['offers'])) / (len(prices) - 1))
        else:
            p.setdefault('perf', 50)
        for o in p['offers']:
            o.pop('img', None)
    (DB / f'{cat}.json').write_text(json.dumps(items, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')


def merge(d, cat, store, cands, replace=False):
    touched = set()
    for c in cands:
        if c['price'] < FLOOR.get(cat, 0):
            continue
        b = build(cat, c['title'])
        i = pid(cat, b)
        p = d.get(i) or {**b, 'id': i, 'img': '', 'offers': []}
        p.update({k: b[k] for k in ('attrs', 'color', 'rgb', 'tdp', 'brand', 'mpn')})
        p.pop('seed', None)
        p['offers'] = [o for o in p['offers'] if o['store'] != store]
        p['offers'].append({'store': store, 'price': c['price'], 'url': c['url'], 'stock': c['stock'], 'img': c['img']})
        d[i] = p
        touched.add(i)
    if replace:
        for i, p in list(d.items()):
            if i not in touched:
                p['offers'] = [o for o in p['offers'] if o['store'] != store]
    for p in d.values():
        p['offers'].sort(key=lambda o: o['price'])
    return len(touched)


def cross(cat, d, stats):
    """для товаров с кодом MPN ищем тот же товар в других магазинах"""
    jobs = [(p, st) for p in d.values() if p.get('mpn') for st in SEARCH if st not in {o['store'] for o in p['offers']}]

    def work(j):
        p, st = j
        if time.time() > DEADLINE:
            return
        mpn = p['mpn'].lower()
        for c in candidates(get(SEARCH[st] + quote(p['mpn'])), BASE[st], st, FLOOR.get(cat, 150))[:20]:
            if mpn in c['title'].lower() or mpn in c['url'].lower():
                p['offers'].append({'store': st, 'price': c['price'], 'url': c['url'], 'stock': c['stock'], 'img': c['img']})
                stats[st] = stats.get(st, 0) + 1
                return
    with ThreadPoolExecutor(8) as ex:
        list(ex.map(work, jobs))


def enrich(cat, d, stats):
    """проверяем каждое предложение на странице товара: 404 -> удалить, цена/наличие/фото из страницы"""
    pairs = [(p, o) for p in d.values() for o in p['offers']]

    def work(po):
        p, o = po
        if time.time() > DEADLINE:
            return
        info = page_info(o['url'])
        if info is None:
            return
        if info.get('dead'):
            o['dead'] = True
            return
        pr = info.get('price')
        if pr and pr >= FLOOR.get(cat, 0):
            o['price'] = pr
        elif o['price'] < FLOOR.get(cat, 0):
            o['dead'] = True
        if info.get('stock'):
            o['stock'] = info['stock']
        if info.get('img'):
            o['img'] = info['img']
        o['ok'] = True
    with ThreadPoolExecutor(8) as ex:
        list(ex.map(work, pairs))
    dead = 0
    for p in d.values():
        n = len(p['offers'])
        p['offers'] = [o for o in p['offers'] if not o.pop('dead', False)]
        dead += n - len(p['offers'])
        for o in p['offers']:
            o.pop('ok', None)
        p['offers'].sort(key=lambda o: o['price'])
    stats['dead'] = stats.get('dead', 0) + dead

    def photo(p):
        if time.time() > DEADLINE:
            return
        local = None
        for o in p['offers']:
            local = save_img(p['id'], o.get('img'))
            if local:
                break
        p['img'] = local or ''
    with ThreadPoolExecutor(8) as ex:
        list(ex.map(photo, [p for p in d.values() if p['offers']]))
    stats['photos'] = stats.get('photos', 0) + sum(1 for p in d.values() if p.get('img'))


def crawl():
    for store, base, cats, pager in CRAWL:
        for cat, paths in cats.items():
            d = load_db(cat)
            for path in paths:
                allc, seen = [], set()
                for n in range(1, MAXP + 1):
                    url = base + path + ('' if n == 1 else pager.format(n=n))
                    cs = [c for c in candidates(get(url), base, store, FLOOR.get(cat, 150)) if c['url'] not in seen]
                    if not cs:
                        break
                    seen.update(c['url'] for c in cs)
                    allc += cs
                print(store, cat, path, len(allc))
                if len(allc) >= 5:
                    merge(d, cat, store, allc, replace=True)
                    break
            save_db(cat, d)
    for cat in FLOOR:
        d = load_db(cat)
        stats = {}
        cross(cat, d, stats)
        enrich(cat, d, stats)
        save_db(cat, d)
        print('DONE', cat, len(d), stats)


def discover(query):
    qs = set(re.split(r'\W+', query.lower()))
    touched = {}
    for store, base in SEARCH.items():
        for c in candidates(get(base + quote(query)), BASE[store], store)[:12]:
            cat = guess_cat(c['title'])
            if not cat or not (qs & set(re.split(r'\W+', c['title'].lower()))):
                continue
            d = touched.setdefault(cat, load_db(cat))
            merge(d, cat, store, [c])
            print('found', store, cat, c['title'][:60])
    for cat, d in touched.items():
        enrich(cat, d, {})
        save_db(cat, d)


if __name__ == '__main__':
    if len(sys.argv) > 2 and sys.argv[1] == '--query':
        discover(sys.argv[2])
    else:
        crawl()
