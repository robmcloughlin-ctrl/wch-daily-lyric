"""Post a one-off announcement (single image, carousel or Reel) to Instagram.

Usage: python scripts/post_announcement.py announcements/<name>
Reads <dir>/post.json: {"id", "publish", "images": [...], "caption",
or "video": "file.mp4" in place of "images" for a Reel (optional
"thumb_offset_ms" picks its cover frame), and
optional "post_at" (ISO time with offset) and "jitter_minutes"}.
With "publish": false it prepares the post on Instagram but doesn't publish it
(only when the folder was just pushed; scheduled runs skip it).
With "post_at", it waits until that time; scheduled runs then post it, a few
random minutes after the hour, so posts don't land on the dot.
Writes a marker to STATE_DIR so the same announcement is never posted twice.
"""
import json, os, random, sys, time, urllib.parse, urllib.request
from datetime import datetime, timezone

API = "https://graph.facebook.com/v23.0"
TOKEN = os.environ["IG_TOKEN"]
USER = os.environ["IG_USER_ID"]
REPO = os.environ["GITHUB_REPOSITORY"]
SHA = os.environ.get("GITHUB_SHA", "main")
STATE = os.environ.get("STATE_DIR", "st")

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

def wait_ready(cid, tries=40):
    for _ in range(tries):
        s = call("GET", cid, fields="status_code").get("status_code")
        if s == "FINISHED": return
        if s == "ERROR": sys.exit(f"Instagram could not process {cid}.")
        time.sleep(3)
    sys.exit("Instagram took too long to process the post.")

folder = sys.argv[1]
post = json.load(open(os.path.join(folder, "post.json")))
publish = bool(post.get("publish"))
marker = os.path.join(STATE, f"announced-{post['id']}")
if os.path.exists(marker):
    print(f"Already posted: {open(marker).read().strip()}"); sys.exit(0)
scheduled = os.environ.get("EVENT") == "schedule"
if scheduled and not publish:
    print("Not switched on yet (publish: false); skipping."); sys.exit(0)
if post.get("post_at"):
    due = datetime.fromisoformat(post["post_at"])
    if publish and datetime.now(timezone.utc) < due:
        print(f"Scheduled for {post['post_at']}; not yet."); sys.exit(0)
    if publish and scheduled and post.get("jitter_minutes"):
        w = random.randint(0, post["jitter_minutes"] * 60)
        print(f"Waiting {w // 60} min before posting."); time.sleep(w)

# Pin image URLs to this exact commit so Instagram fetches the right files.
urls = [f"https://raw.githubusercontent.com/{REPO}/{SHA}/{folder}/{img}" for img in post.get("images", [])]
if post.get("video"):
    extra = {"thumb_offset": post["thumb_offset_ms"]} if post.get("thumb_offset_ms") else {}
    cid = call("POST", f"{USER}/media", media_type="REELS", share_to_feed="true", caption=post["caption"],
               video_url=f"https://raw.githubusercontent.com/{REPO}/{SHA}/{folder}/{post['video']}", **extra)["id"]
elif len(urls) == 1:
    cid = call("POST", f"{USER}/media", image_url=urls[0], caption=post["caption"])["id"]
else:
    kids = []
    for u in urls:
        k = call("POST", f"{USER}/media", image_url=u, is_carousel_item="true")["id"]
        wait_ready(k); kids.append(k)
    cid = call("POST", f"{USER}/media", media_type="CAROUSEL",
               children=",".join(kids), caption=post["caption"])["id"]
wait_ready(cid, 100 if post.get("video") else 40)  # videos can take a few minutes

what = "Reel" if post.get("video") else f"{len(urls)}-image post"
if not publish:
    print(f"Test only: {what} prepared on Instagram, not published.")
    sys.exit(0)
media = call("POST", f"{USER}/media_publish", creation_id=cid)["id"]
link = call("GET", media, fields="permalink").get("permalink", "")
print(f"Posted to Instagram: {link} (media id {media})")
os.makedirs(STATE, exist_ok=True)
open(marker, "w").write(f"{link} {media}\n")
