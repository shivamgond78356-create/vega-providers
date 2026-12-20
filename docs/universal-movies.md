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

## v1.2 — Free open movies
The first Home section, **Free open movies**, starts with four Blender Foundation movies (Big Buck Bunny, Elephants Dream, Sintel and Tears of Steel) and their public sample thumbnails/MP4 streams. It also uses Blender's official PeerTube API to discover additional released open movies, with official thumbnails, film information and publicly supplied HLS/progressive MP4 streams. Search includes open films plus your saved links. The official movie channel is discovered from the publicly published WING IT! video and verified against the Blender account. The catalog deliberately filters out production diaries, trailers and unrelated videos. If the API is down or blocked the four starter movies remain available. All original saved links and settings keys are preserved under **My movie links**; adding a site URL still does not turn it into a streaming catalog.

Attribution: Blender Foundation / Blender Studio, Creative Commons open film releases. Refer to the official project pages for specific film credits and licensing; no films or images are copied into this repository. Images are remote thumbnails, not necessarily portrait posters.
- https://studio.blender.org/films/
- https://studio.blender.org/remixing/
- https://video.blender.org/w/pkDDcE7HiLU3UTGmRV1nJG
- https://docs.joinpeertube.org/api-rest-reference/api/operations/getvideos.html
- https://github.com/vega-org/providers-template

Published modules are compatible with the existing Vega CommonJS layout. The tests exercise catalog, search, metadata, playback resolution, fallback, and failure cases with mocked API responses. Live device playback and availability of remote streams still need to be checked in Vega.

## v1.3 — Starter-film playback alternatives
All four starter film IDs and existing saved links remain unchanged. For the four starter films, playback now first resolves the corresponding verified official Blender channel video where available. The provider then supplies a separate public unencrypted HLS demo from THEOplayer and the original Google sample MP4 as alternative servers. Elephants Dream additionally offers a public Internet Archive MP4. Official thumbnails are preferred whenever the channel provides them. This addresses a user-reported unexpected HTTP response from the Google sample URL, without claiming the alternate servers will work on every network. Streaming links are not checked for live playback by the unit tests.
- https://github.com/THEOplayer/samples-android-sdk/blob/master/common/src/main/java/com/theoplayer/sample/common/SourceManager.kt
- https://optiview.dolby.com/docs/theoplayer/how-to-guides/web/cast/chromecast/how-to-configure-to-a-different-stream/
- https://orange.blender.org/download/

## v1.4 — Indian classic films
Home gains **Hindi classic movies (India)** (7 films) and **South classic movies (India)** (9 Tamil/Telugu films). These are curated historical archival copies, not new releases or Hindi-dubbed versions. The selected Wikimedia Commons file pages identify the films as public domain in India. Some may remain copyrighted elsewhere; the provider links to original Wikimedia media without rehosting it, and film details explicitly note the territorial limitation. See each linked file page for credits and license notices.

The provider uses the public MediaWiki TimedMediaHandler video-info API for thumbnails and available transcoded progressive WebM/MP4 or HLS streams, prioritizing lower-data progressive encodes where available. It offers the ordinary Wikimedia original-file redirect if the metadata request fails, and omits files explicitly reported missing by the API. No video pages from other sites are scraped for these films. Results are searchable by title or original language. Existing open films and saved links remain unchanged.

Official references:
- https://www.mediawiki.org/wiki/Extension:TimedMediaHandler/API
- https://developer.android.com/media/media3/exoplayer/progressive
- https://commons.wikimedia.org/wiki/File:Devdas_(1935).webm
- https://commons.wikimedia.org/wiki/File:Bahen_(1941)_1080p.webm
- https://commons.wikimedia.org/wiki/File:Parasakthi_(1952,_Krishnan-Panju).webm
- https://commons.wikimedia.org/wiki/File:Kanyasulkam_(1955).webm

The unit tests use a mock API response; live playback on the user's Android device is not yet confirmed.
