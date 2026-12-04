#!/usr/bin/env python3
"""《記得你的光》專區產生器。

資料在 tools/remember_your_light.json（每一集一筆、下一集的日期 next_episode）。改完資料後，在網站根目錄執行：

    python3 tools/remember_your_light.py
    python3 tools/i18n/build.py

會產生／更新：
  - remember-your-light.html（專區頁：最新一集、所有的故事、下一集）
  - remember-your-light/epNN.html（每一集已上線的集數一頁：影片、中英字幕、這一集的問題、訂閱按鈕）
  - index.html 裡 <!-- ryl-home --> 標記之間的「最新一集」小區塊
  - tools/i18n/en/remember-your-light*.json（英文翻譯表，由資料直接產生）

集數的 status：published（已上線，要有 youtube、subtitles）、upcoming（下一集，卡片顯示上線日期）、drawing（製作中）。
"""
import html, json, os, re

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
os.chdir(ROOT)
DATA = json.load(open('tools/remember_your_light.json', encoding='utf-8'))
BASE = 'https://frequency-civilization.com/'
SECTION = 'remember-your-light.html'
SUBDIR = 'remember-your-light'
EN_DIR = 'tools/i18n/en'

# 頁面上的固定文字（繁中, 英文）
UI = {
    'name': ('記得你的光', 'Remember Your Light'),
    'intro1': ('坐下來，讓故事陪你一會兒。', 'Sit down, and let a story keep you company for a while.'),
    'intro2': ('每一集都很短，像睡前為你留著的一盞小燈。', 'Each episode is short, like a little lamp left on for you at bedtime.'),
    'intro3': ('看完有個小問題想留給你，慢慢想就好。', "At the end, there's a small question for you. Take your time with it."),
    'ai': ('故事與插畫以 AI 協作', 'Story and illustrations co-created with AI'),
    'latest': ('最新一集', 'Latest episode'),
    'released': ('上線', 'Released'),
    'ask': ('有個小問題，想留給你', 'A small question, left for you'),
    'yt_sub': ('訂閱 YouTube，下集見', 'Subscribe on YouTube, see you next episode'),
    'nl_sub': ('每月寄一封信給你', 'A letter to you, once a month'),
    'read': ('慢慢讀這一集', 'Read this episode slowly'),
    'all': ('所有的故事', 'All the stories'),
    'all_sub': ('我們會一集一集，慢慢放在這裡', "We'll add them here, one episode at a time"),
    'out': ('上線', 'Out'),
    'next': ('下一集：', 'Next episode: '),
    'next_sub': ('燈會一直留著，等你回來。', 'The lamp will stay on, waiting for you to come back.'),
    'home_k': ('記得你的光・最新一集', 'Remember Your Light · Latest episode'),
    'home_p': ('一個短短的故事，留給你一個可以慢慢想的小問題。', 'A short story that leaves you a small question to think over slowly.'),
    'play': ('播放：', 'Play: '),
    'home': ('回到首頁', 'Back to home'),
    'site': ('頻率文明 Frequency Civilization', 'Frequency Civilization'),
}

TABLE = {}      # 專區頁＋首頁區塊的英文翻譯（繁中原文 → 英文）
EP_TABLES = {}  # 每一集頁面的英文翻譯


def esc(s):
    return html.escape(s, quote=True)


def t(key, table=None):
    zh, en = UI[key]
    (TABLE if table is None else table)[zh] = en
    return esc(zh)


def pair(zh, en, table=None):
    (TABLE if table is None else table)[zh] = en
    return esc(zh)


def no_label(n):
    return f'第 {n} 集', f'Episode {n}'


def published():
    return [e for e in DATA['episodes'] if e.get('status') == 'published']


