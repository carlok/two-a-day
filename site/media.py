"""Makes the moving pictures of the page from the app itself. Needs playwright (with Chrome) and ffmpeg with SVT-AV1.

    python3 media.py            # everything, about fifteen minutes
    python3 media.py hero gear  # only some: hero gear sheet cards phone og icon
"""
import base64, functools, http.server, io, os, re, shutil, subprocess, sys, tempfile, threading
from PIL import Image
from playwright.sync_api import sync_playwright

HERE = os.path.dirname(os.path.abspath(__file__)); WEB = os.path.join(HERE, '../app/src/main/assets/web'); OUT = os.path.join(HERE, 'media')
AM, PM = '#ffb938', '#3b2170'
HERO = {'am': ['kb-swing', 'db-goblet', 'bb-press', 'worlds-greatest'], 'pm': ['stick-around', 'boxing', 'pull-up', 'db-twist']} # the two halves of the first screen
GEAR = {'stick': ['stick-pass', 'stick-overhead', 'stick-kayak'], 'dumbbell': ['db-curl', 'renegade', 'db-twist'], 'kettlebell': ['kb-around', 'kb-goblet', 'kb-windmill'], 'bike': ['bike-easy', 'bike-sprint', 'bike-climb'],
        'bench': ['step-up', 'dips', 'bulgarian'], 'barbell': ['bb-rdl', 'bb-press', 'bb-row'], 'rack': ['chin-up', 'hang-knees', 'scap-pull'], 'none': ['push-up', 'side-lunge', 'bird-dog']}

class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=WEB)); threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{srv.server_address[1]}/'

