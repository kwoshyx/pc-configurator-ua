import re

PREFIX = {'відеокарта', 'видеокарта', 'процесор', 'процессор', 'материнська', 'материнская', 'плата', 'блок', 'живлення', 'питания',
          'ssd-диск', 'ssd', 'озу', 'оперативна', 'оперативная', "пам'ять", 'память', 'корпус', 'кулер', 'система',
          'охолодження', 'охлаждения', 'накопичувач', 'диск', 'модуль', 'набір', 'набор', 'комплект'}
CATRULES = [
    ('ram', r'ddr[345]|оперативн|\bозу\b'),
    ('ssd', r'\bssd\b|nvme|\bhdd\b|накопич|накопител'),
    ('psu', r'блок живлення|блок питания|\bpsu\b|\b\d{3,4}\s?w\b'),
    ('mb', r'материнськ|материнск|motherboard|\b[abhxz]\d{3}[a-z]?\b'),
    ('cooler', r'кулер|охолодж|охлажд|\bсво\b|liquid|cooler'),
    ('case', r'корпус|\bcase\b'),
    ('gpu', r'geforce|radeon|\brtx\b|\bgtx\b|відеокарт|видеокарт|\barc\b'),
    ('cpu', r'ryzen|core i\d|core ultra|процесор|процессор'),
]
COLORS = [('Белый', r'white|біл|белый|\bice\b|snow'), ('Розовый', r'pink|рожев|розов'),
          ('Серебристый', r'silver|срібл|серебр'), ('Серый', r'gr[ae]y|сір|серый'),
          ('Чёрный', r'black|чорн|черный|чёрный')]
TDP_GPU = {'5090': 575, '5080': 360, '5070 TI': 300, '5070': 250, '5060 TI': 180, '5060': 145, '4090': 450, '4080': 320,
           '4070': 200, '4060 TI': 160, '4060': 115, '3060': 170, '3050': 70, '9070 XT': 304, '9070': 220, '9060 XT': 160, '7800 XT': 263, '7600': 165}
BAD_MPN = re.compile(r'^(s(AM|TR|\d)|LGA|AMD|Intel|Відновлено|PCI|2x|Kit|Tray|Box|\d+x|\d{4}\b)')


def guess_cat(t):
    t = t.lower()
    for c, rx in CATRULES:
        if re.search(rx, t):
            return c


def mpn_of(title):
    best = None
    for g in re.findall(r'\(([^()]{4,60})\)', title):
        g = g.strip()
        if ',' in g or BAD_MPN.search(g):
            continue
        if re.search(r'\d', g) and (re.search(r'[A-Za-z]', g) or re.match(r'\d{3}-\d+', g)):
            best = g
    return best


def brand_of(title):
    words = re.split(r'\s+', title.strip())
    while words and words[0].lower().strip('-') in PREFIX:
        words.pop(0)
    if not words:
        return '—'
    w = words[0]
    if w.lower() == 'be' and len(words) > 1:
        return 'be quiet!'
    if w.lower() == 'western':
        return 'Western Digital'
    return w.title() if w.isupper() and len(w) > 4 else w


def color_of(t):
    for name, rx in COLORS:
        if re.search(rx, t, re.I):
            return name
    return 'Не указан'


def gb(m):
    v = int(m.group(1))
    u = m.group(2).upper()
    if u == 'MB' and v >= 1024:
        return f'{v // 1024} ГБ'
    if u in ('TB', 'ТБ'):
        return f'{v} ТБ'
    return f'{v} ГБ'


def sock(t):
    m = re.search(r'\bs?(AM[345]|1700|1851|1200|1151|1150|TR\d)\b', t)
    if m:
        return 'LGA' + m.group(1) if m.group(1).isdigit() else m.group(1).upper()


