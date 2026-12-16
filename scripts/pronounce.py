#!/usr/bin/env python3
"""Pronunciation rules for the Kokoro narrator (docs/TTS.md, "Pronunciation").

Turns the narration into the text sent to Kokoro. The script text itself never changes, so captions and on-screen text
keep the written form. One script word (split on spaces) can become several spoken words; the returned "origin" list
says which script word each spoken word came from, so the alignment merges them back into one caption timing.

Order per script word:
  1. the per-script "pronounce" map (script.json) always wins
  2. otherwise the general rules below
Usage: pronounce.py "<text>" [--pronounce '{"O.K.": "okay"}']   prints the spoken text
       pronounce.py --script <slug>                             prints every scene's narration and spoken text
       pronounce.py --self-test                                 runs the examples listed in docs/TTS.md
"""
import re, sys, json, os

VERSION = "2"  # bump when a rule changes the spoken text; tts.mjs puts it in the scene cache hash

# ---------------------------------------------------------------- numbers
ONES = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split()
TENS = "_ _ twenty thirty forty fifty sixty seventy eighty ninety".split()
ORD_IRR = {"one": "first", "two": "second", "three": "third", "five": "fifth", "eight": "eighth", "nine": "ninth", "twelve": "twelfth"}

def cardinal(n):
    n = int(n)
    if n < 0: return "minus " + cardinal(-n)
    if n < 20: return ONES[n]
    if n < 100: return TENS[n // 10] + ("" if n % 10 == 0 else " " + ONES[n % 10])
    if n < 1000: return ONES[n // 100] + " hundred" + ("" if n % 100 == 0 else " " + cardinal(n % 100))
    for div, name in ((10**12, "trillion"), (10**9, "billion"), (10**6, "million"), (1000, "thousand")):
        if n >= div:
            return cardinal(n // div) + " " + name + ("" if n % div == 0 else " " + cardinal(n % div))
    return str(n)

def ordinal(n):
    head, _, last = cardinal(n).rpartition(" ")
    if last in ORD_IRR: o = ORD_IRR[last]
    elif last.endswith("y"): o = last[:-1] + "ieth"
    else: o = last + "th"
    return (head + " " + o) if head else o

def digits(s):
    return " ".join(ONES[int(c)] for c in s)

def decimal(s):
    """'3.5' -> 'three point five'"""
    s = s.replace(",", "")
    if "." not in s: return cardinal(int(s))
    a, b = s.split(".", 1)
    return (cardinal(int(a)) if a else "zero") + " point " + digits(b)

def year(y):
    y = int(y)
    if 2000 <= y <= 2009 or y % 1000 == 0: return cardinal(y)
    if 1000 <= y <= 1099: return "ten " + ("oh " + ONES[y % 100] if y % 100 < 10 else cardinal(y % 100))
    hi, lo = divmod(y, 100)
    if lo == 0: return cardinal(hi) + " hundred"
    if lo < 10: return cardinal(hi) + " oh " + ONES[lo]
    return cardinal(hi) + " " + cardinal(lo)

def decade_word(d):
    return TENS[d].replace("y", "ie") + "s"

# ---------------------------------------------------------------- letters
LETTER = dict(zip("ABCDEFGHIJKLMNOPQRSTUVWXYZ",
    "ay bee see dee ee ef gee aitch eye jay kay el em en oh pee cue ar ess tee you vee double-you ex why zee".split()))

def spell(s):
    return " ".join(LETTER[c] for c in s.upper() if c in LETTER)

# Abbreviations read letter by letter. Acronyms read as words (NASA, NATO, laser, OK...) are not listed and stay as written.
SPELL_CAPS = set("""FBI CIA KGB USA UK US EU UN UCLA MIT NYC BBC CNN NBC ABC CBS HBO ESPN IBM ATM USB DNA RNA GPS HTML PDF
URL CEO CFO TV PC DJ IQ VIP FAQ PIN CPU HD LED LCD IRS EPA DEA TSA UPS NFL NBA NHL MLB UFC DIY HR PR CV ETA SOS SWAT PTA
DMV AI VR AR UV QR DVD CD VHS ESG NGO IMF UAE USSR""".split())
SPELL_DOTTED = set("US UK UN EU DC NY LA AI TV PC DJ HR PR ID IQ CV AD BC AM PM".split())
FIXED_DOTTED = {"OK": "okay", "EG": "for example", "IE": "that is"}
KEEP_DOTTED = {"ETC", "PHD"}  # Kokoro already reads these correctly
ROMAN = {"I": 1, "II": 2, "III": 3, "IV": 4, "V": 5, "VI": 6, "VII": 7, "VIII": 8, "IX": 9, "X": 10,
         "XI": 11, "XII": 12, "XIII": 13, "XIV": 14, "XV": 15, "XVI": 16, "XX": 20}
WAR_BEFORE = {"war"}
REGNAL_TITLES = {"king", "queen", "pope", "emperor", "empress", "tsar", "czar", "kaiser", "prince", "louis", "henry", "edward",
                 "george", "charles", "james", "william", "elizabeth", "richard", "philip", "leo", "pius", "john", "peter"}
MONTHS = set("january february march april may june july august september october november december jan feb mar apr jun jul aug sep sept oct nov dec".split())
YEAR_BEFORE = MONTHS | set("in since by until till from around circa during before after of year years early late mid came".split())
NOT_YEAR_BEFORE = set("than over about nearly almost only some approximately roughly under below above plus minus times".split())
NOT_YEAR_AFTER = set("""people persons men women soldiers troops dollars km kilometers kilometres miles tons tonnes years
copies views users subscribers followers votes units cars homes houses jobs cases deaths species items books times
pounds kg tons acres feet meters metres""".split())

UNITS = {  # expanded only when the token right before is a number
    "km": "kilometers", "kg": "kilograms", "cm": "centimeters", "mm": "millimeters", "ml": "milliliters",
    "km/h": "kilometers per hour", "kph": "kilometers per hour", "mph": "miles per hour", "ft": "feet",
    "lb": "pounds", "lbs": "pounds", "gb": "gigabytes", "mb": "megabytes", "kb": "kilobytes", "tb": "terabytes",
}
UNIT_ONE = {"kilometers": "kilometer", "kilograms": "kilogram", "centimeters": "centimeter", "millimeters": "millimeter",
    "milliliters": "milliliter", "feet": "foot", "pounds": "pound", "gigabytes": "gigabyte", "megabytes": "megabyte",
    "kilobytes": "kilobyte", "terabytes": "terabyte"}
TITLES = {"mr": "mister", "mrs": "missus", "ms": "miss", "dr": "doctor", "prof": "professor", "jr": "junior", "sr": "senior"}
CUR = {"$": ("dollar", "dollars", "cent", "cents"), "£": ("pound", "pounds", "penny", "pence"), "€": ("euro", "euros", "cent", "cents")}
CUR_ADJ = {"$": "dollar", "£": "pound", "€": "euro"}  # "$2 billion" -> "two billion dollars"
SCALE = {"thousand", "million", "billion", "trillion"}
FRACTIONS = {(1, 2): "a half", (1, 3): "a third", (2, 3): "two thirds", (1, 4): "a quarter", (3, 4): "three quarters",
             (1, 8): "an eighth", (3, 8): "three eighths", (5, 8): "five eighths", (7, 8): "seven eighths"}

OPEN = "\"'“‘([{"
CLOSE = "\"'”’)]}"
NUM = r"(?:\d{1,3}(?:,\d{3})+|\d+)"

def split_affix(tok):
    """leading quotes/brackets, the core, trailing quotes/brackets/punctuation.
    A period that belongs to an abbreviation ("O.K.", "Mr.") stays in the core."""
    i = 0
    while i < len(tok) and tok[i] in OPEN and not (tok[i] in "'’" and tok[i + 1:i + 2].isdigit()): i += 1
    j = len(tok)
    while j > i and tok[j - 1] in CLOSE + ",!?;:": j -= 1
    core, trail = tok[i:j], tok[j:]
    if core.endswith("."):
        stem = core[:-1]
        if re.fullmatch(r"(?:[A-Za-z]\.)*[A-Za-z]", stem) or stem.lower() in set(TITLES) | {"mt", "st", "no", "vs", "etc"}:
            pass  # abbreviation: keep the period
        else:
            core, trail = stem, "." + trail
    return tok[:i], core, trail

def clean(w):
    return re.sub(r"[^a-z0-9]", "", (w or "").lower())

def is_num(w):
    return re.fullmatch(NUM + r"(?:\.\d+)?", w or "") is not None

def is_time(w):
    return re.fullmatch(r"\d{1,2}:\d{2}", w or "") is not None

class Ctx:
    def __init__(self, cores, i):
        self.cores, self.i = cores, i
    def at(self, k):
        return self.cores[k] if 0 <= k < len(self.cores) else ""
    @property
    def prev(self): return self.at(self.i - 1)
    @property
    def prev2(self): return self.at(self.i - 2)
    @property
    def nxt(self): return self.at(self.i + 1)

def general(core, x):
    """general rules for one core token. Returns spoken text or None to leave the token as written."""
    c = core; low = c.lower()
    prev, nxt, pp = x.prev, x.nxt, x.prev2
    pnum = is_num(prev)

    # multipliers: 10x, 3X, 10×, 2.5x, and "10 x"
    m = re.fullmatch(r"(\d+(?:\.\d+)?)\s*[xX×]", c)
    if m:
        n = m.group(1)
        return {"1": "once", "2": "twice"}.get(n, decimal(n) + " times")
    if c in ("x", "X", "×") and pnum: return "times"
    if is_num(c) and nxt in ("x", "X", "×"): return decimal(c)
    # percent
    m = re.fullmatch(r"(" + NUM + r"(?:\.\d+)?)\s*%", c)
    if m: return decimal(m.group(1)) + " percent"
    if c == "%" and pnum: return "percent"
    # currency
    m = re.fullmatch(r"([$£€])(" + NUM + r"(?:\.\d+)?)", c)
    if m:
        sym = m.group(1); one, many, cone, cmany = CUR[sym]
        amt = m.group(2).replace(",", "")
        if clean(nxt) in SCALE:
            return decimal(amt)  # the currency word goes after the scale word
        if "." in amt:
            d, cts = amt.split(".", 1)
            if len(cts) == 2:
                d, cts = int(d or 0), int(cts); out = []
                if d or not cts: out.append(cardinal(d) + " " + (one if d == 1 else many))
                if cts: out.append(("and " if d else "") + cardinal(cts) + " " + (cone if cts == 1 else cmany))
                return " ".join(out)
            return decimal(amt) + " " + many
        v = int(amt)
        return cardinal(v) + " " + (one if v == 1 else many)
    if low in SCALE and re.fullmatch(r"[$£€]" + NUM + r"(?:\.\d+)?", prev or ""):
        return low + " " + CUR[prev[0]][1]
    # ordinals
    m = re.fullmatch(r"(\d+)(?:st|nd|rd|th)", low)
    if m: return ordinal(int(m.group(1)))
    # decades
    m = re.fullmatch(r"(1\d|20)(\d)0s", low)
    if m:
        hi, d = m.group(1), int(m.group(2))
        if hi == "20" and d == 0: return "two thousands"
        return cardinal(int(hi)) + " " + (decade_word(d) if d else "hundreds")
    m = re.fullmatch(r"['’](\d)0s", c)
    if m: return decade_word(int(m.group(1))) if m.group(1) != "0" else "hundreds"
    # plain numbers: only years get rewritten, in a year context
    if re.fullmatch(NUM, c):
        v = int(c.replace(",", ""))
        if prev in ("No.", "no."): return cardinal(v)
        if "," not in c and 1000 <= v <= 2099:
            pb, na = clean(prev), clean(nxt)
            day_after_month = re.fullmatch(r"\d{1,2}", pb or "") is not None and clean(pp) in MONTHS
            is_year = pb in YEAR_BEFORE or day_after_month or (nxt or "").upper().rstrip(".") in ("AD", "BC")
            if pb in NOT_YEAR_BEFORE or na in NOT_YEAR_AFTER: is_year = False
            if is_year: return year(v)
        return None  # Kokoro reads plain cardinals well
    m = re.fullmatch(r"[Nn][Oo]\.(\d+)", c)
    if m: return "number " + cardinal(int(m.group(1)))
    m = re.fullmatch(r"#(\d+)", c)
    if m: return "number " + cardinal(int(m.group(1)))
    # clock times
    m = re.fullmatch(r"(\d{1,2}):(\d{2})", c)
    if m and int(m.group(1)) <= 24 and int(m.group(2)) < 60:
        h, mi = int(m.group(1)), int(m.group(2))
        if mi == 0: return cardinal(h) + ("" if clean(nxt) in ("am", "pm") else " o'clock")
        if mi < 10: return cardinal(h) + " oh " + cardinal(mi)
        return cardinal(h) + " " + cardinal(mi)
    # fractions (dates like 7/3/1839 have two slashes and are left alone)
    m = re.fullmatch(r"(\d{1,2})/(\d{1,2})", c)
    if m:
        a, b = int(m.group(1)), int(m.group(2))
        if (a, b) == (24, 7): return "twenty four seven"
        return FRACTIONS.get((a, b))
    m = re.fullmatch(r"(-?\d+(?:\.\d+)?)°([CF]?)", c)
    if m: return decimal(m.group(1)) + " degrees" + {"C": " Celsius", "F": " Fahrenheit", "": ""}[m.group(2)]
    if pnum and low in UNITS:
        u = UNITS[low]
        if prev.replace(",", "") == "1" and u in UNIT_ONE: u = UNIT_ONE[u]
        return u
    # abbreviations
    if low in ("vs.", "vs"): return "versus"
    if c in ("e.g.", "e.g"): return "for example"
    if c in ("i.e.", "i.e"): return "that is"
    base = low.rstrip(".")
    if c.endswith(".") and base in TITLES and (nxt or base in ("jr", "sr")): return TITLES[base]
    if c == "Mt." and nxt[:1].isupper(): return "mount"
    if c in ("No.", "no.") and is_num(nxt): return "number"
    if low in ("am", "pm") and (pnum or is_time(prev)): return "ay em" if low == "am" else "pee em"
    # dotted abbreviations: O.K., o.k., O.W., N.G., U.S.
    if "." in c and re.fullmatch(r"[A-Za-z.]+", c) and len(c.replace(".", "")) >= 2 and re.fullmatch(r"(?:[A-Za-z]\.)+(?:[A-Za-z]\.?)?", c):
        letters = c.replace(".", "").upper()
        if letters in FIXED_DOTTED: return FIXED_DOTTED[letters]
        if letters in KEEP_DOTTED: return None
        if letters in SPELL_DOTTED or len(letters) <= 3: return spell(letters)
        return None
    if c == "OK": return "okay"
    # all caps abbreviations and roman numerals
    if c.endswith(".") and c[:-1].isupper() and c[:-1].isalpha() and len(c) >= 1 and not nxt:
        c = c[:-1]  # "World War I." at the end of a sentence
    if (c.isupper() and c.isalpha() and len(c) >= 2) or c == "I":
        if c in SPELL_CAPS: return spell(c)
        if c in ("AD", "BC"): return spell(c)
        if c == "VS": return "versus"
        if c in ROMAN and not (c == "I" and clean(prev) not in WAR_BEFORE):
            pb = clean(prev)
            if pb in WAR_BEFORE: return cardinal(ROMAN[c])
            if prev[:1].isupper() and not prev.isupper() and (pb in REGNAL_TITLES or clean(pp) in REGNAL_TITLES):
                return "the " + ordinal(ROMAN[c])
        return None
    if c == "&": return "and"
    # the at sign: "@" alone, a handle "@name", an address "name@host.net" (captions keep the written form)
    if c == "@": return "at"
    if "@" in c and re.fullmatch(r"[A-Za-z0-9._+-]*@[A-Za-z0-9._-]*", c):
        user, host = c.split("@", 1)
        parts = ([user] if user else []) + ["at"] + ([" dot ".join(h for h in host.split(".") if h)] if host else [])
        return " ".join(parts)
    return None

def lookup_map(PRON, tok):
    """per-script map, same matching as before: the token, the token without ,!?;: then without a final period"""
    core = tok.rstrip(",!?;:"); trail = tok[len(core):]
    core2 = core.rstrip("."); trail2 = tok[len(core2):]
    if tok in PRON: return PRON[tok], ""
    if core in PRON: return PRON[core], trail
    if core2 in PRON: return PRON[core2], trail2
    return None, None

def spoken_words(text, PRON=None):
    """apply the pronounce map, then the general rules; return spoken words, origin index per spoken word, script words"""
    PRON = PRON or {}
    words = text.split()
    aff = [split_affix(w) for w in words]
    cores = [a[1] for a in aff]
    spoken, origin = [], []
    for i, w in enumerate(words):
        rep, ptrail = lookup_map(PRON, w)
        if rep is not None:
            rw = rep.split()
            if rw: rw[-1] += ptrail
            spoken += rw; origin += [i] * len(rw)
            continue
        lead, core, trail = aff[i]
        rep = general(core, Ctx(cores, i)) if core else None
        if rep is None:
            spoken.append(w); origin.append(i)
        else:
            rw = (lead + rep).split()
            rw[-1] += trail
            spoken += rw; origin += [i] * len(rw)
    return spoken, origin, words

def spoken_text(text, PRON=None):
    s, o, w = spoken_words(text, PRON)
    return " ".join(s)

# ---------------------------------------------------------------- self test
CASES = [
    # (text, pronounce map, expected spoken text)
    ("It grew 10x in a year.", {}, "It grew ten times in a year."),
    ("That is 3x faster.", {}, "That is three times faster."),
    ("Now 10× bigger.", {}, "Now ten times bigger."),
    ("About 2x more.", {}, "About twice more."),
    ("Up to 2.5x more.", {}, "Up to two point five times more."),
    ("It was 10 x faster.", {}, "It was ten times faster."),
    ("\"10x\"", {}, "\"ten times\""),
    ("The FBI and the USA.", {}, "The ef bee eye and the you ess ay."),
    ("He worked for the CIA, NASA and NATO.", {}, "He worked for the see eye ay, NASA and NATO."),
    ("The U.S. Army.", {}, "The you ess Army."),
    ("Other ones were O.W. for oll wright, and K.Y. for know yuse.", {}, "Other ones were oh double-you for oll wright, and kay why for know yuse."),
    ("Other ones were N.G. for no go.", {}, "Other ones were en gee for no go."),
    ("Those died out. O.K. somehow did not.", {}, "Those died out. okay somehow did not."),
    ("'O.W.'", {}, "'oh double-you'"),
    ("And so on, etc.", {}, "And so on, etc."),
    ("It starts in Boston, in 1839.", {}, "It starts in Boston, in eighteen thirty nine."),
    ("Then came 1840.", {}, "Then came eighteen forty."),
    ("In 1905, in 2005 and in 2000.", {}, "In nineteen oh five, in two thousand five and in two thousand."),
    ("On March 23, 1839.", {}, "On March 23, eighteen thirty nine."),
    ("In the year 1066.", {}, "In the year ten sixty six."),
    ("More than 1900 people came.", {}, "More than 1900 people came."),
    ("About 50% of them, and 3.5% more.", {}, "About fifty percent of them, and three point five percent more."),
    ("It cost $5, then $1, then $5.50.", {}, "It cost five dollars, then one dollar, then five dollars and fifty cents."),
    ("It cost $0.99.", {}, "It cost ninety nine cents."),
    ("Worth $1.5 million.", {}, "Worth one point five million dollars."),
    ("It cost $2 billion.", {}, "It cost two billion dollars."),
    ("The 3rd and the 21st, the 100th.", {}, "The third and the twenty first, the one hundredth."),
    ("See No. 5 and #1.", {}, "See number five and number one."),
    ("At 10:30, at 3:05 and at 7:00.", {}, "At ten thirty, at three oh five and at seven o'clock."),
    ("At 5 pm and at 6 am.", {}, "At 5 pee em and at 6 ay em."),
    ("Half of 1/2 and 3/4.", {}, "Half of a half and three quarters."),
    ("Open 24/7.", {}, "Open twenty four seven."),
    ("It ran 5 km and 1 kg.", {}, "It ran 5 kilometers and 1 kilogram."),
    ("World War II ended. Henry VIII was king.", {}, "World War two ended. Henry the eighth was king."),
    ("Part II and Chapter IV.", {}, "Part II and Chapter IV."),
    ("Cats vs. dogs, e.g. this.", {}, "Cats versus dogs, for example this."),
    ("Dr. Smith and Mr. Jones.", {}, "doctor Smith and mister Jones."),
    ("Salt & pepper.", {}, "Salt and pepper."),
    ("Every email has this little @ in it.", {}, "Every email has this little at in it."),
    ("The @ sign.", {}, "The at sign."),
    ("\"@\"", {}, "\"at\""),
    ("Write to tomlinson@bbn.tenexa now.", {}, "Write to tomlinson at bbn dot tenexa now."),
    ("Follow @kertas.", {}, "Follow at kertas."),
    ("20 loaves @ 10 cents.", {}, "20 loaves at 10 cents."),
    ("Born in the 1990s and the 2000s.", {}, "Born in the nineteen nineties and the two thousands."),
    ("In the '80s.", {}, "In the eighties."),
    ("It was 20°C.", {}, "It was twenty degrees Celsius."),
    # the map wins over the general rules
    ("It starts in Boston, in 1839.", {"1839": "eighteen thirty nine"}, "It starts in Boston, in eighteen thirty nine."),
    ("O.K. Clubs", {"O.K.": "oh kay"}, "oh kay Clubs"),
    ("10x", {"10x": "tenfold"}, "tenfold"),
    ("Van Buren", {"Buren": "byoo ren"}, "Van byoo ren"),
]

def check_alignment(text, pm):
    s, o, w = spoken_words(text, pm)
    groups = [[s[k] for k in range(len(s)) if o[k] == i] for i in range(len(w))]
    good = all(len(g) > 0 for g in groups) and o == sorted(o)
    return good, list(zip(w, [" ".join(g) for g in groups]))

def self_test():
    bad = 0
    for text, pm, want in CASES:
        got = spoken_text(text, pm)
        ok = got == want
        good, _ = check_alignment(text, pm)
        ok = ok and good
        bad += not ok
        print(("ok   " if ok else "FAIL ") + repr(text) + " -> " + repr(got) + ("" if got == want else "  want " + repr(want)) + ("" if good else "  ALIGNMENT BROKEN"))
    for text in ("It grew 10x in 1839, the FBI said.", "Worth $1.5 million, see No. 5.", "The @ sign, and tomlinson@bbn.tenexa."):
        good, pairs = check_alignment(text, {})
        print(("ok   " if good else "FAIL ") + "caption alignment " + repr(text) + ": " + "; ".join(f"{a} <- {b}" for a, b in pairs))
        bad += not good
    print(f"{len(CASES) + 3 - bad}/{len(CASES) + 3} passed")
    return 1 if bad else 0

if __name__ == "__main__":
    a = sys.argv[1:]
    if not a or a[0] == "--self-test": sys.exit(self_test())
    if a[0] == "--script":
        root = os.path.join(os.path.dirname(__file__), "..")
        d = json.load(open(os.path.join(root, "content", a[1], "script.json")))
        for sc in d["scenes"]:
            print(sc["id"], "|", sc["vo"]); print("   spoken |", spoken_text(sc["vo"], d.get("pronounce", {})))
        sys.exit(0)
    pm = json.loads(a[a.index("--pronounce") + 1]) if "--pronounce" in a else {}
    print(spoken_text(a[0], pm))
