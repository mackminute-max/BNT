#!/usr/bin/env python3
"""Cut, normalise and encode the arcade sound effects (Mack 2026-12-04).

Usage: make-sfx.py EFFECTS_DIR SONNISS_DIR KENNEY_DIR [OUT_DIR]
  EFFECTS_DIR  Assets/Sound/effects (Freesound files, names start with the Freesound id)
  SONNISS_DIR  Assets/Sound/sonniss-candidates
  KENNEY_DIR   folder holding the unzipped Kenney packs (kenney_impact-sounds, kenney_rpg-audio, kenney_ui-audio)
Writes mono mp3 clips to OUT_DIR (default assets-arcade/sfx), sfx-manifest.json, and
src/arcade/sfx-data.js (base64 of every clip, imported by race.js). The source recordings are
not in the repo. Licence notes: assets-arcade/sfx/SOUNDS-LICENSES.md
"""
import sys, os, json, base64, subprocess, glob
import numpy as np

EF, SO, KE = sys.argv[1:4]
OUT = sys.argv[4] if len(sys.argv) > 4 else 'assets-arcade/sfx'
ALT = sys.argv[5] if len(sys.argv) > 5 else None  # unzipped Sound_alt packs (candidates only)
STAND = sys.argv[6] if len(sys.argv) > 6 else None  # the two stand-alone Sound_alt files
os.makedirs(OUT, exist_ok=True)
SR = 32000

def load(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True).stdout
    return np.frombuffer(raw, dtype=np.float32).copy()

def rms_env(x, win=0.05):
    n = int(SR * win); k = len(x) // n
    return np.sqrt((x[:k * n].reshape(k, n) ** 2).mean(1)), win

def first_onset(x, thr=0.3):
    e, w = rms_env(x, 0.004); e = e / (e.max() + 1e-9)
    i = int(np.argmax(e > thr)); return max(0.0, i * w - 0.01)

def windows(x, dur, n=1, mode='loud', gap=0.5):
    """start times of n windows of dur seconds: loudest (mode loud) or steadiest and fairly loud (steady)"""
    e, w = rms_env(x); k = max(1, int(dur / w)); res = []; used = np.zeros(len(e), bool)
    if len(e) <= k: return [0.0]
    scores = []
    for i in range(len(e) - k + 1):
        seg = e[i:i + k]
        scores.append(seg.mean() if mode == 'loud' else (seg.mean() - 2.5 * seg.std() if seg.mean() > 0.3 * e.max() else -1))
    scores = np.array(scores)
    for _ in range(n):
        s = scores.copy(); s[used[:len(s)]] = -9
        i = int(np.argmax(s))
        if s[i] <= -9: break
        res.append(i * w)
        lo = max(0, i - int((dur + gap) / w)); used[lo:i + int((dur + gap) / w)] = True
    return sorted(res)

