# Universal-Movies — Vega custom provider

This independent starter groups user-added URLs in a single provider. It lists all valid saved URLs, searches their titles, and returns MP4 / HLS (.m3u8) links or plain HTML video sources that the server makes available. It is not a universal movie-site scraper, does not browse whole websites, does not bypass DRM, subscriptions or logins, and does not guarantee playback. Use content you have permission to access.

## Install (one-time)
1. This repository already contains the manifest and dist files for Universal-Movies. Do not overwrite the existing provider source.
2. Vega → Settings → Provider Manager → Available Providers → +.
3. Paste your GitHub username or full repository URL, e.g. `https://github.com/shivamgond78356-create/vega-providers`. Confirm, then install Universal-Movies.
4. Open the installed provider settings, enter links in My movie / website links, save, and refresh. Entries are stored in the app via provider settings.

## Adding links
Use one entry per line:
```
My Film | https://example.com/film.mp4
My Live Stream | https://example.com/video.m3u8
My Video Page | https://example.com/watch
```
The examples above are placeholders, not working links. If the text field is single-line, use semicolon + space between entries. A URL alone is accepted, and the provider generates a title. Duplicate URLs are removed. A sample open movie link is included by default; clear it or replace it. Older Vega versions may not expose provider settings. Do not add secret/token-bearing links if you plan to share your settings.

## Build and test
For a clean provider-template tree, run the standard npm build with dependencies installed. The test below can run independently against the checked-in modules.
```
npm run build
node --test tests/universal-movies.test.cjs
```
The checked-in dist files follow the documented Vega provider module layout and metadata comments. Local tests use mocks; real Android Vega installation and live playback have not been tested yet.

API documentation: https://vega-app.in/guide/create-provider
Provider template: https://github.com/vega-org/providers-template

## v1.1
The user-supplied website is prefilled in the separate Added website field, which supports editing or clearing without losing existing saved links. It is a saved link, not a site-specific catalog or playback integration.
