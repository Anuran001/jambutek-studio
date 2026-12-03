"""Shared by the browser tests (jamtest.py, soundtest.py): which page to open and how to start Chromium."""
import hashlib, os, re
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ARGS = ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--allow-file-access-from-files', '--autoplay-policy=no-user-gesture-required']
h = lambda s: hashlib.sha256(s.encode('utf-8')).hexdigest()[:12]
TMP = os.path.join(ROOT, 'public', '_test_old.html')

def page_for(old):
    """The built page, or (with old=FILE) an older built page with roomState added to its debug hook so the same tests can read it.
    The patched copy is written beside the assets so relative files resolve; call cleanup() when done."""
    if not old: return os.path.join(ROOT, 'public', 'index.html')
    t = open(old, encoding='utf-8').read()
    n = len(re.findall(r'window\.__studio\s*=\s*\{', t))
    assert n == 1, 'cannot patch the old page (found %d debug hooks)' % n
    t = re.sub(r'window\.__studio\s*=\s*\{', 'window.__studio = { roomState: roomState,', t, count=1)
    open(TMP, 'w', encoding='utf-8').write(t); return TMP

def cleanup():
    if os.path.exists(TMP): os.remove(TMP)
