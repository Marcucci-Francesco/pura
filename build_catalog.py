#!/usr/bin/env python3
"""
Pura · costruttore del catalogo (gira ogni notte su GitHub Actions, gratis).

1. Scarica i file completi di Open Beauty Facts e Open Products Facts (rigenerati ogni notte).
2. Tiene i prodotti delle 6 porte (dalla categoria o, se manca, dal nome in 6 lingue).
3. Se un prodotto non ha ingredienti, li prende da un prodotto identico (stessa marca e stesso nome).
4. Assegna i segnalibri con le regole in config/ (nessuna AI, nessun costo).
5. Scrive site/data/: index.json (lista leggera), p/XX.json (schede complete), meta.json, report.json.
6. Confronta con il giro precedente: prodotti nuovi, tolti, cambiati di porta.

Solo librerie standard di Python (3.9+).
Uso:  python3 build_catalog.py           (scarica i file se mancano o sono vecchi di 20 ore)
      PURA_OFFLINE=1 python3 build_catalog.py   (usa i file già scaricati)
"""
import collections
import datetime as dt
import gzip
import json
import os
import re
import shutil
import sys
import time
import unicodedata
import urllib.request

ROOT = os.path.dirname(os.path.abspath(__file__))
CONFIG = os.path.join(ROOT, "config")
CACHE = os.path.join(ROOT, "cache")
OUT = os.path.join(ROOT, "site", "data")
UA = "PuraApp/1.0 (personal non-commercial project)"

SOURCES = {
    "b": ("Open Beauty Facts", "https://static.openbeautyfacts.org/data/openbeautyfacts-products.jsonl.gz",
          "https://images.openbeautyfacts.org/images/products/"),
    "p": ("Open Products Facts", "https://static.openproductsfacts.org/data/openproductsfacts-products.jsonl.gz",
          "https://images.openproductsfacts.org/images/products/"),
}

# ---------------------------------------------------------------- porte e tipi
DOORS = [
    ("viso", "Viso", "Creme, detergenti, maschere, solari"),
    ("corpo", "Corpo", "Doccia, saponi, creme, deodoranti"),
    ("capelli", "Capelli", "Shampoo, balsami, tinte, styling"),
    ("trucco", "Trucco", "Viso, occhi, labbra, unghie"),
    ("orale", "Igiene orale", "Dentifrici e collutori"),
    ("casa", "Casa", "Bucato, piatti, superfici"),
]
# Categorie del database che indicano la porta (prima le più specifiche)
DOOR_CATS = [
    ("orale", ["en:toothpastes", "en:toothpaste", "en:mouthwash", "en:mouthwashes", "en:oral-care"]),
    ("trucco", ["en:makeup", "en:face-makeup", "en:eyes-makeup", "en:nail-makeup", "en:nail-polishes", "en:lip-makeup"]),
    ("capelli", ["en:hair", "en:shampoos", "en:hair-conditioners", "en:hair-dyes", "en:hair-care"]),
    ("casa", ["en:household-cleaning-products", "en:household-chemicals", "en:household-cleaning-supplies",
              "en:laundry-supplies", "en:detergents", "fr:lave-vaisselle", "fr:hard-surface-cleaning-products"]),
    ("corpo", ["en:body", "en:showers-and-baths", "en:shower-gels", "en:soaps", "en:deodorants", "en:body-creams",
               "en:hand-creams", "en:shaving"]),
    ("viso", ["en:face", "en:facial-creams", "en:cleansers", "en:face-masks", "en:sunscreen", "en:lip-balms"]),
]

