"""Lisi4ka Configurator: парсер магазинов Украины.
  python scraper/scrape.py                 - обновить цены всех товаров базы -> prices.json
  python scraper/scrape.py --query "текст"   - найти товары по запросу во всех магазинах -> catalog.json
Парсинг эвристический (ссылка на товар + цена в грн рядом). Prom/OLX намеренно не используются."""
import re, json, time, datetime, sys, hashlib, pathlib
from urllib.parse import quote, urljoin
import requests
from bs4 import BeautifulSoup

ROOT = pathlib.Path(__file__).resolve().parent.parent
STORES = {
    "Telemart": "https://telemart.ua/ua/search/?search_que=",
    "Elmir": "https://elmir.ua/ua/search/?search_que=",
    "Rozetka": "https://rozetka.com.ua/ua/search/?text=",
    "Allo": "https://allo.ua/ua/catalogsearch/result/?q=",
    "Comfy": "https://comfy.ua/ua/search/?q=",
    "Brain": "https://brain.com.ua/ukr/search/?Search=",
    "Citrus": "https://www.citrus.ua/search?query=",
    "Foxtrot": "https://www.foxtrot.com.ua/uk/search?query=",
}
HEAD = {"User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/124 Safari/537.36",
        "Accept-Language": "uk-UA,uk;q=0.9,ru;q=0.8"}
PRICE = re.compile(r"(\d[\d\s\u00a0\u202f]{2,8})\s*(?:₴|грн)")
NO = re.compile(r"немає в наявності|нема в наявності|нет в наличии|закінчив|знято з продаж|снят с продаж", re.I)
WAIT = re.compile(r"очіку|ожида|під замовлення|под заказ", re.I)
CATRULES = [
    ("ram", r"ddr[345]|оперативн|оперативна пам"),
    ("ssd", r"\bssd\b|nvme|\bhdd\b|накопич|накопител"),
    ("psu", r"блок живлення|блок питания|\bpsu\b|\b\d{3,4}\s?w\b"),
    ("mb", r"материнськ|материнск|motherboard|\b[abhxz]\d{3}[a-z]?\b"),
    ("cooler", r"кулер|охолодж|охлажд|сжо|liquid"),
    ("case", r"корпус|\bcase\b"),
    ("gpu", r"geforce|radeon|\brtx\b|\bgtx\b|відеокарт|видеокарт|\barc\b"),
    ("cpu", r"ryzen|core i\d|core ultra|процессор|процесор"),
]

def products():
    out = []
    src = (ROOT / "data.js").read_text(encoding="utf-8")
    for m in re.finditer(r'\["(\w+)","(\w+)","[^"]*","((?:[^"\\]|\\.)*)"', src):
        out.append((m.group(2), m.group(3).replace('\\"', '"')))
    cat = ROOT / "catalog.json"
    if cat.exists():
        for p in json.loads(cat.read_text(encoding="utf-8")).get("products", []):
            out.append((p["id"], p["name"]))
    return out

def toks(s):
    return [t for t in re.split(r"[^\w.]+", s.lower()) if t]

def match_score(query, title):
    q, t = set(toks(query)), set(toks(title))
    key = {x for x in q if any(c.isdigit() for c in x)}
    if key and not key <= t:
        return 0
    return len(q & t) / max(len(q), 1)

def candidates(html, base):
    soup = BeautifulSoup(html, "html.parser")
    seen, out = set(), []
    for a in soup.find_all("a", href=True):
        title = a.get_text(" ", strip=True)
        if len(title) < 12:
            continue
        url = urljoin(base, a["href"])
        if url in seen:
            continue
        node, price, txt, img = a, None, "", None
        for _ in range(4):
            node = node.parent
            if node is None:
                break
            txt = node.get_text(" ", strip=True)
            m = PRICE.search(txt)
            if m:
                price = int(re.sub(r"\D", "", m.group(1)))
                im = node.find("img")
                if im:
                    img = im.get("src") or im.get("data-src")
                    if img:
                        img = urljoin(base, img)
                break
        if not price:
            continue
        seen.add(url)
        stock = "none" if NO.search(txt) else ("order" if WAIT.search(txt) else "in")
        out.append({"title": title, "price": price, "url": url, "stock": stock, "img": img})
    return out