def parse_item(cat, t):
    a, tdp = {}, 0
    if cat == 'gpu':
        a['vendor'] = 'NVIDIA' if re.search(r'geforce|rtx|gtx', t, re.I) else 'AMD' if re.search(r'radeon|\bRX\b', t, re.I) else 'Intel' if re.search(r'\barc\b', t, re.I) else None
        m = re.search(r'((?:RTX|GTX)\s?\d{3,4}(?:\s?Ti)?(?:\s?SUPER)?|RX\s?\d{4}(?:\s?XT)?(?:\s?GRE)?|Arc\s?[AB]\d{3})', t, re.I)
        if m:
            a['chip'] = re.sub(r'\s+', ' ', m.group(1)).upper().replace('ARC', 'Arc')
            for k, v in TDP_GPU.items():
                if k in a['chip'].upper():
                    tdp = v
                    break
        m = re.search(r'(\d{1,5})\s?(MB|GB|ГБ)', t, re.I)
        if m:
            a['vram'] = gb(m)
        tdp = tdp or 200
    elif cat == 'cpu':
        a['socket'] = sock(t)
        m = re.search(r'(Ryzen\s?\d|Core\s?i\d|Core Ultra\s?\d)', t, re.I)
        if m:
            a['line'] = m.group(1)
        m = re.search(r'([\d.]+)\((?:[\d.]+)\)\s?GHz', t)
        if m:
            a['freq'] = m.group(1) + ' ГГц'
        m = re.search(r'\b(Box|Tray|Multipack|OEM)\b', t, re.I)
        if m:
            a['pack'] = m.group(1).title()
        tdp = 125 if re.search(r'i9|Ryzen\s?9|X3D|\d{2}0K', t) else 65
    elif cat == 'mb':
        a['socket'] = sock(t)
        m = re.search(r'\b([ABHXZW]\d{2,3}[E]?)\b', t)
        if m:
            a['chip'] = m.group(1)
        m = re.search(r'DDR[345]', t, re.I)
        if m:
            a['mem'] = m.group(0).upper()
        elif a.get('chip') in ('B850', 'X870', 'X870E', 'B650', 'X670', 'X670E', 'A620', 'B840', 'Z890', 'B860', 'H810'):
            a['mem'] = 'DDR5'
        elif a.get('chip') in ('A520', 'B450', 'B550', 'X570', 'A320', 'B350', 'X470'):
            a['mem'] = 'DDR4'
        if re.search(r'itx|-I GAMING|-I WIFI', t, re.I):
            a['form'] = 'Mini-ITX'
        elif re.search(r'micro|m-?atx|\b[A-Z]\d{2,3}M\b|\d{3}M[- ]', t, re.I):
            a['form'] = 'Micro-ATX'
        else:
            a['form'] = 'ATX'
        a['wifi'] = 'Есть' if re.search(r'wi-?fi|wifi|\bAX\b', t, re.I) else 'Нет'
        tdp = 20
    elif cat == 'ram':
        m = re.search(r'DDR[345]', t, re.I)
        if m:
            a['mem'] = m.group(0).upper()
        m = re.search(r'(\d{1,3})\s?(GB|ГБ)', t, re.I)
        if m:
            a['cap'] = m.group(1) + ' ГБ'
        m = re.search(r'(\d)x(\d{1,3})\s?(?:GB|ГБ)', t, re.I)
        if m:
            a['kit'] = f'{m.group(1)}x{m.group(2)}'
            a['cap'] = f'{int(m.group(1)) * int(m.group(2))} ГБ'
        m = re.search(r'(\d{4,5})\s?(?:MHz|МГц)', t, re.I) or re.search(r'DDR\d[ -](\d{4,5})', t, re.I) or re.search(r'\b(\d{4,5})\b', t)
        if m:
            a['speed'] = m.group(1) + ' МГц'
        tdp = 6
    elif cat == 'ssd':
        m = re.search(r'(\d{1,2})\s?(TB|ТБ|GB|ГБ)', t, re.I)
        if m:
            a['cap'] = f'{m.group(1)} ' + ('ТБ' if m.group(2).upper() in ('TB', 'ТБ') else 'ГБ')
        a['iface'] = 'M.2 NVMe' if re.search(r'nvme|m\.2', t, re.I) else 'SATA'
        tdp = 6
    elif cat == 'psu':
        m = re.search(r'(\d{3,4})\s?W', t, re.I)
        if m:
            a['watt'] = int(m.group(1))
        m = re.search(r'(Bronze|Gold|Platinum|Titanium|Silver)', t, re.I)
        if m:
            a['cert'] = '80+ ' + m.group(1).title()
    elif cat == 'cooler':
        a['type'] = 'СВО' if re.search(r'liquid|\bсво\b|aio|\b(240|280|360)\b', t, re.I) else 'Воздушный'
        tdp = 6
    elif cat == 'case':
        tdp = 5
    return {k: v for k, v in a.items() if v is not None}, tdp


def build(cat, title):
    attrs, tdp = parse_item(cat, title)
    return {'name': title, 'mpn': mpn_of(title), 'brand': brand_of(title), 'color': color_of(title),
            'rgb': 'Есть' if re.search(r'a?rgb|підсвіт|подсвет', title, re.I) else 'Нет', 'tdp': tdp, 'attrs': attrs}