def head(title_zh, title_en, desc_zh, desc_en, path, og_image, up, extra_css, table):
    table[title_zh] = title_en
    table[desc_zh] = desc_en
    return f'''<!DOCTYPE html>
<html lang="zh-Hant">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>{esc(title_zh)}</title>
<meta name="description" content="{esc(desc_zh)}">
<link rel="canonical" href="{BASE}{path}">
<link rel="icon" href="/favicon.ico" sizes="48x48">
<link rel="icon" type="image/png" sizes="192x192" href="/assets/favicon-192.png">
<link rel="apple-touch-icon" href="/assets/apple-touch-icon.png">
<meta property="og:title" content="{esc(title_zh)}">
<meta property="og:description" content="{esc(desc_zh)}">
<meta property="og:image" content="{BASE}{og_image}">
<meta property="og:url" content="{BASE}{path}">
<meta property="og:type" content="website">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Noto+Sans+TC:wght@300;400;500;700&family=Noto+Serif+TC:wght@300;500;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="{up}style.css?v=20261111b">
<style>
{extra_css}
</style>
<script async src="https://www.googletagmanager.com/gtag/js?id=G-JELLSF706B"></script>
<script>window.dataLayer=window.dataLayer||[];function gtag(){{dataLayer.push(arguments)}}gtag('js',new Date());gtag('config','G-JELLSF706B');</script>
</head>
<body class="ryl">

<nav>
  <div class="nav-in">
    <a class="logo" href="{up}index.html">頻率文明 FREQUENCY CIVILIZATION</a>
    <div class="nav-links"></div>
  </div>
</nav>
'''


def yt(ep, up, table, poster_key='poster', cls='yt-frame'):
    nz, ne = no_label(ep['no'])
    label_zh = f"{UI['play'][0]}{UI['name'][0]} {nz} {ep['title']['zh']}"
    label_en = f"{UI['play'][1]}{UI['name'][1]}, {ne}, {ep['title']['en']}"
    table[label_zh] = label_en
    return (f'<div class="{cls}"><button class="yt-lite" data-id="{esc(ep["youtube"])}" aria-label="{esc(label_zh)}">'
            f'<img src="{up}{esc(ep[poster_key])}" alt="" loading="lazy"><span class="play" aria-hidden="true"></span></button></div>')


def ask(q):
    """專區頁的問題框（每一集的頁面另外寫在 ep_page）。"""
    return (f'<div class="ryl-ask"><small>{t("ask")}</small><p>{pair(q["zh"], q["en"])}</p>'
            + (f'<figcaption>{pair(q["by"]["zh"], q["by"]["en"])}</figcaption>' if q.get('by') else '') + '</div>')


def buttons(nl_href, table, read_href=None):
    url = DATA['youtube_channel'] + '?sub_confirmation=1'
    out = (f'<div class="ryl-btns"><a class="btn solid" href="{esc(url)}" target="_blank" rel="noopener">{t("yt_sub", table)}</a>'
           f'<a class="btn" href="{nl_href}">{t("nl_sub", table)}</a>')
    if read_href:
        out += f'<a class="btn" href="{read_href}">{t("read", table)}</a>'
    return out + '</div>'


def next_box(table):
    nx = DATA['next_episode']
    zh, en = UI['next'][0] + nx['zh'], UI['next'][1] + nx['en']
    return f'<div class="ryl-next"><b>{pair(zh, en, table)}</b><span>{t("next_sub", table)}</span></div>'


def footer_from_index():
    src = open('index.html', encoding='utf-8').read()
    m = re.search(r'<footer id="contact">.*?</footer>', src, re.S)
    return m.group(0).replace('<div class="newsletter">', '<div class="newsletter" id="newsletter">', 1)


def footer_from_blog(up):
    src = open('blog/metacognition.html', encoding='utf-8').read()
    m = re.search(r'<footer id="contact">.*?</footer>', src, re.S)
    return m.group(0).replace('href="../', f'href="{up}')