def fades(y, fi, fo):
    a = min(int(SR * fi), len(y) // 2); b = min(int(SR * fo), len(y) // 2)
    if a: y[:a] *= np.linspace(0, 1, a)
    if b: y[-b:] *= np.linspace(1, 0, b)
    return y

def encode(name, y, br):
    y = np.clip(y, -1, 1).astype(np.float32)
    path = os.path.join(OUT, name + '.mp3')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', br, path], input=y.tobytes(), check=True)
    return path

MAN = {}
def put(name, y, kind, br='48k', peak=0.85, rms=None, src='', lic=''):
    y = y - y.mean()
    if rms:  # beds: match loudness first, then protect the peak
        g = rms / (np.sqrt((y ** 2).mean()) + 1e-9); y = y * g
    pk = np.abs(y).max() + 1e-9
    y = y * min(peak / pk, 1e3) if not rms else y * min(1.0, peak / pk)
    encode(name, y, br)
    MAN[name] = {'kind': kind, 'dur': round(len(y) / SR, 3), 'src': src, 'lic': lic}

def cut(src, name, kind='shot', start=None, dur=1.0, fi=0.004, fo=0.08, br='48k', win='loud', idx=0, rms=None, lic='', lp=None):
    x = load(src)
    if start is None: start = first_onset(x) if kind == 'shot' else windows(x, dur, idx + 1, win)[idx if idx < len(windows(x, dur, idx + 1, win)) else -1]
    seg = x[int(start * SR):int((start + dur) * SR)]
    put(name, fades(seg.copy(), fi, fo), kind, br, rms=rms, src=os.path.basename(src), lic=lic)
    return x

def loop(src, name, dur=6.0, xf=0.4, start=None, br='40k', rms=0.07, lic='', win='steady'):
    x = load(src)
    if start is None: start = windows(x, dur + xf, 1, win)[0]
    seg = x[int(start * SR):int((start + dur + xf) * SR)].copy(); n = int(xf * SR)
    if len(seg) < n * 2 + SR: seg = np.tile(seg, 3)[:int((dur + xf) * SR)]
    y = seg[:-n].copy(); fi = np.linspace(0, 1, n); y[:n] = y[:n] * fi + seg[-n:] * (1 - fi)
    put(name, y, 'loop', br, rms=rms, peak=0.6, src=os.path.basename(src), lic=lic)

def multi(src, prefix, n, dur, kind='shot', fi=0.004, fo=0.06, br='48k', gap=0.1, mode='onsets', lic='', thr=0.3, rms=None, lead=0.012):
    """n slices from one recording: at successive loud onsets (mode onsets) or loudest windows (mode loud)"""
    x = load(src); out = []
    if mode == 'onsets':
        e, w = rms_env(x, 0.004); e = e / (e.max() + 1e-9); last = -9
        cand = []
        for i in range(2, len(e) - 2):
            if e[i] > thr and e[i] >= e[i - 1] and e[i] >= e[i + 1] and (i * w - last) > gap:
                cand.append((e[i], i * w)); last = i * w
        cand = sorted(cand, reverse=True)[:n]; starts = sorted(t for _, t in cand)
        starts = [max(0, t - lead) for t in starts]
    else:
        starts = windows(x, dur, n, 'loud', gap)
    for j, s in enumerate(starts[:n]):
        seg = x[int(s * SR):int((s + dur) * SR)].copy()
        put(f'{prefix}_{j}', fades(seg, fi, fo), kind, br, src=os.path.basename(src), lic=lic, rms=rms)
    return len(starts[:n])

F = lambda n: glob.glob(os.path.join(EF, n + '*'))[0]
S = lambda sub, n: glob.glob(os.path.join(SO, sub, n + '*'))[0]
K = lambda pack, n: os.path.join(KE, pack, 'Audio', n)
FS, SN, KN = 'Freesound (confirm licence)', 'Sonniss GDC 2026 licence (royalty-free)', 'Kenney CC0'

# hooves: single strikes cut from gallops; terrain picks the set
multi(F('403025'), 'hoof_dirt', 6, 0.22, gap=0.12, thr=0.35, lic=FS, fo=0.1)
multi(F('479722'), 'hoof_hard', 6, 0.2, gap=0.12, thr=0.35, lic=FS, fo=0.1)
multi(F('434811'), 'hoof_mud', 4, 0.4, gap=0.2, thr=0.3, lic=FS, fo=0.15)
# beasts
# snort 655071 and 418427 dropped: CC BY-NC (no commercial use)
cut(F('322454'), 'snort_0', dur=1.8, lic=FS); cut(F('538697'), 'snort_1', dur=2.0, lic=FS)
cut(F('867549'), 'huff_0', dur=1.4, lic=FS)
cut(F('380156'), 'howl_0', 'shot', start=0.0, dur=5.0, fo=0.5, lic=FS, br='40k')
cut(S('beasts', 'CREABeast'), 'growl_0', dur=2.2, fo=0.2, lic=SN)
cut(S('beasts', 'CREAHmn_Designed Orc'), 'shout_orc', dur=1.6, fo=0.15, lic=SN)
# battlecry 334915 dropped: CC BY-NC (no commercial use)
cut(F('165491'), 'shout_win', start=0.0, dur=3.2, fo=0.4, lic=FS)
# wheels and wood
loop(F('486410'), 'wheel_gravel', 6.0, lic=FS)
loop(F('849492'), 'wheel_roll', 5.0, lic=FS)
loop(F('480042'), 'wheel_wood', 6.0, lic=FS)
multi(F('752798'), 'scrape', 4, 0.8, mode='loud', gap=1.0, fo=0.25, lic=FS)
cut(S('wood', 'GAMEBoard'), 'wood_break', dur=0.95, fo=0.1, lic=SN)
cut(S('wood', 'WOODImpt'), 'splat_wood', dur=0.9, fo=0.12, lic=SN)
for i in range(3):
    pass
# crowd
multi(F('649156'), 'cheer_a', 2, 3.6, kind='shot', mode='loud', gap=1.0, fi=0.5, fo=1.0, br='40k', lic=FS)
multi(F('20784'), 'cheer_b', 2, 3.6, kind='shot', mode='loud', gap=1.0, fi=0.5, fo=1.0, br='40k', lic=FS)
multi(F('856541'), 'cheer_c', 2, 3.6, kind='shot', mode='loud', gap=1.5, fi=0.4, fo=1.0, br='40k', lic=FS)
loop(F('20784'), 'crowd_loop', 8.0, lic=FS, win='steady')
loop(F('856541'), 'crowd_hall', 8.0, lic=FS, win='steady')
# horns
cut(F('704440'), 'horn_start', start=0.0, dur=5.0, fo=0.6, lic=FS, br='56k')
cut(F('392180'), 'horn_lap', start=0.0, dur=3.2, fo=0.5, lic=FS, br='56k')
cut(F('328541'), 'horn_win', start=0.0, dur=5.0, fo=0.8, lic=FS, br='56k')
# powers
cut(F('368651'), 'pow_a', start=0.0, dur=1.1, fo=0.1, lic=FS)
cut(F('611193'), 'pow_b', start=0.0, dur=2.4, fo=0.4, lic=FS)
cut(F('881263'), 'charge', start=0.0, dur=2.3, fo=0.15, lic=FS)
# weapons
multi(S('whip', 'WEAPWhip'), 'whip', 3, 0.7, gap=0.5, thr=0.4, lic=SN, fo=0.15)
cut(S('weapons', 'DSGNStngr'), 'swing_0', dur=0.8, fo=0.2, lic=SN)
cut(S('weapons', 'METLFric'), 'swing_1', dur=0.9, fo=0.25, lic=SN)
cut(S('weapons', 'METLImpt_METAL SWING'), 'hit_metal', dur=1.4, fo=0.4, lic=SN)
cut(S('weapons', 'DSGNImpt'), 'hit_thud', dur=1.0, fo=0.3, lic=SN)
cut(S('weapons', 'Arrow'), 'arrow', dur=0.5, fo=0.1, lic=SN)
cut(S('weapons', 'FGHTImpt'), 'hit_punch', dur=0.5, fo=0.1, lic=SN)
cut(S('weapons', 'GORESplt'), 'hit_gore', dur=0.9, fo=0.2, lic=SN)
cut(S('weapons', 'WEAPBlnt'), 'hit_spear', dur=0.8, fo=0.15, lic=SN)
# weather and fire
multi(S('weather', 'THUN'), 'thunder', 2, 4.5, kind='shot', mode='loud', gap=1.0, fi=0.05, fo=1.2, br='40k', lic=SN)
loop(S('weather', 'WINDInt'), 'wind_loop', 6.0, lic=SN)
loop(S('fire', 'FIREBurn'), 'fire_loop', 5.0, lic=SN, rms=0.09)
# Kenney (decoded from ogg)
def kenney(pack, src, name, dur=None):
    path = K(pack, src); x = load(path)
    d = dur or len(x) / SR
    put(name, fades(x[:int(d * SR)].copy(), 0.002, 0.04), 'shot', '48k', src=src, lic=KN)
for i in range(3): kenney('kenney_impact-sounds', f'impactWood_heavy_00{i}.ogg', f'ram_wood_{i}')
for i in range(3): kenney('kenney_impact-sounds', f'impactMetal_heavy_00{i}.ogg', f'clang_{i}')
for i in range(2): kenney('kenney_impact-sounds', f'impactPlate_heavy_00{i}.ogg', f'plate_{i}')
for i in range(3): kenney('kenney_impact-sounds', f'impactWood_medium_00{i}.ogg', f'wood_med_{i}')
for i in range(2): kenney('kenney_impact-sounds', f'impactSoft_heavy_00{i}.ogg', f'soft_{i}')
kenney('kenney_impact-sounds', 'impactGeneric_light_000.ogg', 'tick')
for i in (1, 2, 3): kenney('kenney_rpg-audio', f'creak{i}.ogg', f'creak_{i-1}')
kenney('kenney_rpg-audio', 'handleCoins.ogg', 'coins'); kenney('kenney_rpg-audio', 'metalClick.ogg', 'latch')
for i in (1, 2): kenney('kenney_rpg-audio', f'cloth{i}.ogg', f'cloth_{i-1}')
for i in (1, 2, 3): kenney('kenney_ui-audio', f'click{i}.ogg', f'ui_click_{i-1}')
kenney('kenney_ui-audio', 'rollover1.ogg', 'ui_move'); kenney('kenney_ui-audio', 'switch2.ogg', 'ui_ok')

json.dump(MAN, open(os.path.join(OUT, 'sfx-manifest.json'), 'w'), indent=1)

# ---- candidates for the audio tuning tool (dev only, not in the shipped game; on the test/sound-tuning branch).
# Off unless SFX_CAND=1, so the main build never writes src/arcade/sfx-candidates.js.
if os.environ.get('SFX_CAND') != '1':
    print('skipping candidates'); sys.exit(0)

import re, tempfile
CAND = {}; CMETA = {}
def cand(name, y, pack, src, lic, br='32k'):
    y = y - y.mean(); pk = np.abs(y).max() + 1e-9; y = y * (0.85 / pk)
    path = os.path.join(tempfile.gettempdir(), 'cand.mp3')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', br, path], input=np.clip(y, -1, 1).astype(np.float32).tobytes(), check=True)
    CAND[name] = base64.b64encode(open(path, 'rb').read()).decode(); CMETA[name] = {'pack': pack, 'src': src, 'dur': round(len(y) / SR, 2), 'lic': lic}
KP = {'kenney_impact-sounds': ('k_impact', 'Kenney Impact'), 'kenney_rpg-audio': ('k_rpg', 'Kenney RPG'), 'kenney_ui-audio': ('k_ui', 'Kenney UI'), 'kenney_voiceover-pack-fighter': ('k_voice', 'Kenney Announcer')}
for pk, (pre, label) in KP.items():
    for f in sorted(glob.glob(os.path.join(KE, pk, 'Audio', '*.ogg'))):
        b = os.path.basename(f)
        if b.startswith('Preview'): continue
        x = load(f)[:int(2.5 * SR)].copy(); cand(pre + '_' + re.sub(r'[^a-z0-9]+', '_', b[:-4].lower()).strip('_'), fades(x, 0.002, 0.04), label, b, 'CC0')
for f in sorted(glob.glob(os.path.join(SO, '*', '*.wav'))):
    cat = os.path.basename(os.path.dirname(f)); b = os.path.basename(f)
    x = load(f); loopy = cat in ('weather', 'fire') or 'Loop' in b or 'walla' in b.lower() or 'Walla' in b
    d = 4.0 if loopy else 3.0
    st = windows(x, d, 1, 'steady' if loopy else 'loud')[0] if loopy else first_onset(x)
    short = re.sub(r'[^a-z0-9]+', '_', re.sub(r'^[A-Z]+_?', '', b[:-4]).lower())[:26].strip('_')
    cand('g_' + cat + '_' + short, fades(x[int(st * SR):int((st + d) * SR)].copy(), 0.004, 0.2), 'Sonniss ' + cat, b, 'Sonniss')
EXTRA = [('197212', 'horse gallop loopable', 3.0), ('274898', 'galloping horse 39 sec', 4.0), ('437074', 'stage coach', 4.0), ('403026', 'horse gallop coconut shells', 4.0), ('490583', 'deer sounds', 3.0)]
for fid, nm, d in EXTRA:
    f = F(fid); x = load(f); st = windows(x, d, 1, 'steady')[0]
    cand('f_' + fid + '_' + re.sub(r'[^a-z0-9]+', '_', nm), fades(x[int(st * SR):int((st + d) * SR)].copy(), 0.004, 0.15), 'Freesound extra', os.path.basename(f), 'UNCONFIRMED licence')
# the old tyre skid, kept as an option
x0 = load(S('wheels', 'VEHSkid')); st = windows(x0, 1.6, 1, 'loud')[0]
cand('g_wheels_tire_skid_gravel', fades(x0[int(st * SR):int((st + 1.6) * SR)].copy(), 0.05, 0.5), 'Sonniss wheels', 'VEHSkid Tire Skids on Gravel', 'Sonniss')
# ---- Sound_alt packs: more "gamey" candidates (Mack 2026-12-04)
if ALT:
    UNC = 'UNCONFIRMED licence (no licence file in the zip)'
    def altclip(path, name, pack, lic, dmax=4.0, loopseam=False):
        x = load(path)
        if loopseam and len(x) > SR * 6:
            seg = x[:int(6.4 * SR)].copy(); n = int(0.4 * SR); y = seg[:-n].copy(); fi = np.linspace(0, 1, n); y[:n] = y[:n] * fi + seg[-n:] * (1 - fi)
            cand(name, y, pack, os.path.basename(path), lic, '40k'); return
        x = x[:int(dmax * SR)].copy(); cand(name, fades(x, 0.002, 0.05), pack, os.path.basename(path), lic)
    clean = lambda t: re.sub(r'[^a-z0-9]+', '_', t.lower()).strip('_')
    for f in sorted(glob.glob(os.path.join(ALT, '150gameeffectsounds', '**', '*.wav'), recursive=True)):
        cat = os.path.basename(os.path.dirname(f)); cat = re.sub(r'^\d+_', '', cat); stem = os.path.basename(f)[:-4]
        stem = re.sub(r'_s\d\d$', '', stem); stem = re.sub(r'_48kHz_16bit_[0-9.]+s_[0-9a-f]+$', '', stem)
        altclip(f, 'a150_' + clean(cat)[:10] + '_' + clean(stem), '150 pack: ' + cat, 'CC0')
    for f in sorted(glob.glob(os.path.join(ALT, '400_Sounds_Pack', '**', '*.wav'), recursive=True)):
        rel = os.path.relpath(f, os.path.join(ALT, '400_Sounds_Pack')); folder = rel.split(os.sep)[0]
        altclip(f, 'a400_' + clean(folder.replace('Musical Effects', 'music'))[:8] + '_' + clean(os.path.basename(f)[:-4]), '400 pack: ' + folder, 'CC0 (ci.itch.io/400-sounds-pack)')
    for f in sorted(glob.glob(os.path.join(ALT, '96_Extra_SFX', '*.wav'))): altclip(f, 'a96_' + clean(os.path.basename(f)[:-4]), '96 Extra SFX', 'CC0 (ci.itch.io/400-sounds-pack)')
    for f in sorted(glob.glob(os.path.join(ALT, 'Arcade_Sound_FX', '*.wav'))): altclip(f, 'arc_' + clean(os.path.basename(f)[:-4]), 'Arcade Sound FX', 'CC0 (ci.itch.io/arcade-sound-effects-pack)')
    for z in ('magic', 'pickups', 'moments', 'ambient'):
        for f in sorted(glob.glob(os.path.join(ALT, 'spritepilot-sound-effects-' + z, '*', 'wav', '*', '*.wav'))):
            altclip(f, 'sp_' + z + '_' + clean(os.path.basename(f)[:-4]), 'SpritePilot ' + z, 'CC0', 4.0, loopseam=(z == 'ambient'))
if STAND:
    for f, nm, lic in (('882099__oddwaveaudio__double-jump-16-bit-fm-sfx.wav', 'x_double_jump', 'CC BY 4.0: Double Jump (16-Bit FM SFX) by oddwaveaudio, freesound.org/s/882099'), ('647977__cloud-10__8-bit-coin-or-power-up-fx-for-retro-video-games.mp3', 'x_coin_powerup', 'CC0: 8-Bit Coin Or Power Up FX by Cloud-10, freesound.org/s/647977')):
        x = load(os.path.join(STAND, f)); cand(name := nm, fades(x[:int(4 * SR)].copy(), 0.002, 0.05), 'Stand-alone (Sound_alt)', f, lic)
for n, m in MAN.items(): CMETA[n] = {'pack': 'In the game', 'src': m['src'], 'dur': m['dur'], 'lic': m['lic']}
with open('src/arcade/sfx-candidates.js', 'w') as fcd:
    fcd.write('// Generated by scripts/make-sfx.py (do not edit): audio tuning tool candidates (dev only).\nexport const CAND = ' + json.dumps(CAND, separators=(',', ':')) + ';\nexport const META = ' + json.dumps(CMETA, separators=(',', ':')) + ';\n')
print('candidates', len(CAND), round(sum(len(v) for v in CAND.values()) / 1e6, 2), 'MB base64')
data = {n: base64.b64encode(open(os.path.join(OUT, n + '.mp3'), 'rb').read()).decode() for n in MAN}
total = sum(len(v) for v in data.values())
with open('src/arcade/sfx-data.js', 'w') as f:
    f.write('// Generated by scripts/make-sfx.py (do not edit): the arcade sound clips, mono mp3, base64.\nexport const SFX = ' + json.dumps(data, separators=(',', ':')) + ';\n')
print(len(MAN), 'clips', round(total / 1e6, 2), 'MB base64')
for n, m in MAN.items(): print(n, m['dur'], m['kind'])
