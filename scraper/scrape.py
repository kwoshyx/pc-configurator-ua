"""Сбор цен Telemart / Elmir -> prices.json. Запускается GitHub Actions.
Парсер эвристический: ищет в выдаче поиска ссылки на товары рядом с ценой в грн.
Если магазин изменит вёрстку или заблокирует запросы - prices.json не перезаписывается."""
import re, json, time, datetime, sys, pathlib
from urllib.parse import quote, urljoin
import requests
from bs4 import BeautifulSoup

ROOT = pathlib.Path(__file__).resolve().parent.parent
STORES = {
    "Telemart": "https://telemart.ua/ua/search/?search_que=",
    "Elmir": "https://elmir.ua/ua/search/?search_que=",
}
HEAD = {"User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/124 Safari/537.36",
        "Accept-Language": "uk-UA,uk;q=0.9,ru;q=0.8"}
PRICE = re.compile(r"(\d[\d\s\u00a0\u202f]{2,8})\s*(?:₴|грн)")
NO = re.compile(r"нема[єе]? в наявност|немає в наявності|нет в наличии|закінчив|снят с продаж|знято з продаж", re.I)
WAIT = re.compile(r"очіку|ожида|під замовлення|под заказ", re.I)

def products():
    src = (ROOT / "data.js").read_text(encoding="utf-8")
    out = []
    for m in re.finditer(r'\["(\w+)","(\w+)","[^"]*","((?:[^"\\]|\\.)*)"', src):
        out.append((m.group(2), m.group(3).replace('\\"', '"')))
    return out

def toks(s):
    return [t for t in re.split(r"[^\w.]+", s.lower()) if t]

def match_score(query, title):
    q, t = set(toks(query)), set(toks(title))
    key = {x for x in q if any(c.isdigit() for c in x)}
    if key and not key <= t:
        return 0
    return len(q & t) / max(len(q), 1)

def parse(html, base, query):
    soup = BeautifulSoup(html, "html.parser")
    best, bs = None, 0.0
    for a in soup.find_all("a", href=True):
        title = a.get_text(" ", strip=True)
        if len(title) < 12:
            continue
        sc = match_score(query, title)
        if sc < 0.6 or sc <= bs:
            continue
        node, price, txt = a, None, ""
        for _ in range(4):
            node = node.parent
            if node is None:
                break
            txt = node.get_text(" ", strip=True)
            m = PRICE.search(txt)
            if m:
                price = int(re.sub(r"\D", "", m.group(1)))
                break
        stock = "none" if NO.search(txt) else ("order" if WAIT.search(txt) else "in")
        if price or stock == "none":
            best, bs = {"price": price or 0, "url": urljoin(base, a["href"]), "stock": stock}, sc
    return best

def main():
    items, hits, total = {}, 0, 0
    for pid, name in products():
        offers = []
        for store, base in STORES.items():
            total += 1
            try:
                r = requests.get(base + quote(name), headers=HEAD, timeout=25)
                if r.status_code != 200:
                    print(store, pid, r.status_code); continue
                res = parse(r.text, base, name)
            except Exception as e:
                print(store, pid, "ERR", e); continue
            finally:
                time.sleep(2)
            if res and res["stock"] != "none" and res["price"] > 0:
                hits += 1
                offers.append({"store": store, **res})
            elif res:
                hits += 1
        offers.sort(key=lambda o: o["price"])
        items[pid] = offers
    print(f"hits {hits}/{total}")
    if total == 0 or hits / total < 0.2:
        print("Слишком мало совпадений - prices.json не обновлён")
        sys.exit(0)
    out = {"updated": datetime.datetime.utcnow().isoformat() + "Z", "items": items}
    (ROOT / "prices.json").write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")

if __name__ == "__main__":
    main()
