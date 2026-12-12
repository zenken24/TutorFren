#!/usr/bin/env python3
"""Build the textbook index for Classes 3, 4 and 6 from the page extractions.

Class 5 has its own hand-built pipeline (build_index.py). For the other classes the structure comes from
content/scripts/extract-pages.ts (Gemini vision, one JSON per page) and content/scripts/segment-lessons.ts
(lesson boundaries + titles). Everything produced here is machine-extracted and flagged `verified: false`.

  python3 content/scripts/textbook/build_books.py chapters <grade>   -> extract/g<N>/chapters.json  (+ prints problems)
  python3 content/scripts/textbook/build_books.py build    <grade>   -> content/textbook/g<N>/{index,pages.en}.json

Ids:  lesson  g<N>-c<chapter>-l<n>      concept  g<N>m-c<chapter>-<slug>      block  p<printed>-<ex|try|task><n>
"""
import collections, json, os, re, sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", ".."))
BN2EN = str.maketrans("০১২৩৪৫৬৭৮৯", "0123456789")
EN2BN = str.maketrans("0123456789", "০১২৩৪৫৬৭৮৯")
TITLES = {3: ("Elementary Mathematics, Class Three", "প্রাথমিক গণিত, তৃতীয় শ্রেণি", "তৃতীয়"),
          4: ("Elementary Mathematics, Class Four", "প্রাথমিক গণিত, চতুর্থ শ্রেণি", "চতুর্থ"),
          6: ("Mathematics, Class Six", "গণিত, ষষ্ঠ শ্রেণি", "ষষ্ঠ")}
NAMING = {
    "let_us_do": ("Let us do", "নিজে করি"), "exercise": ("Exercise", "অনুশীলন"),
    "task": ("Task", "কাজ"), "let_us_try": ("Let us try", "দেখি পারি কি না"),
}
CODE = {"exercise": "ex", "let_us_do": "ldo", "task": "task", "let_us_try": "try"}


def ex_dir(grade): return os.path.join(ROOT, "content/generated/extract", f"g{grade}")
def out_dir(grade): return os.path.join(ROOT, "content/textbook", f"g{grade}")


def load_pages(grade, lang):
    d = os.path.join(ex_dir(grade), lang)
    pages = {}
    for f in sorted(os.listdir(d)):
        m = re.match(r"p(\d+)\.json$", f)
        if m:
            pages[int(m.group(1))] = json.load(open(os.path.join(d, f), encoding="utf-8"))
    return pages


def western(n):
    return n if isinstance(n, int) else int(str(n).translate(BN2EN))


def offset_of(pages):
    """pdf - printed, by majority vote over body pages whose number was read."""
    votes = collections.Counter(p["pdf_page"] - p["printed_page"] for p in pages.values()
                                if p.get("printed_page", 0) > 0 and p.get("page_kind") in ("chapter_opener", "lesson", "review"))
    return votes.most_common(1)[0][0] if votes else None


def body_range(pages, off):
    body = [pdf for pdf, p in pages.items() if p.get("page_kind") in ("chapter_opener", "lesson", "review")]
    return (min(body), max(body)) if body else (None, None)