def get(store, base, q):
    try:
        r = requests.get(base + quote(q), headers=HEAD, timeout=25)
        time.sleep(2)
        return candidates(r.text, base) if r.status_code == 200 else []
    except Exception as e:
        print(store, "ERR", e)
        return []

def guess_cat(t):
    t = t.lower()
    for c, rx in CATRULES:
        if re.search(rx, t):
            return c

def attrs_from(cat, t):
    a = {}
    m = re.search(r"\b(AM4|AM5|LGA ?1700|LGA ?1851|LGA ?1200)\b", t, re.I)
    if m: a["socket"] = m.group(1).upper().replace(" ", "")
    m = re.search(r"DDR[345]", t, re.I)
    if m: a["mem"] = m.group(0).upper()
    m = re.search(r"(\d{1,3})\s?(GB|ГБ|TB|ТБ)", t, re.I)
    if m: a["cap"] = m.group(1) + " " + m.group(2).upper().replace("GB", "ГБ").replace("TB", "ТБ")
    if cat == "psu":
        m = re.search(r"(\d{3,4})\s?W", t, re.I)
        if m: a["watt"] = int(m.group(1))
    if cat in ("mb", "case"):
        a["form"] = "Mini-ITX" if re.search(r"itx", t, re.I) and not re.search(r"atx", t.replace("itx", ""), re.I) else ("Micro-ATX" if re.search(r"micro|\bm-?atx", t, re.I) else "ATX")
    return a

DEF_TDP = {"cpu": 90, "gpu": 200, "mb": 15, "ram": 8, "ssd": 6, "cooler": 6, "case": 5, "psu": 0}

def discover(query):
    path = ROOT / "catalog.json"
    cat = json.loads(path.read_text(encoding="utf-8")) if path.exists() else {"products": []}
    known = cat["products"]
    added = 0
    for store, base in STORES.items():
        for c in get(store, base, query)[:10]:
            if c["stock"] == "none" or match_score(query, c["title"]) < 0.5:
                continue
            kind = guess_cat(c["title"])
            if not kind:
                continue
            off = {"store": store, "price": c["price"], "url": c["url"], "stock": c["stock"], "img": c["img"]}
            hit = next((p for p in known if match_score(p["name"], c["title"]) >= 0.85 and match_score(c["title"], p["name"]) >= 0.85), None)
            if hit:
                if not any(o["store"] == store for o in hit["offers"]):
                    hit["offers"].append(off)
                continue
            known.append({"id": "x" + hashlib.md5(c["title"].encode()).hexdigest()[:8], "cat": kind, "name": c["title"],
                          "brand": c["title"].split()[0], "color": "—", "tdp": DEF_TDP[kind], "perf": 50,
                          "attrs": attrs_from(kind, c["title"]), "img": c["img"], "offers": [off]})
            added += 1
    for p in known:
        p["offers"].sort(key=lambda o: o["price"])
    path.write_text(json.dumps(cat, ensure_ascii=False, indent=1), encoding="utf-8")
    print("added", added, "total", len(known))

def refresh():
    items, hits, total = {}, 0, 0
    for pid, name in products():
        offers = []
        for store, base in STORES.items():
            total += 1
            best, bs = None, 0.0
            for c in get(store, base, name)[:15]:
                sc = match_score(name, c["title"])
                if sc >= 0.6 and sc > bs:
                    best, bs = c, sc
            if best:
                hits += 1
                if best["stock"] != "none":
                    offers.append({"store": store, "price": best["price"], "url": best["url"], "stock": best["stock"], "img": best["img"]})
        offers.sort(key=lambda o: o["price"])
        items[pid] = offers
    print(f"hits {hits}/{total}")
    if total == 0 or hits / total < 0.15:
        print("Слишком мало совпадений - prices.json не обновлён")
        return
    out = {"updated": datetime.datetime.utcnow().isoformat() + "Z", "items": items}
    (ROOT / "prices.json").write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")

if __name__ == "__main__":
    if len(sys.argv) > 2 and sys.argv[1] == "--query":
        discover(sys.argv[2])
    else:
        refresh()
