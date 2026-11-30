"""Post a few of today's lyric-horoscope cards to Instagram Stories.

All 12 cards are rendered, but only `stories_per_day` of them (config.json)
go up, a few minutes apart, so the account doesn't fire off a burst of
Stories. The signs rotate, so every sign gets its turn every few horoscope days.

The cards are rendered by horoscope_cards.mjs and published on the
`stories` branch so Instagram can fetch them. A marker file on that
branch (posted-<date>) stops a second run from posting them twice.
Needs IG_TOKEN and IG_USER_ID.

Usage: python scripts/post_stories.py CARDS_DIR
"""
import json, os, random, sys, time, urllib.parse, urllib.request
from datetime import date as Date

API = "https://graph.facebook.com/v23.0"
TOKEN = os.environ["IG_TOKEN"]
USER = os.environ["IG_USER_ID"]
REPO = os.environ["GITHUB_REPOSITORY"]
DRY = os.environ.get("DRY_RUN") == "true"

def call(method, path, **params):
    params["access_token"] = TOKEN
    data = urllib.parse.urlencode(params).encode()
    url = f"{API}/{path}"
    req = urllib.request.Request(url + ("" if method == "POST" else "?" + data.decode()),
                                 data=data if method == "POST" else None, method=method)
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            return json.load(r)
    except urllib.error.HTTPError as e:
        body = e.read().decode(errors="replace").replace(TOKEN, "***")
        sys.exit(f"Instagram API error on {path}: {e.code} {body}")

cards_dir = sys.argv[1]
index = json.load(open(next(os.path.join(cards_dir, f) for f in os.listdir(cards_dir) if f.endswith(".json"))))
date = index[0]["date"]

if os.path.exists(os.path.join(cards_dir, f"posted-{date}")) and not DRY:
    print(f"Horoscope Stories for {date} are already up; nothing to do."); sys.exit(0)

cfg = json.load(open("config.json"))
per_day = max(1, min(12, cfg.get("stories_per_day", 3)))
gap_lo, gap_hi = cfg.get("story_gap_minutes", [3, 8])
# Horoscope days fall every third day, so ordinal // 3 counts them one by one.
k = Date.fromisoformat(date).toordinal() // 3
todays = [index[(k * per_day + j) % len(index)] for j in range(per_day)]
todays.sort(key=lambda c: c["n"])   # keep sign order
print("Today's signs: " + ", ".join(c["sign"] for c in todays))

jitter = cfg.get("jitter_minutes", 0)
if jitter and not DRY and os.environ.get("FORCE") != "true":
    wait_s = random.randint(0, jitter * 60)
    print(f"Waiting {wait_s // 60} min before the first Story.")
    time.sleep(wait_s)

posted = 0
for card in todays:
    url = f"https://raw.githubusercontent.com/{REPO}/stories/{card['file']}"
    cid = call("POST", f"{USER}/media", media_type="STORIES", image_url=url)["id"]
    for _ in range(30):
        status = call("GET", cid, fields="status_code").get("status_code")
        if status == "FINISHED": break
        if status == "ERROR": sys.exit(f"Instagram could not process {card['file']}.")
        time.sleep(2)
    else:
        sys.exit(f"Instagram took too long to process {card['file']}.")
    if DRY:
        print(f"Dry run: {card['sign']} Story prepared, not published.")
        continue
    call("POST", f"{USER}/media_publish", creation_id=cid)
    posted += 1
    print(f"Posted {card['sign']}: {card['line']}")
    if posted < len(todays):
        time.sleep(random.randint(gap_lo * 60, gap_hi * 60))  # space them out

if not DRY:
    open(os.path.join(cards_dir, f"posted-{date}"), "w").write(f"{posted}\n")
print(f"Dry run complete: {len(todays)} Stories prepared. Everything is connected." if DRY else f"Posted {posted} horoscope Stories for {date}.")