def film(frames, name, fps, crf):
    """A looping AVIF, and its first picture for browsers that cannot play one and for people who want no motion."""
    with tempfile.TemporaryDirectory() as d:
        for i, f in enumerate(frames): f.save(f'{d}/{i:04}.png')
        subprocess.run(['ffmpeg', '-nostdin', '-y', '-loglevel', 'error', '-framerate', str(fps), '-i', f'{d}/%04d.png', '-vf', 'scale=out_color_matrix=bt709:out_range=full,format=yuv420p10le', '-c:v', 'libsvtav1', '-crf', str(crf), '-preset', '4', '-g', '9999',
                        '-svtav1-params', 'tune=0', '-color_range', 'pc', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'iec61966-2-1', '-loop', '0', f'{OUT}/{name}.avif'], check=True, stderr=subprocess.DEVNULL)
    print(name, len(frames), 'frames', os.path.getsize(f'{OUT}/{name}.avif') // 1024, 'KB', flush=True)

def still(im, name, q=82): im.save(f'{OUT}/{name}.webp', quality=q, method=6)

want = set(sys.argv[1:]) or {'hero', 'gear', 'sheet', 'cards', 'phone', 'og', 'icon'}
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=shutil.which('google-chrome'), args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    look = re.search(r'const LOOK = (\{.*?\n\});', open(f'{WEB}/index.html').read(), re.S).group(1)
    pg = b.new_page(); pg.goto(URL + 'three.LICENSE.txt')
    for f in ('three.min.js', 'moves.js', 'avatar-data.js', 'motion-data.js'): pg.add_script_tag(url=URL + f)
    pg.evaluate('window.AV=AV;window.CLIPS=CLIPS'); pg.add_script_tag(url=URL + 'avatar.js')
    pg.evaluate("l=>{window.LOOK=eval('('+l+')');window.A=Athlete.create(document.createElement('canvas'));A.awake=1;A.palette(LOOK.am);A.size(64,64,1);A.draw(MOVES[0],0,0)}", look); pg.wait_for_timeout(2500)
    SHOT = """([id,t,w,h,bg,pad,shift,turn])=>{const m=id==='cheer'?Athlete.CHEER:BY[id];A.size(w,h,1);A.draw(m,t,turn,pad,shift);const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');if(bg){g.fillStyle=bg;g.fillRect(0,0,w,h)}g.drawImage(A.canvas,0,0);return c.toDataURL('image/png').split(',')[1]}"""
    def shot(id, t, w, h, bg=AM, pad=1.06, shift=0, turn=0, up=1):
        im = Image.open(io.BytesIO(base64.b64decode(pg.evaluate(SHOT, [id, t, int(w * up), int(h * up), bg, pad, shift, turn])))); return im.convert('RGB' if bg else 'RGBA').resize((w, h), Image.LANCZOS) if up != 1 else im.convert('RGB' if bg else 'RGBA')
    dur = lambda id: pg.evaluate("id=>BY[id].d||2.6", id); tell = lambda id: pg.evaluate("id=>{const m=BY[id];return keyTime(m,m.k?(m.tk??1):1)}", id)
    def loop(id, name, w, h, fps, crf, bg=AM, pad=1.06):
        d = dur(id); k = max(1, round(1.6 / d)) if d < 1.3 else 1; n = round(d * k * fps); film([shot(id, d * k * i / n, w, h, bg, pad, up=1.5) for i in range(n)], name, n / d / k, crf); still(shot(id, tell(id), w, h, bg, pad, up=2), name)
    if 'hero' in want:
        for half, ids in HERO.items():
            pg.evaluate('h=>A.palette(LOOK[h])', half)
            for id in ids: loop(id, f'{half}-{id}', 680, 680, 24, 33, bg=AM if half == 'am' else PM, pad=1.1)
        pg.evaluate("A.palette(LOOK.am)")
    if 'gear' in want:
        for ids in GEAR.values():
            for id in ids: loop(id, id, 420, 420, 20, 36)
    if 'sheet' in want: # every move, small, in the order of moves.js
        ids = pg.evaluate("MOVES.map(m=>m.id)"); W, H, N = 200, 168, 12; im = Image.new('RGB', (W * N, H * -(-len(ids) // N)), AM)
        for i, id in enumerate(ids): im.paste(shot(id, tell(id), W, H, pad=1.16, up=2), (i % N * W, i // N * H))
        still(im, 'sheet', 74); print('sheet', len(ids), os.path.getsize(f'{OUT}/sheet.webp') // 1024, 'KB')
    pg.close()
    img = lambda f: 'data:image/webp;base64,' + base64.b64encode(open(f'{OUT}/{f}.webp', 'rb').read()).decode()
    if 'og' in want: # what a link to the page shows in a chat
        pg = b.new_page(viewport={'width': 1200, 'height': 630}); pg.goto(URL + 'three.LICENSE.txt')
        half = lambda bg, ink, side, words, im: f'<div style="position:absolute;inset:0 {"600px 0 0" if side == "l" else "0 0 600px"};background:{bg};color:{ink};overflow:hidden"><div style="position:absolute;left:44px;top:40px;font:700 92px/.9 Barlow Condensed">{words}</div><img src="{img(im)}" style="position:absolute;left:96px;bottom:0;width:408px"></div>'
        pg.set_content(f'<base href="{URL}"><link rel="stylesheet" href="fonts/fonts.css"><body style="margin:0">' + half(AM, '#2b1640', 'l', 'A new workout this morning.', 'am-kb-swing') + half(PM, '#fff', 'r', 'Another one tonight.', 'pm-stick-around'))
        pg.wait_for_timeout(700); pg.screenshot(path=f'{OUT}/og.jpg', quality=86, type='jpeg'); pg.close()
    if 'icon' in want:
        svg = open(f'{OUT}/icon.svg').read()
        for px in (180, 512): pg = b.new_page(viewport={'width': px, 'height': px}); pg.set_content(f'<body style="margin:0">{svg}<style>svg{{display:block;width:{px}px;height:{px}px}}'); pg.screenshot(path=f'{OUT}/icon-{px}.png'); pg.close()
    DAY = "(n)=>{const d=new Date();d.setDate(d.getDate()-n);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}"
    def app(slot, clock=False, **kw): # the app itself, on a small screen, with a week behind it
        c = b.new_context(viewport={'width': 392, 'height': 780}, device_scale_factor=1.5, **kw); pg = c.new_page()
        if clock: pg.clock.install(time='2027-01-08T07:12:00' if slot == 'am' else '2027-01-08T19:40:00')
        pg.goto(URL + 'three.LICENSE.txt')
        pg.evaluate("([slot])=>{const day=" + DAY + ",log={};[[0,'am',1200],[0,'pm',1200],[1,'am',1200],[1,'pm',1180],[2,'pm',1200],[3,'am',1200],[3,'pm',960],[4,'am',1200],[5,'am',1140],[5,'pm',1200],[6,'pm',1200]].forEach(([n,s,sec])=>{if(n===0&&slot==='am')return;const late=n===0&&s==='pm'?1:0;log[day(n)+'-'+s]={d:day(n),s,n:20,sec,moves:['kb-swing','db-goblet','stick-around','pull-up','push-up'],t:Date.now()-n*864e5+late}});localStorage.setItem('two-a-day:v1',JSON.stringify({prefs:{v:2,warm:5,main:15,work:50,rest:10,home:['stick','dumbbell','kettlebell','bench','rack'],t:1},log,S:{slot,date:day(0),list:LIST,parts:LIST.map((i,k)=>k<5?'warmU':PARTS[k%3]),warm:5,i:0,skips:0,on:false,off:[],run:false,phase:'ready',left:0,sec:0}}))}".replace('PARTS[', "['core','hinge','push'][").replace('LIST', str(['stick-around', 'hip-circles', 'boxing', 'dead-hang', 'hinge-drill', 'kb-swing', 'db-bench', 'bird-dog', 'step-up', 'db-curl', 'plank', 'kb-sumo', 'push-up', 'bicycle', 'db-rdl', 'renegade', 'skaters', 'split-squat', 'kb-press', 'dead-bug'])), [slot])
        pg.goto(URL + 'index.html'); return pg
    if 'phone' in want: # the end of a countdown, a few seconds of a move, a skip
        pg = app('am', True); pg.clock.run_for(3000); pg.wait_for_selector('#pic canvas', timeout=90000); pg.clock.run_for(1500)
        pg.click('#start'); pg.clock.run_for(200)
        for _ in range(5): pg.click('#nextb')
        pg.clock.run_for(7000); F = []; fps = 15
        def take(sec):
            for _ in range(round(sec * fps)): pg.clock.run_for(round(1000 / fps)); F.append(Image.open(io.BytesIO(pg.screenshot())).convert('RGB'))
        take(7); still(F[-1], 'phone'); take(1); pg.click('#skip'); take(2.4); pg.click('#run'); take(.6)
        film(F, 'phone', fps, 32); pg.close()
    if 'cards' in want: # the pictures people can share
        for slot, span in (('pm', 'today'), ('am', 'week')):
            pg = app(slot); pg.wait_for_selector('#pic canvas', timeout=90000); pg.wait_for_timeout(1500)
            pg.evaluate("s=>document.querySelector(`[data-slot=${s}]`).click()", slot); pg.click('#menub'); pg.click('[data-share=me]'); pg.wait_for_timeout(500); pg.click(f'[data-span={span}]'); pg.wait_for_timeout(300)
            if span == 'today': pg.click('[data-span=pose]'); pg.wait_for_timeout(300)
            im = Image.open(io.BytesIO(base64.b64decode(pg.evaluate("document.getElementById('card').toDataURL('image/png').split(',')[1]")))).convert('RGB').resize((720, 900), Image.LANCZOS); still(im, 'card-' + span); pg.close()
    b.close()