# 整個專區不用深色底：問題框、下一集框是淺米金底加細金框；播放鍵是米白底金色三角形
SHARED_CSS = '''.wrap.page-head{padding-top:150px}
@media(max-width:960px){.wrap.page-head{padding-top:140px}}
.ryl{--soft:#f4ecdb;--soft-line:rgba(160,124,62,.35)}
.ryl .yt-frame,.ryl .yt-lite,.ryl .ryl-player{background:#e9e3d6}
.ryl .yt-lite .play{background:rgba(250,247,240,.92);border:1.5px solid var(--gold);box-shadow:0 8px 30px rgba(43,38,32,.18)}
.ryl .yt-lite .play::after{left:29px;top:22.5px;border-left:22px solid var(--gold)}
.ryl .yt-lite:hover .play{background:#fffdf8}
.ryl-ask{background:var(--soft);border:1px solid var(--soft-line);border-radius:14px;padding:20px 22px;margin:20px 0}
.ryl-ask small{display:block;margin-bottom:6px;font-size:12px;letter-spacing:.2em;color:var(--gold)}
.ryl-ask p{margin:0;font-family:'Noto Serif TC',serif;font-weight:500;font-size:22px;line-height:1.6;color:var(--text)}
.ryl-ask p.en{margin-top:2px;font-family:'Noto Sans TC',sans-serif;font-weight:300;font-size:14px;color:var(--muted)}
.ryl-ask figcaption{margin-top:8px;font-size:12px;letter-spacing:.1em;color:var(--muted)}
.ryl-btns{display:flex;flex-wrap:wrap;gap:10px;margin-top:18px}
.ryl-btns .btn{padding:10px 20px;border-radius:99px;border:1px solid var(--gold);color:var(--gold-soft);font-size:14.5px;letter-spacing:.08em;background:transparent}
.ryl-btns .btn.solid{background:var(--gold);border-color:var(--gold);color:#fff}
.ryl-btns .btn:hover{background:var(--gold-soft);border-color:var(--gold-soft);color:#fff}
.ryl-next{background:var(--soft);border:1px solid var(--soft-line);border-radius:16px;padding:26px 24px;text-align:center}
.ryl-next b{display:block;margin-bottom:4px;font-family:'Noto Serif TC',serif;font-weight:700;font-size:22px;letter-spacing:.06em;color:var(--gold-soft)}
.ryl-next span{font-size:15px;color:var(--muted)}
html[lang=en] .ryl-btns .btn,html[lang=en] .ryl-ask small,html[lang=en] .ryl-next b{letter-spacing:.02em}'''

SECTION_CSS = SHARED_CSS + '''
.ryl-hero{text-align:center;padding-bottom:20px}
.ryl-hero h1{font-family:'Noto Serif TC',serif;font-weight:700;font-size:clamp(34px,7vw,54px);line-height:1.4;letter-spacing:.06em;color:var(--text);margin:10px 0 14px}
.ryl-hero .lead{max-width:30em;margin:0 auto;text-wrap:balance;font-size:17px;line-height:1.9;color:var(--muted)}
.ryl-hero .lead1{display:block;margin-bottom:10px;font-family:'Noto Serif TC',serif;font-weight:500;font-size:21px;color:var(--text)}
.ryl-hero .ai{margin-top:14px;font-size:12.5px;letter-spacing:.08em;color:var(--muted)}
section.ryl-sec{padding:36px 0;border-top:none}
.ryl-sec-h{display:flex;flex-wrap:wrap;align-items:baseline;justify-content:space-between;gap:4px 12px;border-bottom:1px solid var(--line);padding-bottom:10px;margin-bottom:22px}
.ryl-sec-h h2{font-family:'Noto Serif TC',serif;font-weight:700;font-size:22px;letter-spacing:.04em;margin:0;color:var(--text)}
.ryl-sec-h span{font-size:13px;color:var(--muted)}
.ryl-latest{display:grid;grid-template-columns:minmax(0,340px) minmax(0,1fr);gap:36px;align-items:center}
.ryl-player{position:relative;width:100%;aspect-ratio:4/5;border-radius:14px;overflow:hidden;box-shadow:0 12px 44px rgba(43,38,32,.18)}
.ryl-player iframe{position:absolute;inset:0;width:100%;height:100%;border:0}
.ryl-latest:has(.ryl-player iframe){grid-template-columns:1fr}
.ryl-player:has(iframe){aspect-ratio:16/9;max-width:880px;margin:0 auto}
.ryl-latest .no{font-size:13px;letter-spacing:.2em;color:var(--gold)}
.ryl-latest .tt{font-family:'Noto Serif TC',serif;font-weight:700;font-size:clamp(26px,5vw,34px);line-height:1.5;margin:4px 0 12px;color:var(--text)}
.ryl-latest p.blurb{font-size:16px;line-height:1.9;color:var(--text);margin:0}
.ryl-latest .quote{margin:18px 0;padding-left:14px;border-left:3px solid var(--gold);font-family:'Noto Serif TC',serif;font-weight:500;font-size:19px;line-height:1.9;color:var(--text)}
.ryl-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:20px}
.ryl-card{display:block;background:var(--card);border:1px solid var(--card-border);border-radius:14px;overflow:hidden;box-shadow:var(--shadow);color:var(--text);transition:.4s}
a.ryl-card:hover{border-color:var(--line);transform:translateY(-3px);box-shadow:0 14px 48px rgba(160,124,62,.13)}
.ryl-card .im{display:grid;place-items:center;aspect-ratio:4/5;background:#e9e3d6;font-size:14px;line-height:1.9;color:var(--muted);text-align:center}
.ryl-card .im img{display:block;width:100%;height:100%;object-fit:cover}
.ryl-card.soon .im{background:repeating-linear-gradient(135deg,#efe9dc 0 14px,#e9e3d6 14px 28px)}
.ryl-card .tx{padding:12px 14px 16px}
.ryl-card .tx b{display:block;font-family:'Noto Serif TC',serif;font-weight:700;font-size:17px;line-height:1.6}
.ryl-card .tx span{font-size:13px;color:var(--muted)}
html[lang=en] .ryl-latest .no{letter-spacing:.06em}
@media(max-width:720px){.ryl-latest{grid-template-columns:1fr;gap:22px}.ryl-player{max-width:340px;margin:0 auto}}
@media(max-width:600px){.ryl-grid{grid-template-columns:1fr 1fr;gap:14px}.ryl-card .tx{padding:10px 12px 14px}.ryl-card .tx b{font-size:15.5px}}'''

