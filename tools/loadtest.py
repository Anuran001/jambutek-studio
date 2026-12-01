#!/usr/bin/env python3
"""Open the built room in a headless browser (software graphics, no sound), step in, and report any script errors.

    python3 tools/loadtest.py            -> prints 'load errs []' when the room loads cleanly; exit code 1 otherwise
    python3 tools/loadtest.py shot.png   -> also saves a screenshot of the room

Needs Playwright with Chromium (pip install playwright && playwright install chromium). Run it after every build, before pushing."""
import asyncio, sys, os
from playwright.async_api import async_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--allow-file-access-from-files', '--autoplay-policy=no-user-gesture-required'])
        pg = await b.new_page(viewport={'width': 1280, 'height': 720}); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)[:300]))
        await pg.goto('file://' + os.path.join(ROOT, 'public', 'index.html')); await pg.wait_for_timeout(5000)
        await pg.mouse.click(640, 300); await pg.wait_for_timeout(1500)
        if len(sys.argv) > 1: await pg.screenshot(path=sys.argv[1])
        print('load errs', errs); await b.close()
        return 1 if errs else 0
sys.exit(asyncio.run(main()))
