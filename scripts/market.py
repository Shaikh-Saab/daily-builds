"""What clients are asking for right now, counted from public job feeds. Counting is done in code, no AI.

Writes data/market.json with totals only (no listings are republished). `collect()` also returns the
matching listings with their source links, for private use.
"""
import datetime as dt
import html
import json
import re
import sys
from pathlib import Path

import requests

ROOT = Path(__file__).resolve().parent.parent
HEADERS = {"User-Agent": "market-brief/1.0"}

# skill -> words that count as a mention
SKILLS = {
    "AI chatbots & assistants": r"chatbots?|conversational ai|rag\b|ai agents?|ai assistants?",
    "LLM / prompt engineering": r"llms?\b|prompt engineer\w*|openai|langchain|claude|gpt",
    "Workflow automation": r"n8n|zapier|make\.com|power automate|workflow automation|process automation",
    "Web scraping & data extraction": r"scrap(?:e|er|ers|ing)\b|data extraction|crawl(?:er|ers|ing)\b",
    "Dashboards & reporting": r"dashboards?|power bi|tableau|looker|reporting",
    "Excel & Google Sheets": r"excel\b|google sheets|spreadsheets?",
    "E-commerce / Shopify": r"shopify|e-?commerce|woocommerce",
    "Python": r"python",
    "Data analysis / SQL": r"data analy\w+|sql\b|pandas",
    "React / web apps": r"react\b|next\.?js|typescript",
}
# skill -> small browser apps worth building (slug, idea)
IDEAS = {
    "AI chatbots & assistants": [("faq-answer-finder", "FAQ answer finder: paste a store's policies, get answers that quote the exact source line"),
                                 ("chat-log-analyser", "Customer chat analyser: upload a chat export, see top questions, response time and unanswered chats")],
    "LLM / prompt engineering": [("prompt-tester", "Prompt template tester: variables, versions and a checklist score for business prompts"),
                                 ("token-cost-planner", "AI cost planner: estimate the monthly bill of an AI feature from usage and prices you enter")],
    "Workflow automation": [("automation-roi", "Automation ROI calculator: hours saved, payback time and a one-page PDF for the client"),
                            ("lead-scorer", "Lead scorer: upload a CSV of enquiries, get them ranked with the reason for each score")],
    "Web scraping & data extraction": [("text-to-table", "Text to table: paste messy listings, extract names, prices, phones and emails to CSV"),
                                       ("price-list-diff", "Price list diff: compare two supplier lists and see every price change and missing item")],
    "Dashboards & reporting": [("csv-dashboard", "Instant CSV dashboard: drop a file, get KPIs, trends and charts in the browser"),
                               ("cashflow-forecast", "Cash-flow forecast for small shops: 13-week view with a low-balance warning")],
    "Excel & Google Sheets": [("sheet-cleaner", "Spreadsheet cleaner: fix dates, phones, duplicates and spaces, with a log of every change"),
                              ("bank-reconcile", "Bank reconciliation: match a bank CSV with invoices and list what is missing")],
    "E-commerce / Shopify": [("cod-profit-calculator", "COD profit calculator: real profit per order after returns, courier and ads"),
                             ("reorder-planner", "Stock reorder planner: what to reorder, when and how much, from sales history")],
    "Python": [("csv-to-json-studio", "Data format studio: convert and validate CSV, JSON and Excel exports"),
               ("log-analyser", "Log file analyser: errors, peaks and slow requests from a server log")],
    "Data analysis / SQL": [("sql-playground", "SQL playground on your own CSV, running fully in the browser"),
                            ("rfm-segments", "Customer segments (RFM): best, at-risk and lost customers from an orders CSV")],
    "React / web apps": [("quote-builder", "Quote builder for freelancers: scope, price, print-ready PDF"),
                         ("booking-planner", "Appointment planner for clinics and salons with clash detection")],
}


def get(url):
    r = requests.get(url, headers=HEADERS, timeout=40)
    r.raise_for_status()
    return r.json()


def strip(t):
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", html.unescape(t or "")))).strip()