EP_CSS = SHARED_CSS + '''
.article .adate{margin-bottom:36px}
.article h1 .no{display:block;font-family:'Noto Sans TC',sans-serif;font-weight:400;font-size:13px;letter-spacing:.2em;color:var(--gold);margin-bottom:4px}
.article .sec-kicker a{color:inherit}
.ryl-subs{list-style:none;margin:48px 0 0;padding:0}
.ryl-subs li{padding:14px 0;border-top:1px solid var(--line)}
.ryl-subs li:last-child{border-bottom:1px solid var(--line)}
.ryl-subs .zh{display:block;font-family:'Noto Serif TC',serif;font-weight:300;font-size:17px;line-height:1.95;letter-spacing:.06em;color:var(--text)}
.ryl-subs .en{display:block;margin-top:2px;font-size:14px;line-height:1.8;letter-spacing:.02em;color:var(--muted)}
html[lang=en] .ryl-subs .zh,html[lang=en] .ryl-ask .zh{display:none}
html[lang=en] .ryl-subs .en{margin-top:0;font-size:16.5px;color:#453f35}
html[lang=en] .ryl-ask p.en{margin-top:0;font-family:'Noto Serif TC',serif;font-weight:500;font-size:22px;color:var(--text)}
.ryl-ep-ask{margin-top:44px}
.ryl-ep-next{margin-top:36px}
.article .bl-nav{display:flex;flex-wrap:wrap;gap:12px;justify-content:center;margin:56px 0 8px}
.article .bl-nav .btn{flex:1 1 150px;max-width:260px;min-height:46px;padding-left:14px;padding-right:14px;text-align:center;letter-spacing:.12em}
#nlb-h{scroll-margin-top:110px!important}
.article .yt-lite .play{top:76%}'''


