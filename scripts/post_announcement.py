"""Post a one-off announcement (single image or carousel) to Instagram.

Usage: python scripts/post_announcement.py announcements/<name>
Reads <dir>/post.json: {"id", "publish", "images": [...], "caption"}.
With "publish": false it prepares the post on Instagram but doesn't publish it.
Writes a marker to STATE_DIR so the same announcement is never posted twice.
"""
import json, os, sys, time, urllib.parse, urllib.request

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

def wait_ready(cid):
    for _ in range(40):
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

# Pin image URLs to this exact commit so Instagram fetches the right files.
urls = [f"https://raw.githubusercontent.com/{REPO}/{SHA}/{folder}/{img}" for img in post["images"]]
if len(urls) == 1:
    cid = call("POST", f"{USER}/media", image_url=urls[0], caption=post["caption"])["id"]
else:
    kids = []
    for u in urls:
        k = call("POST", f"{USER}/media", image_url=u, is_carousel_item="true")["id"]
        wait_ready(k); kids.append(k)
    cid = call("POST", f"{USER}/media", media_type="CAROUSEL",
               children=",".join(kids), caption=post["caption"])["id"]
wait_ready(cid)

if not publish:
    print(f"Test only: {len(urls)}-image post prepared on Instagram, not published.")
    sys.exit(0)
media = call("POST", f"{USER}/media_publish", creation_id=cid)["id"]
link = call("GET", media, fields="permalink").get("permalink", "")
print(f"Posted to Instagram: {link} (media id {media})")
os.makedirs(STATE, exist_ok=True)
open(marker, "w").write(f"{link} {media}\n")