def remotive():
    for j in get("https://remotive.com/api/remote-jobs")["jobs"]:
        yield j["title"], strip(j["description"]), j["url"], "freelance" in j.get("job_type", "") or "contract" in j.get("job_type", "")


def remoteok():
    for j in get("https://remoteok.com/api")[1:]:
        yield j.get("position", ""), strip(j.get("description")) + " " + " ".join(j.get("tags") or []), j.get("url", ""), False


def jobicy():
    for j in get("https://jobicy.com/api/v2/remote-jobs?count=50")["jobs"]:
        kinds = " ".join(j.get("jobType") or []) if isinstance(j.get("jobType"), list) else str(j.get("jobType"))
        yield strip(j["jobTitle"]), strip(j.get("jobDescription")), j["url"], bool(re.search("freelance|contract", kinds, re.I))


def arbeitnow():
    for j in get("https://www.arbeitnow.com/api/job-board-api")["data"]:
        if j.get("remote"):
            yield j["title"], strip(j["description"]), j["url"], False


def hackernews():
    """Monthly 'Who is hiring?' and 'Freelancer? Seeking freelancer?' threads."""
    base = "https://hn.algolia.com/api/v1/search_by_date?hitsPerPage="
    threads = get(base + "6&tags=story,author_whoishiring")["hits"]
    for word, free in (("who is hiring", False), ("seeking freelancer", True)):
        t = next((x for x in threads if word in x["title"].lower()), None)
        if not t:
            continue
        for c in get(base + f"1000&tags=comment,story_{t['objectID']}")["hits"]:
            if str(c.get("parent_id")) != t["objectID"]:
                continue
            text = strip(c["comment_text"])
            if free and not re.match(r"\W*seeking freelancers?", text, re.I):
                continue  # people offering work to freelancers only, not freelancers advertising
            yield text[:110], text, f"https://news.ycombinator.com/item?id={c['objectID']}", free


SOURCES = {"Remotive": remotive, "RemoteOK": remoteok, "Jobicy": jobicy, "Arbeitnow (remote)": arbeitnow, "Hacker News": hackernews}


def collect():
    jobs, seen, status = [], set(), {}
    for name, fn in SOURCES.items():
        n = 0
        try:
            for title, text, url, freelance in fn():
                if url in seen:
                    continue
                seen.add(url)
                blob = f"{title} {text}"
                skills = [s for s, rx in SKILLS.items() if re.search(rf"\b(?:{rx})", blob, re.I)]
                in_title = [s for s, rx in SKILLS.items() if re.search(rf"\b(?:{rx})", title, re.I)]
                jobs.append({"title": title.strip(), "url": url, "source": name, "freelance": freelance, "skills": skills, "in_title": in_title})
                n += 1
            status[name] = n
        except Exception as e:  # one broken feed must not stop the report
            status[name] = n
            status[name + " error"] = type(e).__name__
    return jobs, status


def summarise(jobs, status):
    demand = sorted(({"skill": s, "jobs": sum(s in j["skills"] for j in jobs)} for s in SKILLS), key=lambda d: -d["jobs"])
    for d in demand:
        d["share"] = round(100 * d["jobs"] / len(jobs), 1) if jobs else 0
    built = {p.name for p in (ROOT / "projects").glob("*") if p.is_dir()}
    ideas = []  # one unbuilt idea per skill, in order of demand, then second ideas
    for rnd in range(2):
        for d in demand:
            left = [(slug, t) for slug, t in IDEAS[d["skill"]] if slug not in built]
            if len(left) > rnd and d["jobs"]:
                ideas.append({"slug": left[rnd][0], "idea": left[rnd][1], "skill": d["skill"], "jobs": d["jobs"]})
    return {"date": dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%d %H:%M UTC"), "listings": len(jobs), "sources": status,
            "demand": demand, "ideas": ideas[:4]}


if __name__ == "__main__":
    jobs, status = collect()
    if not jobs:
        sys.exit(f"No listings from any source: {status}")
    out = summarise(jobs, status)
    (ROOT / "data").mkdir(exist_ok=True)
    (ROOT / "data" / "market.json").write_text(json.dumps(out, indent=1), encoding="utf-8")
    print(json.dumps(out, indent=1))
