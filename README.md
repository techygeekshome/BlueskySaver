<div align="center">

<img src="https://raw.githubusercontent.com/techygeekshome/BlueskySaver/main/icons/icon128.png" alt="Bluesky Saver logo" width="96" height="96">

# Bluesky Saver: Download Bluesky Images and Videos

**Save every picture and video from a Bluesky profile, post or feed in one ZIP, full size, videos as MP4. Free, no tracking.**

[![Version](https://img.shields.io/github/v/release/techygeekshome/BlueskySaver?label=version&color=4c9bff)](https://github.com/techygeekshome/BlueskySaver/releases)
[![Platform](https://img.shields.io/badge/browser-Chrome%20%7C%20Edge%20%7C%20Firefox-0078d4)](#%EF%B8%8F-download--install)
[![License](https://img.shields.io/badge/license-GPL--3.0-3fb950)](LICENSE)
[![Made by TechyGeeksHome](https://img.shields.io/badge/made%20by-TechyGeeksHome-b191f2)](https://techygeekshome.info/?utm_source=github&utm_medium=referral&utm_campaign=blueskysaver)
[![Support on Ko-fi](https://img.shields.io/badge/support-Ko--fi-ff5e5b)](https://ko-fi.com/techygeekshome)

[Download](#%EF%B8%8F-download--install) · [Features](#-what-it-does) · [Privacy](#-privacy) · [Full guide](https://techygeekshome.info/browser-extensions/bluesky-saver/?utm_source=github&utm_medium=referral&utm_campaign=blueskysaver) · [License](#-license)

</div>

---

## 🎬 See it in action

[![Bluesky Saver demo video](https://img.youtube.com/vi/eV1tTNAQqZk/maxresdefault.jpg)](https://www.youtube.com/watch?v=eV1tTNAQqZk)

---

Save every picture and video from a Bluesky profile, a post, a feed or a list in one go. Pictures come down at full size and videos as normal MP4 files with sound, all in a single ZIP file.

The full guide, with every step explained, is on [TechyGeeksHome](https://techygeekshome.info/browser-extensions/bluesky-saver/?utm_source=github&utm_medium=referral&utm_campaign=blueskysaver).

## 📸 Screenshots

<p float="left">
  <img src="https://raw.githubusercontent.com/techygeekshome/BlueskySaver/main/screenshots/bluesky-saver-downloaded.jpg" width="49%" />
  <img src="https://raw.githubusercontent.com/techygeekshome/BlueskySaver/main/screenshots/bluesky-saver-profile.jpg" width="49%" />
</p>
<p float="left">
  <img src="https://raw.githubusercontent.com/techygeekshome/BlueskySaver/main/screenshots/bluesky-saver-reading.jpg" width="49%" />
  <img src="https://raw.githubusercontent.com/techygeekshome/BlueskySaver/main/screenshots/bluesky-saver-results.jpg" width="49%" />
</p>
<p float="left">
  <img src="https://raw.githubusercontent.com/techygeekshome/BlueskySaver/main/screenshots/bluesky-saver-saving.jpg" width="49%" />
  <img src="https://raw.githubusercontent.com/techygeekshome/BlueskySaver/main/screenshots/bluesky-saver-videos.jpg" width="49%" />
</p>

## ✨ What it does

- **Profiles, posts, feeds and lists.** Open a profile and Bluesky Saver reads every post with pictures or videos. Open a post to save just that post (plus the author's own replies in the thread), or open a custom feed or a list to save what is in it.
- **Full-size pictures**, in the format they were posted in (JPEG or PNG).
- **Videos as MP4 with sound.** Bluesky streams video in small pieces (HLS). Bluesky Saver downloads them and joins them into one normal MP4, with no extra app.
- **Removes duplicates**, keeping the biggest copy, and has a minimum size filter.
- **You choose what goes in**: a preview grid with tick boxes, an Images and Videos switch, and a Save button on each video.
- **One ZIP download**, with the account name and date in every file name (`handle_date_postid_n.jpg`), plus an optional CSV of post text and alt text.
- **Optional original files**: tick *Original files* to fetch the exact file that was uploaded, from the poster's own Bluesky server.

## 🚫 What it won't do

- **Private or blocked content.** Bluesky Saver uses Bluesky's public API, so it only sees what anyone can see without signing in. Posts from accounts that hide from signed-out people are left out.
- **Links to other sites** (YouTube, GIF sites and so on) are not downloaded.
- **Likes and bookmarks** are not supported: open a profile, post, feed or list.

## ⬇️ Download & install

Pick the download for your browser from the [latest release](https://github.com/techygeekshome/BlueskySaver/releases/latest).

| Browser | Download |
|---|---|
| Chrome, Brave, Opera, Vivaldi | `BlueskySaver-chrome.zip` |
| Microsoft Edge | `BlueskySaver-edge.zip` |
| Firefox (142 or newer) | `BlueskySaver-firefox.zip` |

`BlueskySaver.zip` is the same package as the Chrome and Edge downloads.

### Chrome, Edge, Brave, Opera and Vivaldi

1. Unzip the download somewhere you'll keep it.
2. Open `chrome://extensions` (or `edge://extensions`).
3. Turn on **Developer mode**.
4. Click **Load unpacked** and pick the `bluesky-saver` folder.

### Firefox

1. Open `about:debugging#/runtime/this-firefox`.
2. Click **Load Temporary Add-on** and pick `BlueskySaver-firefox.zip`.

Firefox removes temporary add-ons when it closes. In Firefox, the first time you click the icon it asks for access to the sites it works with: choose **Allow**.

### Build it yourself

The code in this repo is the Chromium version. `manifest.firefox.json` is the Firefox manifest. Run `./build.sh` to make every package in `dist/`.

## 🧭 How to use

1. Open a Bluesky profile, post, feed or list on bsky.app.
2. Click the Bluesky Saver icon. A results tab opens and fills up as it reads the posts.
3. Pick how many posts to read, whether to include reposts, and tick or untick anything you want.
4. Click **Download ZIP**, or **Save this video** to save one video on its own.

## ⚙️ How it works

- `background.js` reads the bsky.app address you are on (profile, post, feed or list) when you click the icon.
- `site.js` asks Bluesky's public API (`public.api.bsky.app`) for the posts: `getAuthorFeed` for a profile, `getPostThread` for a post, `getFeed` for a custom feed and `getListFeed` for a list. It reads every page, a quarter of a second apart, and backs off if Bluesky asks it to slow down.
- Pictures come from Bluesky's image server (`cdn.bsky.app/img/feed_fullsize/...`), asking for the format they were posted in.
- `streams.js` reads the video playlist on `video.bsky.app`, picks the best quality and downloads the pieces. `mp4.js` joins them into one normal MP4, after converting the `.ts` pieces with [mux.js](https://github.com/videojs/mux.js) (Apache-2.0, `lib-mux-mp4.js`).
- `results.js` shows the grid, removes duplicates and builds the ZIP in your browser (`zip.js`).

## 🔒 Privacy

Bluesky Saver talks only to Bluesky: bsky.app, its public API, its image server and its video servers. With *Original files* ticked it also asks the poster's own Bluesky server (found through Bluesky's public directory) for the uploaded file. It doesn't use your Bluesky sign-in, has no account, no analytics and sends nothing anywhere else. The only things it stores are your settings and the current download list, on your own computer.

Guides and See what's new are links to our website. They are built in, and a page opens only when you click one. The link says which extension it came from, so we can count visits. It says nothing about you, and the extension itself sends nothing to us.

## ☕ Support

Bluesky Saver is free and always will be. If it saved you some time, you can [buy us a coffee on Ko-fi](https://ko-fi.com/techygeekshome). Welcome, but never expected.

## 🐛 Support & contributing

Found a bug or have a request? [Open an issue](https://github.com/techygeekshome/BlueskySaver/issues) or [get in touch](https://techygeekshome.info/contact/?utm_source=github&utm_medium=referral&utm_campaign=blueskysaver). Pull requests are welcome.

## 📄 License

GPL-3.0. Free for everyone, including commercial use. `lib-mux-mp4.js` is mux.js by Brightcove, under the Apache-2.0 licence (`LICENSE-mux.js.txt`).

Bluesky Saver is an independent tool made by [TechyGeeksHome](https://techygeekshome.info/?utm_source=github&utm_medium=referral&utm_campaign=blueskysaver). It is not affiliated with, endorsed by or connected to Bluesky Social PBC. The pictures and videos you save still belong to the people who posted them. Only save what you have the right to keep.

© 2026 TechyGeeksHome.

---

<div align="center">

Made with ❤️ by [**TechyGeeksHome**](https://techygeekshome.info/?utm_source=github&utm_medium=referral&utm_campaign=blueskysaver)

[Website](https://techygeekshome.info/?utm_source=github&utm_medium=referral&utm_campaign=blueskysaver) · [YouTube](https://www.youtube.com/channel/UCtEuFj1SMLiuRoucD1hv8dA) · [X](https://x.com/TechyGeeks1) · [Instagram](https://www.instagram.com/andrewarmstrongtgh/)

</div>
