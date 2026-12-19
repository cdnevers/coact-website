"""Build docs/data/publications.json.

Sources, in priority order (first wins on duplicates):
  1. docs/data/manual_publications.json  hand-written theses, books
  2. docs/data/eth_publications.json     frozen copy of carmeliet.ethz.ch/publications
  3. OpenAlex                            new journal articles by the ORCIDs below

Usage: python scripts/fetch_publications.py   (env OPENALEX_API_KEY optional)
"""
import html, json, os, re
from pathlib import Path
import requests

ORCIDS = ["0000-0001-7489-2652",  # Jan Carmeliet
          "0000-0002-8018-1133",  # Dominique Derome
          "0009-0002-2298-4197"]  # Clément Nevers
DATA = Path(__file__).resolve().parents[1] / "docs/data"
NOT_JOURNAL = re.compile(r"procedia|conference|proceedings|symposium|congress|abstracts|series|arxiv|ssrn|research square|研究報告|JAWE", re.I)


def norm(t):
    return re.sub(r"[^a-z0-9]", "", (t or "").lower())


def authors(names):
    return names[0] if len(names) == 1 else ", ".join(names[:-1]) + " and " + names[-1]


def abstract(inv):
    if not inv:
        return None
    pos = sorted((i, w) for w, idx in inv.items() for i in idx)
    return " ".join(w for _, w in pos)


def fetch(orcid):
    params = {"filter": f"author.orcid:{orcid},type:article|review", "per-page": 200,
              "select": "doi,title,publication_year,primary_location,authorships,biblio,abstract_inverted_index"}
    if os.getenv("OPENALEX_API_KEY"):
        params["api_key"] = os.environ["OPENALEX_API_KEY"]
    works, page = [], 1
    while True:  # page= paging works without an API key (cursor= does not)
        r = requests.get("https://api.openalex.org/works", params={**params, "page": page}, timeout=60)
        r.raise_for_status()
        res = r.json()["results"]
        works += res
        if len(res) < 200:
            return works
        page += 1


def from_openalex(w):
    src = (w.get("primary_location") or {}).get("source") or {}
    if src.get("type") != "journal" or NOT_JOURNAL.search(src.get("display_name", "")) or not w.get("title"):
        return None
    b = w.get("biblio") or {}
    pages = "-".join(dict.fromkeys(p for p in (b.get("first_page"), b.get("last_page")) if p))
    parts = [f"<em>{html.escape(src['display_name'])}</em>",
             b.get("volume") and f"vol. {b['volume']}", pages and f"pp. {pages}",
             src.get("host_organization_name"), str(w["publication_year"])]
    return {"category": "articles", "year": w["publication_year"], "title": html.unescape(w["title"]),
            "authors": authors([a["author"]["display_name"] for a in w["authorships"]]),
            "info": ", ".join(p for p in parts if p) + ".",
            "doi": (w.get("doi") or "").replace("https://doi.org/", "") or None,
            "link": None, "abstract": abstract(w.get("abstract_inverted_index"))}


def main():
    manual = [m for m in json.loads((DATA / "manual_publications.json").read_text("utf-8")) if not m.get("draft")]
    eth = json.loads((DATA / "eth_publications.json").read_text("utf-8"))
    oa = [p for o in ORCIDS for p in map(from_openalex, fetch(o)) if p]
    pubs, seen = [], set()
    for p in manual + eth + oa:
        keys = {norm(p["title"])} | ({p["doi"].lower()} if p.get("doi") else set())
        if keys & seen:
            continue
        seen |= keys
        pubs.append(p)
    pubs.sort(key=lambda p: (-(p["year"] or 0), p["title"].lower()))
    (DATA / "publications.json").write_text(json.dumps(pubs, ensure_ascii=False, indent=1), "utf-8")
    print(len(pubs), {c: sum(p["category"] == c for p in pubs) for c in ("articles", "books", "theses")},
          f"(+{len(pubs) - len(manual) - len(eth)} from OpenAlex)")


if __name__ == "__main__":
    main()