# Tipi: (porta, nome, a cosa serve, categorie del database, parole nel nome in it/en/fr/de/es/nl)
# L'ordine conta: i più specifici prima.
TYPES = [
    ("orale", "Dentifricio", "Pulisce i denti e aiuta a proteggerli da carie e placca.",
     ["en:toothpastes", "en:toothpaste"], ["dentifricio", "toothpaste", "dentifrice", "zahnpasta", "zahncreme", "pasta dental", "pasta de dientes", "tandpasta"]),
    ("orale", "Collutorio", "Rinfresca l'alito e completa l'igiene della bocca dopo lo spazzolino.",
     ["en:mouthwashes", "en:mouthwash"], ["collutorio", "mouthwash", "mouth rinse", "mouth wash", "bain de bouche", "mundspulung", "mundwasser", "enjuague bucal", "colutorio", "mondwater", "mondspoeling"]),
    ("trucco", "Solvente per unghie", "Toglie lo smalto dalle unghie.",
     [], ["solvente unghie", "solvente per unghie", "nail polish remover", "dissolvant", "nagellackentferner", "quitaesmalte"]),
    ("trucco", "Smalto", "Colora e decora le unghie.",
     ["en:nail-polishes"], ["smalto", "nail polish", "nail lacquer", "vernis a ongles", "vernis", "nagellack", "esmalte", "nagellak"]),
    ("trucco", "Prodotto per unghie", "Decora e cura le unghie.", ["en:nail-makeup", "en:nail-products"], []),
    ("trucco", "Trucco labbra", "Colora e valorizza le labbra: rossetti, gloss e matite.",
     ["en:lip-makeup", "en:lipsticks"], ["rossetto", "lipstick", "lip gloss", "lipgloss", "lucidalabbra", "rouge a levres", "lippenstift", "pintalabios", "matita labbra", "lip liner", "lip tint"]),
    ("trucco", "Trucco occhi", "Valorizza lo sguardo: mascara, matite, ombretti ed eyeliner.",
     ["en:eyes-makeup", "en:mascaras"], ["mascara", "ombre a paupieres", "paupieres", "eyeliner", "eye liner", "ombretto", "eyeshadow", "eye shadow", "fard a paupieres", "lidschatten", "kajal", "khol", "kohl", "matita occhi", "sopracciglia", "eyebrow", "sourcils", "augenbrauen"]),
    ("trucco", "Trucco viso", "Uniforma il colorito e corregge le imperfezioni del viso.",
     ["en:face-makeup", "en:foundations"], ["fondotinta", "foundation", "fond de teint", "correttore", "concealer", "anticernes", "blush", "bronzer", "terra abbronzante", "cipria", "highlighter", "illuminante", "primer", "bb cream", "cc cream", "make up", "makeup", "maquillage"]),
    ("trucco", "Trucco", "Prodotto per il make-up.", ["en:makeup"], []),
    ("viso", "Balsamo labbra", "Protegge e idrata le labbra secche o screpolate.",
     ["en:lip-balms"], ["burrocacao", "burro cacao", "burro di cacao", "lip balm", "lipbalm", "balsamo labbra", "baume a levres", "baume levres", "stick labbra", "lippenpflege", "balsamo labial", "lippenbalsem"]),
    ("capelli", "Maschera capelli", "Trattamento intensivo che nutre e ripara i capelli.",
     [], ["maschera capelli", "maschera per capelli", "hair mask", "masque capillaire", "masque cheveux", "haarmaske", "mascarilla capilar", "haarmasker"]),
    ("capelli", "Balsamo", "Si usa dopo lo shampoo: districa, ammorbidisce e rende i capelli più lucidi.",
     ["en:hair-conditioners"], ["balsamo", "conditioner", "apres shampoing", "apres shampooing", "spulung", "acondicionador", "crema suavizante", "creme rinse"]),
    ("capelli", "Shampoo antiforfora", "Lava i capelli e combatte la forfora, calmando il cuoio capelluto.",
     ["en:anti-dandruff-shampoos"], ["antiforfora", "anti forfora", "anti dandruff", "antipelliculaire", "anti pelliculaire", "anti schuppen", "anticaspa"]),
    ("capelli", "Shampoo", "Lava capelli e cuoio capelluto, eliminando sebo, sudore e impurità.",
     ["en:shampoos", "en:2-in-1-shampoos"], ["shampoo", "shampooing", "shampoing", "champu", "champo", "haarwaschmittel"]),
    ("capelli", "Tinta per capelli", "Colora i capelli o copre i capelli bianchi.",
     ["en:hair-dyes"], ["tinta capelli", "tinta per capelli", "colorazione", "coloration", "hair color", "hair colour", "hair dye", "haarfarbe", "coloracion", "haarverf"]),
    ("capelli", "Styling capelli", "Fissa e modella l'acconciatura: gel, lacca, spuma e cere.",
     ["fr:coiffants", "en:hair-styling-products"], ["lacca", "hairspray", "hair spray", "laque", "haarspray", "gel capelli", "hair gel", "cera capelli", "hair wax", "spuma capelli", "mousse coiffante", "styling", "coiffant", "haargel", "fijador"]),
    ("corpo", "Antitraspirante", "Riduce la sudorazione e gli odori.",
     ["en:anti-perspirants"], ["antitraspirante", "antiperspirant", "anti perspirant", "anti transpirant", "antitranspirant", "antitranspirante"]),
    ("corpo", "Deodorante", "Neutralizza gli odori del sudore.",
     ["en:deodorants", "en:roll-on-deodorants"], ["deodorante", "deodorant", "deodorants", "deo", "desodorante"]),
    ("corpo", "Bagnoschiuma", "Lava il corpo sotto la doccia o nel bagno.",
     ["en:shower-gels", "en:shampoos-shower-gels"], ["bagnoschiuma", "bagno schiuma", "doccia schiuma", "docciaschiuma", "gel doccia", "shower gel", "body wash", "bodywash", "gel douche", "douchegel", "duschgel", "gel de ducha", "bath foam", "bain moussant", "huile de douche", "shower oil", "shower cream", "creme douche", "olio doccia", "crema doccia", "dusche"]),
    ("corpo", "Sapone", "Lava mani e corpo.",
     ["en:soaps", "en:liquid-soaps"], ["sapone", "hand soap", "handsoap", "body soap", "soap bar", "sapone mani", "savon", "seife", "jabon", "zeep", "soap"]),
    ("corpo", "Crema mani", "Idrata e protegge la pelle delle mani.",
     ["en:hand-creams"], ["crema mani", "crema per le mani", "hand cream", "creme mains", "creme pour les mains", "handcreme", "crema de manos", "handcreme"]),
    ("corpo", "Crema corpo", "Idrata e nutre la pelle del corpo.",
     ["en:body-creams", "en:body-milks"], ["crema corpo", "body lotion", "body cream", "body milk", "body butter", "latte corpo", "lait corps", "lait corporel", "creme corps", "bodylotion", "korperlotion", "korpermilch", "locion corporal", "olio corpo", "body oil", "huile corps"]),
    ("corpo", "Rasatura", "Prepara e protegge la pelle durante e dopo la rasatura.",
     ["en:shaving"], ["rasatura", "shaving", "rasage", "rasierschaum", "rasiergel", "afeitar", "after shave", "aftershave", "dopobarba", "schiuma da barba", "barba", "beard"]),
    ("corpo", "Depilazione", "Elimina i peli superflui.",
     [], ["crema depilatoria", "hair removal", "depilatory", "depilatoire", "enthaarung", "depilatoria", "ceretta", "wax strips"]),
    ("capelli", "Prodotto per capelli", "Cura, protegge o modella i capelli.",
     ["en:hair", "en:hair-care"], ["capelli", "hair", "cheveux", "haar", "cabello"]),
    ("viso", "Protezione solare", "Protegge la pelle dai raggi UV del sole e dalle scottature.",
     ["en:sunscreen", "en:in-sun-protections", "en:suncare"], ["solare", "sunscreen", "sun cream", "sun lotion", "suncream", "protezione solare", "creme solaire", "protection solaire", "sonnenschutz", "sonnencreme", "protector solar", "zonnebrand", "spf"]),
    ("viso", "Maschera viso", "Trattamento intensivo per la pelle del viso, da usare una o due volte a settimana.",
     ["en:face-masks"], ["maschera viso", "face mask", "facial mask", "sheet mask", "masque visage", "masque tissu", "gesichtsmaske", "mascarilla facial", "gezichtsmasker"]),
    ("viso", "Detergente e struccante", "Pulisce il viso da trucco, sebo e impurità.",
     ["en:cleansers", "en:make-up-removers"], ["detergente viso", "struccante", "acqua micellare", "micellar", "micellaire", "mizellen", "demaquillant", "makeup remover", "make up remover", "face wash", "facial cleanser", "cleanser", "nettoyant", "gel nettoyant", "reinigungsgel", "tonico", "toner", "lotion tonique", "desmaquillante"]),
    ("viso", "Crema viso", "Idrata e tratta la pelle del viso.",
     ["en:facial-creams"], ["crema viso", "face cream", "day cream", "night cream", "crema giorno", "crema notte", "creme visage", "creme de jour", "creme de nuit", "soin visage", "gesichtscreme", "tagescreme", "nachtcreme", "crema facial", "moisturizer", "moisturiser", "siero", "serum", "contorno occhi", "eye cream", "antirughe", "anti rughe", "anti rides", "anti age", "anti aging", "dagcreme", "nachtcreme"]),
    ("viso", "Cura del viso", "Cura e protegge la pelle del viso.", ["en:face"], []),
    ("corpo", "Cura del corpo", "Cura e protegge la pelle del corpo.", ["en:body", "en:showers-and-baths"], []),
    # Casa (solo dal database "prodotti")
    ("casa", "Detersivo piatti", "Lava piatti e stoviglie, a mano o in lavastoviglie.",
     ["fr:lave-vaisselle", "en:dishwashing-products"], ["piatti", "lavastoviglie", "stoviglie", "dishwasher", "dish soap", "dishwashing", "washing up", "vaisselle", "geschirr", "spulmittel", "lavavajillas", "afwasmiddel", "vaatwas"]),
    ("casa", "Detersivo bucato", "Lava e profuma i vestiti in lavatrice o a mano.",
     ["en:laundry-supplies", "en:laundry-detergents"], ["lavatrice", "bucato", "laundry", "lessive", "waschmittel", "detergente ropa", "wasmiddel", "ammorbidente", "softener", "adoucissant", "weichspuler", "smacchiatore", "stain remover", "detachant", "candeggina", "bleach", "javel"]),
    ("casa", "Detergente superfici", "Pulisce pavimenti, bagno, cucina e superfici di casa.",
     ["fr:hard-surface-cleaning-products"], ["sgrassatore", "anticalcare", "multiuso", "pavimenti", "vetri", "detergente superfici", "all purpose", "multi surface", "degreaser", "glass cleaner", "floor cleaner", "nettoyant multi", "degraissant", "anticalcaire", "allzweckreiniger", "glasreiniger", "limpiador", "toilet cleaner", "wc"]),
    ("casa", "Pulizia casa", "Pulisce e igienizza la casa.",
     ["en:household-cleaning-products", "en:household-chemicals", "en:household-cleaning-supplies", "en:detergents"], []),
]
TYPE_INDEX = {i: t for i, t in enumerate(TYPES)}

