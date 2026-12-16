"""Page parsing with currency conversion and colour extraction (patched into scrape.py by run.py)."""
import re, json, time
from urllib.parse import urljoin
import requests
from bs4 import BeautifulSoup

RATES = {'UAH': 1.0, 'USD': 41.5, 'EUR': 48.5, 'PLN': 10.0}
S = requests.Session()
S.headers.update({'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124.0 Safari/537.36',
                  'Accept-Language': 'uk-UA,uk;q=0.9,ru;q=0.8'})


def load_rates():
    try:
        for x in requests.get('https://bank.gov.ua/NBUStatService/v1/statdirectory/exchange?json', timeout=20).json():
            if x['cc'] in RATES:
                RATES[x['cc']] = float(x['rate'])
        print('NBU rates', RATES)
    except Exception as e:
        print('NBU rates failed, using defaults', e)


def fetch(url, pause=0.3):
    try:
        r = S.get(url, timeout=25)
        time.sleep(pause)
        return r.status_code, r.text
    except Exception:
        return 0, ''


def num(v):
    try:
        return float(str(v).replace(' ', '').replace('\u00a0', '').replace(',', '.'))
    except Exception:
        return None


def to_uah(value, cur):
    """value in currency cur -> integer UAH (None if the currency is unknown)"""
    v = num(value)
    if v is None:
        return None
    c = {'UAH': 'UAH', 'GRN': 'UAH', 'USD': 'USD', 'EUR': 'EUR', 'PLN': 'PLN'}.get((cur or 'UAH').strip().upper())
    if not c:
        return None
    return int(round(v * RATES[c]))


COLMAP = [('срібл', 'Серебристый'), ('серебр', 'Серебристый'), ('silver', 'Серебристый'), ('чорн', 'Чёрный'), ('черн', 'Чёрный'),
          ('чёрн', 'Чёрный'), ('black', 'Чёрный'), ('біл', 'Белый'), ('бел', 'Белый'), ('white', 'Белый'), ('сір', 'Серый'),
          ('сер', 'Серый'), ('grey', 'Серый'), ('gray', 'Серый'), ('рожев', 'Розовый'), ('розов', 'Розовый'), ('pink', 'Розовый'), ('червон', 'Красный'),
          ('красн', 'Красный'), ('red', 'Красный'), ('синій', 'Синий'), ('синий', 'Синий'), ('блакит', 'Синий'), ('голуб', 'Синий'),
          ('blue', 'Синий'), ('зелен', 'Зелёный'), ('green', 'Зелёный'), ('золот', 'Золотой'), ('gold', 'Золотой'),
          ('фіолет', 'Фиолетовый'), ('фиолет', 'Фиолетовый'), ('purple', 'Фиолетовый'), ('помаранч', 'Оранжевый'),
          ('оранж', 'Оранжевый'), ('жовт', 'Жёлтый'), ('желт', 'Жёлтый'), ('коричн', 'Коричневый'), ('brown', 'Коричневый')]


def map_color(txt):
    t = (txt or '').lower().strip()
    best = None
    for k, v in COLMAP:
        m = re.search(r'(?:^|[^\w])' + re.escape(k), t)
        if m and (best is None or m.start() < best[0]):
            best = (m.start(), v)
    return best[1] if best else None


def color_from(soup):
    lab_rx = re.compile(r'^\s*(колір|цвет|колір корпусу|цвет корпуса)\s*:?\s*$', re.I)
    for lab in soup.find_all(string=lab_rx):
        el = lab.parent
        for cand in (el.find_next_sibling(), el.parent.find_next_sibling() if el.parent else None):
            if cand is not None:
                c = map_color(cand.get_text(' ', strip=True))
                if c:
                    return c
    m = re.search(r'(?:Колір|Цвет)\s*[:\-]\s*([A-Za-z\u0400-\u04FF\u2019\' ]{3,25})', soup.get_text(' ', strip=True))
    return map_color(m.group(1)) if m else None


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


def parse_page(url, txt):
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
            raw = o.get('price') if o.get('price') not in (None, '') else o.get('lowPrice')
            pr = to_uah(raw, o.get('priceCurrency'))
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
            cm = soup.find('meta', {'property': 'product:price:currency'}) or soup.find('meta', {'itemprop': 'priceCurrency'})
            pr = to_uah(m['content'], cm.get('content') if cm else 'UAH')
            if pr:
                info['price'] = pr
    if 'img' not in info:
        m = soup.find('meta', {'property': 'og:image'})
        if m and m.get('content'):
            info['img'] = urljoin(url, m['content'])
    col = color_from(soup)
    if col:
        info['color'] = col
    return info


def page_info(url):
    st, txt = fetch(url)
    if st in (404, 410):
        return {'dead': True}
    if st != 200 or not txt:
        return None
    return parse_page(url, txt)
