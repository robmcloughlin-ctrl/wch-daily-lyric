# West Coast Hearts: daily lyric

Posts one lyric card to Instagram (@westcoasthearts_band) every morning between 9 and about 9:45 am Pacific.

- `cards/`: 365 lyric cards (1080×1350), alternating ivory and navy.
- `scripts/brand.mjs` + `fonts/`: the heart logo, lettering, colours and sea lines, shared by the cards, Reels and Stories. Change the look here.
- `scripts/lyric_cards.mjs`: redraws the still cards from `posts.json` (`npm install --no-save playwright@1`, then `node scripts/lyric_cards.mjs cards`, or add a first and last day to redraw a few).
- `posts.json`: the caption for each card, in posting order.
- `config.json`: the start date, posting hour, and a pause switch.
- `scripts/post.py`: posts today's card.
- `.github/workflows/daily-lyric.yml`: runs each morning. It posts once, at a random time up to `jitter_minutes` (40) after 9 am Pacific, so posts don't land on the same minute every day. A marker on the `state` branch tells later runs the post is up, so they stop without calling Instagram.

## Everyday controls
- **Pause:** set `"paused": true` in `config.json`.
- **Skip or swap a line:** edit that day's entry in `posts.json`, then redraw its card (`node scripts/lyric_cards.mjs cards 40 40` for day 40).
- **Test without posting:** Actions → Daily lyric → Run workflow, with "Test only" ticked.
- If a post fails, an issue opens in this repository, and GitHub emails you about it.

After 365 days the cards start again from day 1.

## Daily rotation
One piece of content goes out each morning, rotating through `"rotation"` in `config.json`: a **Reel**, then the **horoscope Stories**, then a **still lyric card**. Lyrics keep their order through `posts.json`; on horoscope days the next lyric waits a day. Run `python3 scripts/schedule.py --week` to see the next ten days.

**Reels:** the lyric card animated with the sea lines from the home page, set to about 10 to 15 seconds of the song around that line. The clips are in `clips/` (one per lyric day, cut from Rob's recordings, sometimes a demo or alternate mix). `clips/index.json` lists the song file and timing for each. Every lyric has a clip; if one is ever missing, that day goes out as the still card. Turn Reels off with `"reels": false`. To preview any day without posting: Actions, then Reel test, then Run workflow with the day number.

## Horoscope Stories
On horoscope days the run posts `stories_per_day` (3) of the 12 sign cards as Instagram Stories, a few minutes apart (`story_gap_minutes`), rotating so every sign comes round every four horoscope days. Posting all 12 in a burst looked like bot activity to Meta. Each sign gets the same line as westcoasthearts.com/horoscope that day, because the lines are picked by the site's own code (`scripts/horoscope_cards.mjs`) and posted by `scripts/post_stories.py`. Today's images live on the `stories` branch, which is replaced each day.

- **Pause just the Stories:** set `"stories_paused": true` in `config.json`.
- They started on the date in `"stories_start_date"`.

## Secrets (Settings → Secrets and variables → Actions)
- `IG_TOKEN`: the system-user access token from the Meta app "WCH Daily Lyric" (Instagram API with Unified login, owned by the Inner Noise Records business portfolio). It never expires, so there's nothing to renew. If it ever stops working, generate a new one under Use cases → Instagram API → API setup with Unified login → Generate token.
- `IG_USER_ID` (optional): defaults to 17841455416450834 (@westcoasthearts_band) in the workflow.
