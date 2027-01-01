# The page

[carlok.github.io/two-a-day](https://carlok.github.io/two-a-day/) is `index.html` here, with pictures from `media/`, and the
app itself under `app/` for whoever wants it in a browser. `.github/workflows/pages.yml` puts it online when `main` or a
release changes.

```
node scripts/build_site.mjs    # _site, ready for any web server
python3 site/media.py          # renders media/ again from the app (Playwright with Chrome, ffmpeg with SVT-AV1)
```

The moving pictures are AVIF loops of the app's own athlete. Browsers that cannot play them, and people who asked their
system for less motion, get a still.
