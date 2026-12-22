"""Builds public/demos/intent/data.json for the terminal demo on the Work page.

Usage:  python scripts/build_intent_data.py <path to the Intent-Qualification repository>

It trims the 477 company profiles to the fields the browser demo reads, resolves each
country code to a name, copies the project's industry taxonomy, and keeps the query
parses the real pipeline logged, so the demo
can replay them instead of inventing output.
"""
import ast
import json
import re
import sys
from pathlib import Path

AMBIGUOUS = {"in", "no", "is", "it", "me", "us", "or", "as", "am", "an", "at", "be", "by", "do", "go", "he", "if", "so", "to", "up", "we"}


def as_dict(value):
    if isinstance(value, dict):
        return value
    if isinstance(value, str) and value.strip().startswith("{"):
        try:
            return ast.literal_eval(value)
        except (ValueError, SyntaxError):
            return {}
    return {}


def number(value):
    return None if value is None or value != value else value


def main(repo: Path, out: Path):
    taxonomy = json.loads((repo / "taxonomy" / "countries.json").read_text(encoding="utf-8"))
    aliases, iso = {}, {}
    for name, info in taxonomy["countries"].items():
        canonical = name.lower()
        aliases[canonical] = canonical
        for alias in info.get("aliases", []):
            alias = alias.lower().strip()
            if len(alias) == 2:
                iso[alias] = canonical
            if alias not in AMBIGUOUS and len(alias) >= 2:
                aliases[alias] = canonical

    companies = []
    for line in (repo / "data" / "companies.jsonl").read_text(encoding="utf-8").splitlines():
        if not line.strip():
            continue
        row = json.loads(line)
        address = as_dict(row.get("address"))
        naics = [as_dict(row.get("primary_naics")), as_dict(row.get("secondary_naics"))]
        code = (address.get("country_code") or "").lower()
        year, staff = number(row.get("year_founded")), number(row.get("employee_count"))
        companies.append({
            "name": row.get("operational_name") or row.get("website") or "Unnamed company",
            "country": iso.get(code, code),
            "code": code.upper(),
            "town": address.get("town") or "",
            "region": address.get("region_name") or "",
            "lat": number(address.get("latitude")),
            "lng": number(address.get("longitude")),
            "year": int(year) if year else None,
            "staff": int(staff) if staff else None,
            "revenue": number(row.get("revenue")),
            "public": row.get("is_public"),
            "naics": [str(item["code"]) for item in naics if item.get("code")],
            "industry": naics[0].get("label") or "",
            "text": " ".join([
                row.get("description") or "",
                " ".join(row.get("core_offerings") or []),
                " ".join(row.get("target_markets") or []),
                " ".join(row.get("business_model") or []),
            ]).strip(),
        })

    # The last logged parse of each query, skipping test strings that are not real questions.
    recorded = {}
    for line in (repo / "training" / "stage0_pairs.jsonl").read_text(encoding="utf-8").splitlines():
        if not line.strip():
            continue
        row = json.loads(line)
        query = row["input"].strip()
        if not re.fullmatch(r"[A-Za-z0-9 ,.$\-]+", query) or len(query.split()) < 3:
            continue
        parse = row["output"]
        recorded[query.lower()] = {
            "locations": parse.get("locations") or [],
            "geo": None if parse.get("geo_lat") is None else {"lat": parse["geo_lat"], "lng": parse["geo_lng"], "km": parse.get("geo_radius_km") or 50},
            "staffMin": parse.get("employee_count_min"), "staffMax": parse.get("employee_count_max"),
            "revenueMin": parse.get("revenue_min"), "revenueMax": parse.get("revenue_max"),
            "yearMin": parse.get("year_founded_min"), "yearMax": parse.get("year_founded_max"),
            "public": parse.get("is_public"),
            "keywords": parse.get("industry_keywords") or [],
            "naics": parse.get("naics_codes") or [],
            "complexity": parse.get("complexity") or "",
        }

    examples = json.loads((repo / "data" / "queries.json").read_text(encoding="utf-8"))
    industries = json.loads((repo / "taxonomy" / "industries.json").read_text(encoding="utf-8"))["industries"]
    industries = {name.lower(): {"naics": info.get("naics_prefixes") or [], "keywords": info.get("keywords") or []} for name, info in industries.items()}
    data = {
        "companies": companies, "aliases": aliases, "regions": taxonomy["regions"], "industries": industries,
        "recorded": recorded, "examples": examples,
    }
    out.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"{len(companies)} companies, {len(recorded)} recorded parses, {len(aliases)} location names, {out.stat().st_size // 1024} KB")


if __name__ == "__main__":
    main(Path(sys.argv[1]), Path(__file__).resolve().parent.parent / "public" / "demos" / "intent" / "data.json")