COUNTRIES_IT = {
    "italy": "Italia", "france": "Francia", "germany": "Germania", "spain": "Spagna", "united-kingdom": "Regno Unito",
    "united-states": "Stati Uniti", "belgium": "Belgio", "netherlands": "Paesi Bassi", "switzerland": "Svizzera",
    "austria": "Austria", "portugal": "Portogallo", "canada": "Canada", "australia": "Australia", "ireland": "Irlanda",
    "poland": "Polonia", "sweden": "Svezia", "denmark": "Danimarca", "norway": "Norvegia", "finland": "Finlandia",
    "greece": "Grecia", "luxembourg": "Lussemburgo", "czech-republic": "Repubblica Ceca", "romania": "Romania",
    "hungary": "Ungheria", "croatia": "Croazia", "slovenia": "Slovenia", "mexico": "Messico", "brazil": "Brasile",
    "india": "India", "japan": "Giappone", "china": "Cina", "russia": "Russia", "world": "Tutto il mondo",
}

# ---------------------------------------------------------------- utilità
def norm(s):
    s = unicodedata.normalize("NFD", str(s or "").lower())
    s = "".join(c for c in s if not unicodedata.combining(c))
    return re.sub(r"[^a-z0-9]+", " ", s).strip()


def tag_of(s):
    return norm(s).replace(" ", "-")