def section_page():
    tb = TABLE
    pub = published()
    latest = pub[-1]
    nz, ne = no_label(latest['no'])
    name = UI['name']
    out = head(f'{name[0]}｜{UI["site"][0]}', f'{name[1]} | {UI["site"][1]}',
               UI['intro1'][0] + UI['intro2'][0], UI['intro1'][1] + ' ' + UI['intro2'][1],
               SECTION, 'assets/remember-your-light/og-remember-your-light.jpg', '', SECTION_CSS, tb)
    rel = latest.get('released', '')
    rel_html = f'<span>{pair(rel + " " + UI["released"][0], UI["released"][1] + " " + rel)}</span>' if rel else ''
    q = latest.get('question')
    quote = latest.get('quote')
    quote_html = ''
    if quote:
        for z, n in zip(quote['zh'], quote['en']):
            TABLE[z] = n
        quote_html = '<p class="quote">' + '<br>'.join(esc(z) for z in quote['zh']) + '</p>'
    out += f'''
<div class="wrap page-head ryl-hero">
  <div class="sec-kicker">REMEMBER YOUR LIGHT</div>
  <h1>{t('name')}</h1>
  <p class="lead"><span class="lead1">{t('intro1')}</span>{t('intro2')}<br>{t('intro3')}</p>
  <p class="ai">{t('ai')}</p>
</div>

<section class="ryl-sec">
  <div class="wrap">
    <div class="ryl-sec-h"><h2>{t('latest')}</h2>{rel_html}</div>
    <div class="ryl-latest">
      {yt(latest, '', tb, 'poster_portrait', 'ryl-player')}
      <div>
        <div class="no">{pair(nz, ne)}</div>
        <div class="tt">{pair(latest['title']['zh'], latest['title']['en'])}</div>
        <p class="blurb">{pair(latest['line']['zh'], latest['line']['en'])}</p>
        {quote_html}
        {ask(q) if q else ''}
        {buttons('#newsletter', tb, f'{SUBDIR}/{latest["slug"]}.html')}
      </div>
    </div>
  </div>
</section>

<section class="ryl-sec">
  <div class="wrap">
    <div class="ryl-sec-h"><h2>{t('all')}</h2><span>{t('all_sub')}</span></div>
    <div class="ryl-grid">
'''
    nx = DATA['next_episode']
    for e in DATA['episodes']:
        z, n = no_label(e['no'])
        line = pair(e['card_line']['zh'], e['card_line']['en'])
        if e.get('status') == 'published':
            ttl = f'{z}｜{e["title"]["zh"]}'
            TABLE[ttl] = f'{n} | {e["title"]["en"]}'
            out += (f'      <a class="ryl-card" href="{SUBDIR}/{e["slug"]}.html"><div class="im"><img src="{esc(e["cover"])}" alt="" loading="lazy" width="720" height="900"></div>'
                    f'<div class="tx"><b>{esc(ttl)}</b><span>{line}</span></div></a>\n')
        else:
            pairs = [(z, n)]
            if e.get('status') == 'upcoming':
                pairs.append((nx['zh'] + UI['out'][0], UI['out'][1] + ' ' + nx['en']))
            im = '<br>'.join(pair(a, b) for a, b in pairs)
            out += f'      <div class="ryl-card soon"><div class="im">{im}</div><div class="tx"><b>{esc(z)}</b><span>{line}</span></div></div>\n'
    out += f'''    </div>
  </div>
</section>

<section class="ryl-sec">
  <div class="wrap">
    {next_box(tb)}
  </div>
</section>

{footer_from_index()}

<script src="fc.js?v=20261022a"></script>
<script src="main.js?v=20261024a"></script>
</body>
</html>
'''
    open(SECTION, 'w', encoding='utf-8').write(out)


def ep_page(e):
    tb = {}
    up = '../'
    z, n = no_label(e['no'])
    name = UI['name']
    path = f'{SUBDIR}/{e["slug"]}.html'
    title_zh = f'{z}　{e["title"]["zh"]}｜{name[0]}'
    title_en = f'{n}: {e["title"]["en"]} | {name[1]}'
    out = head(title_zh, title_en, e['line']['zh'], e['line']['en'], path,
               'assets/remember-your-light/og-remember-your-light.jpg', up, EP_CSS, tb)
    subs = []
    for s in e['subtitles']:
        for line in s['zh']:
            tb[line] = ''          # 英文版只顯示英文那一行
        zh = '<br>'.join(esc(x) for x in s['zh'])
        en = '<br>'.join(esc(x) for x in s['en'])
        subs.append(f'      <li><span class="zh">{zh}</span><span class="en">{en}</span></li>')
    q = e.get('question')
    q_html = ''
    if q:
        tb[q['zh']] = ''
        q_html = (f'<figure class="ryl-ask ryl-ep-ask"><small>{t("ask", tb)}</small>'
                  f'<blockquote><p class="zh">{esc(q["zh"])}</p><p class="en">{esc(q["en"])}</p></blockquote>'
                  + (f'<figcaption>{pair(q["by"]["zh"], q["by"]["en"], tb)}</figcaption>' if q.get('by') else '') + '</figure>')
    out += f'''
<div class="wrap page-head">
  <div class="article">
    <div class="sec-kicker"><a href="{up}{SECTION}">REMEMBER YOUR LIGHT</a></div>
    <h1><span class="no">{pair(z, n, tb)}</span>{pair(e['title']['zh'], e['title']['en'], tb)}</h1>
    <div class="adate">{pair(name[0] + '・' + UI['ai'][0], name[1] + ' · ' + UI['ai'][1], tb)}</div>
  </div>
</div>

<section style="padding-top:0;border-top:none">
  <div class="wrap"><div class="article">
    {yt(e, up, tb)}

    <ol class="ryl-subs">
{chr(10).join(subs)}
    </ol>

    {q_html}

    {buttons('#nlb-h', tb)}

    <div class="ryl-ep-next">{next_box(tb)}</div>

    <div class="bl-nav"><a class="btn" href="{up}{SECTION}">{pair('← ' + name[0], '← ' + name[1], tb)}</a><a class="btn" href="{up}index.html">{t('home', tb)}</a></div>
  </div></div>
</section>

{footer_from_blog(up)}

<script src="{up}main.js?v=20261024a"></script>
<script src="{up}assets/blog-subscribe.js?v=20261111a" defer></script>
</body>
</html>
'''
    os.makedirs(SUBDIR, exist_ok=True)
    open(path, 'w', encoding='utf-8').write(out)
    EP_TABLES[e['slug']] = tb