def chapters_stage(grade):
    en, bn = load_pages(grade, "en"), load_pages(grade, "bn")
    off_en, off_bn = offset_of(en), offset_of(bn)
    first, last = body_range(en, off_en)
    problems = []
    # chapters come from the table of contents (the per-page chapter flags are unreliable)
    def toc(lang):
        f = os.path.join(ex_dir(grade), f"toc.{lang}.json")
        if not os.path.exists(f):
            sys.exit(f"missing {f}: run content/scripts/extract-toc.ts {grade} {lang}")
        return {c["number"]: c for c in json.load(open(f, encoding="utf-8"))["chapters"]}
    toc_en, toc_bn = toc("en"), toc("bn")
    nums = sorted(toc_en)
    if nums != list(range(1, len(nums) + 1)):
        problems.append(f"chapter numbers are not 1..n: {nums}")
    chs = []
    for n in nums:
        c = toc_en[n]
        chs.append({"number": n, "title_en": c["title"].strip(), "pdf_from": c["page"] + off_en, "title_bn": (toc_bn.get(n) or {}).get("title", "").strip()})
        if not chs[-1]["title_bn"]:
            problems.append(f"chapter {n}: no Bangla title in the Bangla contents page")
        if n in toc_bn and toc_bn[n]["page"] != c["page"]:
            problems.append(f"chapter {n}: start page differs (en {c['page']} / bn {toc_bn[n]['page']})")
    for i, c in enumerate(chs):
        nxt = chs[i + 1]["pdf_from"] if i + 1 < len(chs) else last + 1
        c["pdf_to"] = nxt - 1
        c["printed_from"] = c["pdf_from"] - off_en
        c["printed_to"] = c["pdf_to"] - off_en
        if c["pdf_to"] < c["pdf_from"]:
            problems.append(f"chapter {c['number']}: empty page range")
    if off_en != off_bn:
        problems.append(f"page offsets differ: en {off_en} vs bn {off_bn} (handled via page_map.bn_pdf_delta)")
    info = {"grade": grade, "offset_en": off_en, "offset_bn": off_bn, "first_body_pdf": first, "last_body_pdf": last,
            "pdf_pages_en": max(en), "pdf_pages_bn": max(bn), "chapters": chs, "problems": problems}
    json.dump(info, open(os.path.join(ex_dir(grade), "chapters.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(f"class {grade}: {len(chs)} chapters, body pdf {first}-{last}, offset en {off_en} / bn {off_bn}")
    for c in chs:
        print(f"  {c['number']:>2}. {c['title_en'][:48]:<48} | {c['title_bn'][:26]:<26} printed {c['printed_from']}-{c['printed_to']}")
    for p in problems:
        print("  PROBLEM:", p)

# ------------------------------------------------------------------ stage 2: build the index
def slugify(t):
    w = re.sub(r"[^a-z0-9]+", " ", t.lower()).split()
    return "-".join(w[:4]) or "lesson"


def norm_kind(k):
    return {"exercise": "exercise", "let_us_do": "exercise", "activity": "task", "task": "task", "let_us_try": "let_us_try"}.get(k)


def sub_label(s):
    s = str(s).strip().strip("()").translate(BN2EN)
    return {"ক": "a", "খ": "b", "গ": "c", "ঘ": "d", "ঙ": "e"}.get(s, s)


def clean(t):
    return re.sub(r"\s+", " ", (t or "").replace("___", "___")).strip()


def q_texts(q):
    """question text with its sub parts appended, so nothing is lost when sub parts are flattened"""
    parts = [clean(q.get("text"))] + [f"({sub_label(x['label'])}) {clean(x['text'])}" for x in q.get("sub_items", [])]
    return " ".join(x for x in parts if x)


def item_to_block_parts(item, kind):
    """-> (instruction, [(label, text, {sublabel: text})]) for marker blocks, or the question list for set blocks"""
    qs = item.get("questions", [])
    return clean(item.get("label")), qs


SEC_RE = re.compile(r"(?i)(?:exercise|অনুশীলনী|অনুশীলন)\s*([\d০-৯]+)\s*[.·]\s*([\d০-৯]+)")


def group_sets(pages, first, last, off):
    """Class-6 style 'Exercise c.s' sets: a labelled item opens a set; the numbered items that follow (on the same or
    later pages) belong to it until a number repeats or another label appears.
    -> ({section: {"pdf": first pdf, "pages": [...], "q": {n: {...}}}}, {(pdf, item position)} consumed)"""
    sets, consumed, cur, prev_n = {}, set(), None, 0
    for pdf in sorted(pages):
        if not (first <= pdf <= last):
            continue
        for pos, it in enumerate(pages[pdf].get("items", [])):
            if it.get("kind") not in ("exercise", "let_us_do"):
                continue
            m = SEC_RE.search(it.get("label") or "")
            n = int(it.get("number") or 0)
            if m:
                cur = f"{m.group(1)}.{m.group(2)}".translate(BN2EN)
                sets.setdefault(cur, {"pdf": pdf, "pages": [], "q": {}})
                prev_n = 0
            elif cur is None or (n and n <= prev_n and len(it.get("questions", [])) <= 1):
                cur = None if (n and n <= prev_n) else cur
                if cur is None:
                    continue
            if cur is None:
                continue
            consumed.add((pdf, pos))
            st = sets[cur]
            if pdf - off not in st["pages"]:
                st["pages"].append(pdf - off)
            qs = it.get("questions", [])
            for k, q in enumerate(qs, 1):
                qn = int(q.get("number") or 0) or (n if len(qs) == 1 and n else k)
                if qn not in st["q"]:
                    st["q"][qn] = {"text": q_texts(q), "pdf": pdf, "subs": [{"label": sub_label(x["label"]), "text": clean(x["text"])} for x in q.get("sub_items", [])]}
            prev_n = max([prev_n, n] + [int(q.get("number") or 0) for q in qs])
    return sets, consumed


def build_stage(grade):
    info = json.load(open(os.path.join(ex_dir(grade), "chapters.json"), encoding="utf-8"))
    lesson_plan = json.load(open(os.path.join(ex_dir(grade), "lessons.json"), encoding="utf-8"))
    en, bn = load_pages(grade, "en"), load_pages(grade, "bn")
    off_en, off_bn = info["offset_en"], info["offset_bn"]
    aligned = info["pdf_pages_en"] == info["pdf_pages_bn"]  # same pagination in both languages?
    delta = off_bn - off_en if aligned else None  # None: Bangla pages are looked up per question (bn_pdf_page)
    first, last = info["first_body_pdf"], info["last_body_pdf"]
    pref = f"g{grade}"
    bn_by_printed = {pdf - off_bn: p for pdf, p in bn.items()} if aligned else {}

    chapters, all_lessons = [], []
    for c in info["chapters"]:
        ls = []
        used = set()
        for i, l in enumerate(lesson_plan[str(c["number"])], 1):
            slug = slugify(l["slug"] or l["title_en"])
            while slug in used:
                slug += "-2"
            used.add(slug)
            ls.append({"id": f"{pref}-c{c['number']}-l{i}", "number": i, "title_en": clean(l["title_en"]), "title_bn": clean(l["title_bn"]),
                       "title_bn_source": "derived", "concept_id": f"{pref}m-c{c['number']}-{slug}",
                       "printed_pages": [l["printed_from"], l["printed_to"]], "pdf_pages": [l["printed_from"] + off_en, l["printed_to"] + off_en],
                       "block_ids": []})
        chapters.append({"number": c["number"], "title_en": c["title_en"], "title_bn": c["title_bn"],
                         "printed_pages": [c["printed_from"], c["printed_to"]], "pdf_pages": [c["pdf_from"], c["pdf_to"]],
                         "lessons": ls, "let_us_do_block_ids": [], "let_us_try_block_ids": [], "verified": False})
        all_lessons += [(c["number"], x) for x in ls]

    def chapter_of(pp):
        for c in chapters:
            if c["printed_pages"][0] <= pp <= c["printed_pages"][1]:
                return c
        return None

    def lesson_of(c, pp):
        best = None
        for l in c["lessons"]:
            if l["printed_pages"][0] <= pp:
                best = l
        return best

    en_sets, en_consumed = group_sets(en, first, last, off_en)
    bn_sets, _ = group_sets(bn, 1, max(bn), off_bn)
    blocks, ids = [], collections.Counter()
    for pdf in sorted(en):
        if not (first <= pdf <= last):
            continue
        pg = en[pdf]
        printed = pdf - off_en
        ch = chapter_of(printed)
        if not ch:
            continue
        ls = lesson_of(ch, printed)
        bpage = bn_by_printed.get(printed)
        bitems = [(norm_kind(i["kind"]), i) for i in (bpage or {}).get("items", []) if norm_kind(i["kind"])]
        used_b = set()
        for pos, item in enumerate(pg.get("items", [])):
            kind = norm_kind(item["kind"])
            if kind is None or (pdf, pos) in en_consumed:
                continue
            num = int(item.get("number") or 0)
            # the same item in the Bangla book: same kind + number on the same printed page, else same position
            bi = next((k for k, (bk, b) in enumerate(bitems) if k not in used_b and bk == kind and int(b.get("number") or 0) == num and num), None)
            if bi is None:
                bi = next((k for k, (bk, b) in enumerate(bitems) if k not in used_b and bk == kind), None)
            bitem = None
            if bi is not None:
                used_b.add(bi)
                bitem = bitems[bi][1]
            label_en_raw, label_bn_raw = clean(item.get("label")), clean((bitem or {}).get("label"))
            m = re.search(r"(?i)exercise\s*(\d+)\s*[.·]\s*(\d+)", label_en_raw)
            section = f"{m.group(1)}.{m.group(2)}" if m else None
            qs, bqs = item.get("questions", []), {int(q.get("number") or 0): q for q in (bitem or {}).get("questions", [])}
            code = CODE[kind]
            bid = f"p{printed}-{code}{num or (pos + 1)}"
            ids[bid] += 1
            if ids[bid] > 1:
                bid += f"-{ids[bid]}"
            if kind == "let_us_try" or section:  # set-style: numbered questions
                questions = []
                for k, q in enumerate(qs, 1):
                    n = int(q.get("number") or k)
                    bq = bqs.get(n) or (list(bqs.values())[k - 1] if len(bqs) == len(qs) else None)
                    subs = [{"label": sub_label(x["label"]), "text_en": clean(x["text"]) or None,
                             "text_bn": None} for x in q.get("sub_items", [])]
                    if bq:
                        bsubs = {sub_label(x["label"]): clean(x["text"]) for x in bq.get("sub_items", [])}
                        for sidx, sdict in enumerate(subs):
                            sdict["text_bn"] = bsubs.get(sdict["label"]) or None
                    questions.append({"number": n, "printed_page": printed, "pdf_page": pdf, "text_en": clean(q.get("text")) or None,
                                      "text_bn": clean(bq.get("text")) if bq else None, "text_source": "vision", "text_verified": False, "sub_items": subs})
                block = {"id": bid, "kind": "let_us_do" if section else kind, "number": None, "chapter": ch["number"], "lesson_id": ls["id"] if ls else None,
                         "label_en": label_en_raw or (f"Exercise {section}" if section else NAMING[kind][0]),
                         "label_bn": label_bn_raw or (f"অনুশীলনী {section.translate(EN2BN)}" if section else NAMING[kind][1]),
                         "section_en": section, "section_bn": section.translate(EN2BN) if section else None,
                         "printed_pages": [printed], "pdf_pages": [pdf], "verified": False, "questions": questions}
            else:  # marker block: one question whose sub-items are the (1), (2) ... parts
                subs = []
                for k, q in enumerate(qs, 1):
                    n = int(q.get("number") or k)
                    bq = bqs.get(n) or (list(bqs.values())[k - 1] if len(bqs) == len(qs) else None)
                    subs.append({"label": str(n), "text_en": q_texts(q) or None, "text_bn": q_texts(bq) if bq else None})
                only_text = len(qs) == 1 and not qs[0].get("sub_items") and not label_en_raw.strip()
                instr_en = label_en_raw if (label_en_raw and not re.fullmatch(r"[\d\s.]*", label_en_raw)) else ""
                instr_bn = label_bn_raw if (label_bn_raw and not re.fullmatch(r"[\d০-৯\s.]*", label_bn_raw)) else ""
                if len(subs) == 1 and not instr_en and not instr_bn:  # an item that is one plain question
                    instr_en, instr_bn, subs_final = subs[0]["text_en"] or "", subs[0]["text_bn"] or "", []
                else:
                    subs_final = subs
                label_n = num or (pos + 1)
                lab_en = f"{NAMING[kind][0]} {label_n}"
                lab_bn = f"{NAMING[kind][1]} {str(label_n).translate(EN2BN)}"
                block = {"id": bid, "kind": kind, "number": label_n, "chapter": ch["number"], "lesson_id": ls["id"] if ls else None,
                         "label_en": lab_en, "label_bn": lab_bn, "printed_pages": [printed], "pdf_pages": [pdf], "verified": False,
                         "questions": [{"number": label_n, "printed_page": printed, "pdf_page": pdf, "text_en": instr_en or None, "text_bn": instr_bn or None,
                                        "text_source": "vision", "text_verified": False, "sub_items": subs_final}]}
            if not any(q["text_en"] or q["sub_items"] for q in block["questions"]):
                continue
            blocks.append(block)
            if ls:
                ls["block_ids"].append(bid)
            if block["kind"] == "let_us_try":
                ch["let_us_try_block_ids"].append(bid)

    for sec, st in en_sets.items():
        printed = st["pdf"] - off_en
        ch = chapter_of(printed)
        if not ch:
            continue
        ls = lesson_of(ch, printed)
        bsec = bn_sets.get(sec, {"q": {}})
        questions = []
        for n in sorted(st["q"]):
            q, bq = st["q"][n], bsec["q"].get(n)
            subs = [{"label": x["label"], "text_en": x["text"] or None, "text_bn": None} for x in q["subs"]]
            if bq:
                bmap = {x["label"]: x["text"] for x in bq["subs"]}
                for x in subs:
                    x["text_bn"] = bmap.get(x["label"]) or None
            questions.append({"number": n, "printed_page": q["pdf"] - off_en, "pdf_page": q["pdf"], "text_en": q["text"] or None,
                              "text_bn": bq["text"] if bq else None, "text_source": "vision", "text_verified": False, "sub_items": subs,
                              **({"bn_pdf_page": bq["pdf"]} if (bq and not aligned) else {})})
        if not questions:
            continue
        bid = f"c{ch['number']}-ex{sec.replace('.', '-')}"
        pgs = sorted(st["pages"])
        blocks.append({"id": bid, "kind": "let_us_do", "number": None, "chapter": ch["number"], "lesson_id": ls["id"] if ls else None,
                       "label_en": f"Exercise {sec}", "label_bn": f"অনুশীলনী {sec.translate(EN2BN)}", "section_en": sec, "section_bn": sec.translate(EN2BN),
                       "printed_pages": pgs, "pdf_pages": [x + off_en for x in pgs], "verified": False, "questions": questions})
        if ls:
            ls["block_ids"].append(bid)
    blocks.sort(key=lambda b: (b["printed_pages"][0], b["id"]))
    te, tb, ordb = TITLES[grade]
    index = {
        "schema_version": 1,
        "book": {
            "id": f"nctb-g{grade}-math-2026", "title_en": te, "title_bn": tb, "publisher": "National Curriculum and Textbook Board (NCTB), Bangladesh",
            "edition": "Academic year 2026", "grade": grade, "subject": "mathematics",
            "languages": {l: {"source_file": f"content/sources/math-g{grade}-{l}-2026.pdf", "pdf_pages": info[f"pdf_pages_{l}"], "page_image_prefix": f"g{grade}/{l}/"} for l in ("en", "bn")},
            "source_label_en": f"NCTB Class {grade} Maths", "source_label_bn": f"এনসিটিবি {ordb} শ্রেণি গণিত",
            "page_map": {"note": f"printed = pdf - {off_en} for the English book (pdf {first}..{last}); the Bangla book is shifted by bn_pdf_delta pdf pages.",
                         "ranges": [{"pdf_from": first, "pdf_to": last, "printed_from": first - off_en, "printed_to": last - off_en, "offset": -off_en}],
                         "bn_pdf_delta": delta, "verified": False},
            "extraction": "Machine-extracted with Gemini vision from the page images; chapters, lessons and question text are NOT human-verified.",
        },
        "naming": {"note": "Numbered practice items are 'marker' blocks (Exercise n) whose sub-items are the numbered parts; 'Exercise c.s' sets and 'Let us try' sets are numbered question sets.",
                   "kinds": {k: {"label_en": v[0], "label_bn": v[1]} for k, v in NAMING.items()}},
        "chapters": chapters,
        "blocks": blocks,
    }
    os.makedirs(out_dir(grade), exist_ok=True)
    json.dump(index, open(os.path.join(out_dir(grade), "index.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))

    # RAG chunks source (English page summaries); the seed builder turns these into curriculum_chunks
    pages_out = []
    for pdf in sorted(en):
        pg = en[pdf]
        printed = pdf - off_en if first <= pdf <= last else None
        ch = chapter_of(printed) if printed else None
        ls = lesson_of(ch, printed) if ch else None
        kind = pg.get("page_kind", "lesson")
        pages_out.append({
            "pdf_page": pdf, "printed_page": printed, "chapter": ch["number"] if ch else None, "lesson_id": ls["id"] if ls else None,
            "concept_id": ls["concept_id"] if ls else None, "kind": "lesson" if kind == "chapter_opener" else kind,
            "summary": clean(pg.get("summary")), "worked_example": clean(pg.get("worked_example")) or None,
            "summary_verified": bool(printed and len(clean(pg.get("summary"))) >= 20), "summary_source": "gemini-vision",
            "block_ids": [b["id"] for b in blocks if b["pdf_pages"] == [pdf]]})
    json.dump({"schema_version": 1, "book_id": index["book"]["id"], "language": "en",
               "note": "Page summaries written by Gemini vision from the page images (unverified).", "pages": pages_out},
              open(os.path.join(out_dir(grade), "pages.en.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    nq = sum(len(b["questions"]) for b in blocks)
    print(f"class {grade}: {len(chapters)} chapters, {len(all_lessons)} lessons, {len(blocks)} blocks, {nq} questions, {len(pages_out)} pages")


if __name__ == "__main__":
    if len(sys.argv) < 3 or sys.argv[1] not in ("chapters", "build") or int(sys.argv[2]) not in TITLES:
        sys.exit(__doc__)
    g = int(sys.argv[2])
    if sys.argv[1] == "chapters":
        chapters_stage(g)
    else:
        build_stage(g)