def has(hay, needle):
    return (" " + needle + " ") in (" " + hay + " ")


def strip_prefix(t):
    return re.sub(r"^[a-z]{2}:", "", t or "")


def load(name):
    with open(os.path.join(CONFIG, name), encoding="utf-8") as f:
        return json.load(f)


def log(*a):
    print(*a, flush=True)


# ---------------------------------------------------------------- download
def download(key):
    name, url, _ = SOURCES[key]
    path = os.path.join(CACHE, key + ".jsonl.gz")
    fresh = os.path.exists(path) and time.time() - os.path.getmtime(path) < 20 * 3600
    if os.environ.get("PURA_OFFLINE") or fresh:
        log(f"· {name}: uso il file già scaricato")
        return path
    for attempt in range(3):
        try:
            log(f"· scarico {name}…")
            req = urllib.request.Request(url, headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=300) as r, open(path + ".tmp", "wb") as f:
                shutil.copyfileobj(r, f, 1 << 20)
            os.replace(path + ".tmp", path)
            return path
        except Exception as e:  # rete instabile: riprovo
            log(f"  errore ({e}), riprovo tra 30 s")
            time.sleep(30)
    if os.path.exists(path):
        log("  uso la copia vecchia")
        return path
    raise SystemExit(f"Impossibile scaricare {name}")


# ---------------------------------------------------------------- regole segnalibri
RULES = load("rules.json")
BRANDS = load("brands.json")
GROUPS = load("groups.json")
TESTERS = load("testers.json")
TEST = {t: b for b in TESTERS["list"] for t in b["tags"]}
# Marche di aziende presenti nella lista PETA (es. Mr Muscle -> S.C. Johnson): contano come "fa test"
PARENTS = load("parents.json")
for _co in PARENTS["list"]:
    for _name, _tags in _co["brands"].items():
        for _t in _tags:
            TEST.setdefault(_t, {"name": _name, "tags": _tags, "source": "PETA (azienda " + _co["company"] + ")",
                                 "url": _co["peta"], "owner": _co["company"], "owner_url": _co["owner_url"]})
ZONES = load("zones.json")
# Tipi di prodotto che restano sulla pelle (niente risciacquo): servono per i divieti "solo leave-on"
LEAVE_ON = {"Crema viso", "Crema corpo", "Crema mani", "Deodorante", "Antitraspirante", "Protezione solare",
            "Balsamo labbra", "Trucco labbra", "Trucco occhi", "Trucco viso", "Trucco", "Styling capelli",
            "Cura del viso", "Cura del corpo"}
STORES = load("stores.json")
CF = {t: b for b in BRANDS["list"] for t in b["tags"]}
GROUP_OF = {t: g for g in GROUPS["list"] for t in g["brands"]}


def best_rule(ing, rules):
    best, ln = None, 0
    for i, r in enumerate(rules):
        if any(x in ing for x in r.get("exclude", [])):
            continue
        for m in r["match"]:
            if len(m) > ln and has(ing, m):
                best, ln = i, len(m)
    return best