HOME_CSS = '''<style>
section.ryl-home{padding:56px 0}
.ryl-home a.card{display:flex;align-items:center;gap:18px;max-width:640px;margin:0 auto;padding:16px;background:var(--card);border:1px solid var(--line);border-radius:14px;box-shadow:var(--shadow);color:var(--text);transition:.4s}
.ryl-home a.card:hover{transform:translateY(-3px);box-shadow:0 14px 48px rgba(160,124,62,.13)}
.ryl-home img{flex:none;width:88px;height:110px;object-fit:cover;border-radius:8px}
.ryl-home .b{min-width:0}
.ryl-home small{font-size:11.5px;letter-spacing:.2em;color:var(--gold)}
.ryl-home b{display:block;margin:2px 0 2px;font-family:'Noto Serif TC',serif;font-weight:700;font-size:18px;letter-spacing:.06em;line-height:1.6}
.ryl-home span{font-size:13.5px;line-height:1.8;color:var(--muted)}
html[lang=en] .ryl-home small,html[lang=en] .ryl-home b{letter-spacing:.03em}
@media(max-width:480px){.ryl-home img{width:64px;height:80px}.ryl-home a.card{gap:14px}}
</style>'''


def home_block():
    latest = published()[-1]
    block = f'''<!-- ryl-home -->
<section id="ryl-home" class="ryl-home">
  {HOME_CSS}
  <div class="wrap">
    <a class="card" href="{SECTION}">
      <img src="{esc(latest['poster_portrait'])}" alt="" loading="lazy" width="720" height="900">
      <div class="b"><small>{t('home_k')}</small><b>{pair(latest['title']['zh'], latest['title']['en'])}</b><span>{t('home_p')}</span></div>
    </a>
  </div>
</section>
<!-- /ryl-home -->'''
    src = open('index.html', encoding='utf-8').read()
    if '<!-- ryl-home -->' in src:
        src = re.sub(r'<!-- ryl-home -->.*?<!-- /ryl-home -->', lambda m: block, src, count=1, flags=re.S)
    else:
        anchor = '<!-- 7＋8. 參與：活動＋支持與合作 -->'
        if anchor not in src:
            raise SystemExit('index.html: 找不到放首頁區塊的位置')
        src = src.replace(anchor, block + '\n\n' + anchor, 1)
    open('index.html', 'w', encoding='utf-8').write(src)


def write_tables():
    def dump(name, table):
        path = os.path.join(EN_DIR, name)
        json.dump(dict(sorted(table.items())), open(path, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
        open(path, 'a').write('\n')
    dump('remember-your-light.json', TABLE)
    for slug, tb in EP_TABLES.items():
        dump(f'remember-your-light_{slug}.json', tb)


def main():
    for e in published():
        ep_page(e)
    section_page()
    home_block()
    write_tables()
    print(f'remember-your-light: {len(published())} published, next = {DATA["next_episode"]["zh"]}')


if __name__ == '__main__':
    main()