def split_ingredients(text):
    out, cur, depth = [], "", 0
    for ch in text:
        if ch in "([{":
            depth += 1
        if ch in ")]}":
            depth = max(0, depth - 1)
        if ch in ",;•" and depth == 0:
            out.append(cur)
            cur = ""
        else:
            cur += ch
    out.append(cur)
    res = []
    for s in out:
        s = re.sub(r"^[\s*\-–.:_]+|[\s*._]+$", "", s).strip()
        if s and len(s) < 120:
            res.append(s)
    return res


def pretty_tag(t):
    return strip_prefix(t).replace("-", " ").capitalize()


def classify(ing_text, ing_tags, leave_on):
    """Restituisce: ingredienti noti?, vietati[], discussi[], allergeni[], lista INCI con colori."""
    display = split_ingredients(ing_text) if ing_text else [pretty_tag(t) for t in ing_tags]
    pool = set()
    for s in display:
        pool.add(norm(s))
        for inner in re.findall(r"\(([^)]*)\)", s):
            pool.add(norm(inner))
    for t in ing_tags:
        pool.add(norm(strip_prefix(t)))
    pool.discard("")
    banned_rules = [r for r in RULES["banned"] if leave_on or not r.get("leave_on_only")]
    idx_banned = [RULES["banned"].index(r) for r in banned_rules]

    def hit(ing):
        b = best_rule(ing, banned_rules)
        return (idx_banned[b] if b is not None else None,
                best_rule(ing, RULES["discussed"]), best_rule(ing, RULES["allergens"]))

    banned, discussed, allerg = set(), set(), set()
    for ing in pool:
        b, d, a = hit(ing)
        if b is not None:
            banned.add(b)
        elif d is not None:
            discussed.add(d)
        if a is not None:
            allerg.add(a)
    inci = []
    for s in display:
        b, d, a = hit(norm(s))
        cls = "r" if b is not None else "y" if d is not None else "b" if a is not None else ""
        inci.append([s, cls] if cls else [s])
    return bool(pool), sorted(banned), sorted(discussed), sorted(allerg), inci


# ---------------------------------------------------------------- lettura prodotti
def first_text(p, base, lang):
    for k in (base + "_it", base, base + "_" + (lang or "en"), base + "_en"):
        v = p.get(k)
        if isinstance(v, str) and v.strip():
            return v.strip()
    for k, v in p.items():
        if k.startswith(base + "_") and len(k) == len(base) + 3 and isinstance(v, str) and v.strip():
            return v.strip()
    return ""


def image_path(p):
    imgs = p.get("images") or {}
    lang = p.get("lang") or p.get("lc") or "en"
    # formato nuovo: images.selected.front.<lingua>.rev
    sel = ((imgs.get("selected") or {}).get("front") or {}) if isinstance(imgs.get("selected"), dict) else {}
    flat = {"front_" + l: v for l, v in sel.items() if isinstance(v, dict)}
    flat.update({k: v for k, v in imgs.items() if k.startswith("front_") and isinstance(v, dict)})
    for k in ("front_it", "front_" + lang, "front_en", "front_fr"):
        if k in flat:
            break
    else:
        k = next(iter(flat), None)
        if not k:
            return ""
    rev = (flat.get(k) or {}).get("rev")
    if not rev:
        return ""
    code = p.get("code", "")
    if code.isdigit() and len(code) < 13:
        code = code.zfill(13)
    folder = re.sub(r"^(...)(...)(...)(.*)$", r"\1/\2/\3/\4", code) if len(code) > 8 else code
    return f"{folder}/{k}.{rev}"


KW_RE = [re.compile(r"(?<![a-z0-9])(?:" + "|".join(re.escape(k) for k in t[4]) + ")") if t[4] else None for t in TYPES]
GENERIC = {"Cura del viso", "Cura del corpo", "Prodotto per capelli", "Trucco", "Prodotto per unghie", "Pulizia casa"}


def keyword_type(text, allowed_doors):
    for i, t in enumerate(TYPES):
        if t[0] in allowed_doors and KW_RE[i] is not None and KW_RE[i].search(text):
            return i
    return None


def door_and_type(p, src):
    cats = p.get("categories_tags") or []
    allowed = {"casa", "orale"} if src == "p" else {"viso", "corpo", "capelli", "trucco", "orale"}
    door = next((d for d, cs in DOOR_CATS if d in allowed and any(c in cats for c in cs)), None)
    ttype = next((i for i, t in enumerate(TYPES) if t[0] in allowed and any(c in cats for c in t[3])), None)
    inferred = False
    if ttype is None or TYPES[ttype][1] in GENERIC:
        name = " ".join([first_text(p, "product_name", p.get("lang")), first_text(p, "generic_name", p.get("lang"))])
        text = norm(name + " " + " ".join(strip_prefix(c).replace("-", " ") for c in cats))
        kt = keyword_type(text, {door} if door else allowed)
        if kt is not None:
            ttype = kt
            inferred = door is None
    if door is None and ttype is not None:
        door = TYPES[ttype][0]
    if ttype is not None and TYPES[ttype][0] != door:
        ttype = None
    return door, ttype, inferred


def read_products(key):
    path = download(key)
    n = 0
    with gzip.open(path, "rt", encoding="utf-8") as f:
        for line in f:
            n += 1
            try:
                p = json.loads(line)
            except ValueError:
                continue
            door, ttype, inferred = door_and_type(p, key)
            if not door:
                continue
            lang = p.get("lang") or p.get("lc") or "en"
            name = first_text(p, "product_name", lang)
            if not name:
                continue
            ing_text = first_text(p, "ingredients_text", lang)
            ing_tags = [t for t in (p.get("ingredients_tags") or []) if isinstance(t, str)]
            img = image_path(p)
            if not img and not ing_text and not ing_tags:
                continue
            btags = [t for t in (tag_of(strip_prefix(x)) for x in (p.get("brands_tags") or []) if isinstance(x, str)) if t]
            brands = ", ".join([b.strip() for b in (p.get("brands") or "").split(",") if b.strip()][:2])
            if not btags and brands:
                btags = [tag_of(brands.split(",")[0])]
            yield {
                "code": str(p.get("code", "")), "src": key, "door": door, "type": ttype, "inferred": inferred,
                "name": name, "generic": first_text(p, "generic_name", lang), "brands": brands, "btags": btags,
                "qty": (p.get("quantity") or "").strip() if isinstance(p.get("quantity"), str) else "",
                "img": img, "ing_text": ing_text, "ing_tags": ing_tags,
                "stores": (p.get("stores") or "").strip() if isinstance(p.get("stores"), str) else "",
                "countries": [strip_prefix(c) for c in (p.get("countries_tags") or []) if isinstance(c, str)],
                "pop": p.get("popularity_key") or 0, "scans": p.get("unique_scans_n") or 0,
                "lm": p.get("last_modified_t") or 0,
            }
    log(f"  letti {n} prodotti")


# ---------------------------------------------------------------- porta Casa: marche per zona
def brand_display(pr, tag):
    if tag in CF:
        return CF[tag]["name"]
    if tag in TEST:
        return TEST[tag]["name"]
    for b in [x.strip() for x in (pr["brands"] or "").split(",")]:
        if tag_of(b) == tag:
            return b
    return (pr["brands"] or tag).split(",")[0].strip()


def brand_verdict(tag, banned_labels):
    """Restituisce (stato, motivo, url) per una marca in una zona."""
    if tag in CF:
        b = CF[tag]
        if banned_labels:
            r = RULES["banned"][banned_labels[0]]
            return "worst", "Certificata " + b["cert"] + ", ma un suo prodotto contiene " + r["label"], r["url"]
        return "best", "Certificata " + b["cert"], b["url"]
    if tag in TEST:
        t = TEST[tag]
        why = ("Appartiene a " + t["owner"] + ", nella lista PETA di chi fa test") if t.get("owner") else ("Nella lista " + t["source"] + " di chi fa test")
        return "worst", why, t["url"]
    if banned_labels:
        r = RULES["banned"][banned_labels[0]]
        return "worst", "Un suo prodotto contiene " + r["label"], r["url"]
    return "unknown", "", ""


def build_zones(products):
    casa = [pr for pr in products.values() if pr["door"] == "casa"]
    out = []
    for z in ZONES["zones"]:
        kws = [norm(k) for k in z.get("keywords", [])]
        exc = [norm(k) for k in z.get("exclude", [])]
        brands = {}  # tag -> {name, n, banned}
        for pr in casa:
            t = TYPES[pr["type"]][1] if pr["type"] is not None else ""
            text = " " + norm(" ".join([pr["name"], pr["generic"], t])) + " "
            if not any(has(text, k) or (" " + k) in text for k in kws):
                continue
            if any(has(text, k) for k in exc):
                continue
            if not pr["btags"]:
                continue
            tag = pr["btags"][0]
            e = brands.setdefault(tag, {"name": brand_display(pr, tag), "n": 0, "banned": set()})
            e["n"] += 1
            e["banned"].update(pr["banned"])
        for name in z.get("curated", []):
            tag = tag_of(name)
            if tag not in brands:
                brands[tag] = {"name": CF[tag]["name"] if tag in CF else name, "n": 0, "banned": set()}
        best, worst, unknown = [], [], []
        for tag, e in brands.items():
            st, why, url = brand_verdict(tag, sorted(e["banned"]))
            item = {"name": e["name"], "why": why, "url": url, "n": e["n"]}
            g = GROUP_OF.get(tag) if st == "best" else None
            if g:
                item["group"] = g["group"]
                item["group_url"] = g["url"]
            if st == "best":
                best.append(item)
            elif st == "worst":
                worst.append(item)
            else:
                unknown.append(e)
        def dedupe(items, key=lambda x: x["name"]):
            seen, res = {}, []
            for it in items:
                k = norm(key(it))
                if k in seen:
                    seen[k]["n"] += it["n"]
                else:
                    seen[k] = it
                    res.append(it)
            return res
        best, worst, unknown = dedupe(best), dedupe(worst), dedupe(unknown)
        best.sort(key=lambda x: (bool(x.get("group")), -x["n"], x["name"].lower()))
        worst.sort(key=lambda x: (-x["n"], x["name"].lower()))
        unknown.sort(key=lambda x: (-x["n"], x["name"].lower()))
        zz = {k: z[k] for k in ("id", "room", "title", "gesto") if k in z}
        if z.get("law"):
            zz["law"] = z["law"]
        zz.update(best=best, worst=worst, unknown=[u["name"] for u in unknown[:40]], unknown_count=len(unknown),
                  products=sum(e["n"] for e in brands.values()))
        out.append(zz)
    data = {"updated": dt.datetime.now(dt.timezone.utc).isoformat(timespec="minutes"),
            "checked": {"brands": BRANDS["checked"], "testers": TESTERS["checked"], "zones": ZONES["checked"]},
            "rooms": ZONES["rooms"], "zones": out}
    with open(os.path.join(OUT, "casa.json"), "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
    log("· porta Casa: " + ", ".join(f"{z['id']} {len(z['best'])}/{len(z['worst'])}/{z['unknown_count']}" for z in out))


# ---------------------------------------------------------------- costruzione
def main():
    os.makedirs(CACHE, exist_ok=True)
    os.makedirs(os.path.join(OUT, "p"), exist_ok=True)
    t0 = time.time()

    products = {}
    for key in ("b", "p"):
        for pr in read_products(key):
            if pr["code"] and pr["code"] not in products:
                products[pr["code"]] = pr
    log(f"· prodotti nelle 6 porte: {len(products)}")

    # Ingredienti da un prodotto identico (stessa marca e stesso nome) se mancano
    donors = {}
    for pr in products.values():
        if pr["ing_text"] or pr["ing_tags"]:
            k = (pr["btags"][0] if pr["btags"] else "", norm(pr["name"]))
            if k[0] and k[1] and k not in donors:
                donors[k] = pr
    borrowed = 0
    for pr in products.values():
        pr["borrowed"] = ""
        if not pr["ing_text"] and not pr["ing_tags"] and pr["btags"]:
            d = donors.get((pr["btags"][0], norm(pr["name"])))
            if d:
                pr["ing_text"], pr["ing_tags"], pr["borrowed"] = d["ing_text"], d["ing_tags"], d["code"]
                borrowed += 1
    log(f"· ingredienti recuperati da prodotti identici: {borrowed}")

    # Segnalibri (la marca principale è quella certificata, se c'è: es. "Unilever, Dove" -> dove)
    for pr in products.values():
        # Marca principale: prima quella certificata, poi quella che testa, poi la prima indicata
        main_tag = next((t for t in pr["btags"] if t in CF), None) or next((t for t in pr["btags"] if t in TEST), None)
        if main_tag:
            pr["btags"] = [main_tag] + [t for t in pr["btags"] if t != main_tag]
        leave_on = pr["type"] is not None and TYPES[pr["type"]][1] in LEAVE_ON
        known, banned, discussed, allerg, inci = classify(pr["ing_text"], pr["ing_tags"], leave_on)
        if pr["door"] == "casa":
            # I divieti in config/rules.json sono del Regolamento Cosmetici: non valgono per i detersivi.
            # Per la casa quegli ingredienti restano solo "discussi" (giallo), non "vietati" (rosso).
            for i in banned:
                inci = [[x[0], "y"] if len(x) > 1 and x[1] == "r" else x for x in inci]
            banned = []
        brand = next((CF[t] for t in pr["btags"] if t in CF), None)
        tester = None if brand else next((TEST[t] for t in pr["btags"] if t in TEST), None)
        group = next((GROUP_OF[t] for t in pr["btags"] if t in GROUP_OF), None) if brand else None
        bstate = "c" if brand else "t" if tester else "u" if pr["brands"] else "n"
        # ROSSO solo se provato: marca nelle liste di chi testa, oppure ingrediente vietato nell'UE
        red = bool(tester) or bool(banned)
        green = bool(brand) and known and not banned and not discussed
        blue = known and not allerg
        # GIALLO: tutto ciò che non si può verificare (se non è già rosso)
        yellow = not red and (bstate in ("u", "n") or bool(group) or bool(discussed) or not known)
        pr.update(known=known, banned=banned, discussed=discussed, allerg=allerg, inci=inci, cf=brand, group=group,
                  bstate=bstate,
                  flags=(1 if red else 0) | (2 if green else 0) | (4 if blue else 0) | (8 if yellow else 0)
                  | (16 if known else 0) | (32 if pr["inferred"] else 0) | (64 if pr["borrowed"] else 0))

    build_zones(products)

    # Ordine: prima i più completi e più cercati
    order = sorted(products.values(), key=lambda x: (bool(x["img"]) and x["known"], x["pop"], x["scans"], x["lm"]), reverse=True)

    # index.json: lista leggera per porte, ricerca e alternative
    index = []
    for pr in order:
        index.append([pr["code"], pr["name"], pr["brands"], pr["btags"][0] if pr["btags"] else "",
                      pr["door"], -1 if pr["type"] is None else pr["type"], pr["flags"],
                      (pr["src"] + ":" + pr["img"]) if pr["img"] else "", pr["banned"], pr["discussed"], pr["allerg"],
                      pr["generic"][:90] if len(pr["generic"]) <= 90 else "", 1 if pr["stores"] else 0, pr["bstate"]])

    # Schede complete divise in 100 file (per codice)
    shards = collections.defaultdict(dict)
    for pr in order:
        countries = [COUNTRIES_IT.get(c, c.replace("-", " ").title()) for c in pr["countries"]][:12]
        shards[pr["code"][-2:].zfill(2)][pr["code"]] = {
            "s": pr["src"], "q": pr["qty"], "g": pr["generic"], "i": pr["inci"], "bw": pr["borrowed"],
            "st": pr["stores"], "co": countries,
        }
    for f in os.listdir(os.path.join(OUT, "p")):
        os.remove(os.path.join(OUT, "p", f))
    for k, v in shards.items():
        with open(os.path.join(OUT, "p", k + ".json"), "w", encoding="utf-8") as f:
            json.dump(v, f, ensure_ascii=False, separators=(",", ":"))

    now = dt.datetime.now(dt.timezone.utc)
    meta = {
        "updated": now.isoformat(timespec="minutes"),
        "count": len(index),
        "doors": [{"id": d, "name": n, "sub": s} for d, n, s in DOORS],
        "types": [[t[0], t[1], t[2]] for t in TYPES],
        "rules": {"banned": [[r["label"], r["url"]] for r in RULES["banned"]],
                  "discussed": [r["label"] for r in RULES["discussed"]],
                  "allergens": [r["label"] for r in RULES["allergens"]], "checked": RULES.get("checked", "")},
        "testers": {t: [b["name"], b["source"], b["url"]] for b in TESTERS["list"] for t in b["tags"]},
        "testers_checked": TESTERS["checked"],
        "brands": BRANDS, "groups": GROUPS, "stores": STORES["list"],
        "images": {k: v[2] for k, v in SOURCES.items()},
        "product_url": {"b": "https://world.openbeautyfacts.org/product/", "p": "https://world.openproductsfacts.org/product/"},
    }
    with open(os.path.join(OUT, "index.json"), "w", encoding="utf-8") as f:
        json.dump({"meta": meta, "p": index}, f, ensure_ascii=False, separators=(",", ":"))

    # Rapporto: confronto con il giro precedente + marche da verificare
    prev_path = os.path.join(CACHE, "previous.json")
    prev = {}
    if os.path.exists(prev_path):
        with open(prev_path, encoding="utf-8") as f:
            prev = json.load(f)
    cur = {pr["code"]: pr["door"] for pr in order}
    new = [c for c in cur if c not in prev] if prev else []
    removed = [c for c in prev if c not in cur]
    moved = [c for c in cur if c in prev and prev[c] != cur[c]]
    bcount = collections.Counter()
    bname = {}
    for pr in order:
        if pr["bstate"] == "u":
            bcount[pr["btags"][0]] += 1
            bname.setdefault(pr["btags"][0], pr["brands"].split(",")[0])
    per_door = collections.Counter(pr["door"] for pr in order)
    flags = collections.Counter()
    for pr in order:
        for bit, name in ((1, "rossi"), (2, "verdi"), (4, "blu"), (8, "gialli")):
            if pr["flags"] & bit:
                flags[name] += 1
    report = {
        "updated": meta["updated"], "total": len(order), "per_door": per_door, "segnalibri": flags,
        "new": len(new), "removed": len(removed), "moved": len(moved), "first_run": not prev,
        "new_sample": [[c, products[c]["name"], products[c]["brands"]] for c in new[:30]],
        "borrowed_ingredients": borrowed,
        "brands_to_verify": [[bname[t], t, n] for t, n in bcount.most_common(40)],
    }
    with open(os.path.join(OUT, "report.json"), "w", encoding="utf-8") as f:
        json.dump(report, f, ensure_ascii=False, indent=1)
    with open(prev_path, "w", encoding="utf-8") as f:
        json.dump(cur, f, separators=(",", ":"))

    size = os.path.getsize(os.path.join(OUT, "index.json")) / 1e6
    log(f"· fatto in {time.time() - t0:.0f} s: {len(order)} prodotti, index.json {size:.1f} MB")
    log(f"  porte: {dict(per_door)}  segnalibri: {dict(flags)}")
    log(f"  nuovi: {len(new)}  tolti: {len(removed)}  cambiati di porta: {len(moved)}")


if __name__ == "__main__":
    sys.exit(main())
