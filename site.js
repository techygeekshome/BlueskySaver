// Bluesky Saver: reads a profile's posts (or one post, a feed or a list) from Bluesky's public API and
// lists their pictures and videos for the results page.
/* exported SITE */
const BSKY_API = 'https://public.api.bsky.app/xrpc/';
const PAGE_PAUSE = 250; // ms between pages, to stay well inside Bluesky's limits

const bskyPds = new Map(); // did -> PDS address (or '' when it can't be found)

async function bskyApi(method, params, signal) {
  const q = Object.entries(params).filter(([, v]) => v != null && v !== '').map(([k, v]) => k + '=' + encodeURIComponent(v)).join('&');
  for (let i = 0; ; i++) {
    const r = await fetch(BSKY_API + method + '?' + q, { credentials: 'omit', signal });
    if (r.ok) return r.json();
    if ((r.status === 429 || r.status >= 500) && i < 3) {
      const reset = Number(r.headers.get('ratelimit-reset') || 0);
      const wait = reset ? Math.min(60000, Math.max(1000, reset * 1000 - Date.now())) : 3000 * (i + 1);
      await sleep(wait, signal);
      continue;
    }
    let msg = 'HTTP ' + r.status;
    try { const j = await r.json(); if (j.message) msg = j.message; else if (j.error) msg = j.error; } catch (e) { /* not JSON */ }
    throw new Error(msg);
  }
}

function sleep(ms, signal) {
  return new Promise((res, rej) => {
    const t = setTimeout(res, ms);
    if (signal) signal.addEventListener('abort', () => { clearTimeout(t); rej(new Error('stopped')); }, { once: true });
  });
}

const rkeyOf = (uri) => String(uri).split('/').pop();
const dayOf = (s) => (/^\d{4}-\d{2}-\d{2}/.exec(s || '') || [''])[0];
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const KIND_WORD = { profile: 'Profile', post: 'Post by', feed: 'Feed', list: 'List' };

// Bluesky's image server sends WebP unless asked for a format: ask for the uploaded one.
function cdnFull(url, mime) {
  if (!url) return '';
  const base = url.replace(/@(jpeg|png|webp)$/, '');
  const fmt = /png/.test(mime || '') ? 'png' : /webp/.test(mime || '') ? 'webp' : 'jpeg';
  return base + '@' + fmt;
}

function dims(ar) {
  // aspectRatio is normally the picture's real size; tiny numbers are only a ratio.
  if (ar && ar.width >= 64 && ar.height >= 64) return { w: ar.width, h: ar.height };
  return { w: 0, h: 0 };
}

function mediaOf(post, by) {
  const out = [];
  let view = post.embed || {};
  let raw = (post.record && post.record.embed) || {};
  if (/recordWithMedia/.test(view.$type || '')) { view = view.media || {}; raw = raw.media || {}; }
  const type = view.$type || '';
  const handle = post.author.handle;
  const meta = {
    uri: post.uri, rkey: rkeyOf(post.uri), did: post.author.did, handle,
    date: dayOf((post.record && post.record.createdAt) || post.indexedAt),
    text: (post.record && post.record.text) || '',
    url: `https://bsky.app/profile/${handle}/post/${rkeyOf(post.uri)}`,
    by
  };
  const add = (x) => {
    const n = out.length + 1;
    out.push({ ...x, key: post.uri + '#' + n, n, post: meta, did: meta.did, caption: meta.text.slice(0, 160) });
  };
  const addImage = (im, rawIm) => {
    const blob = rawIm && rawIm.image;
    const mime = (blob && blob.mimeType) || '';
    const cid = (blob && blob.ref && blob.ref.$link) || (/\/([a-z0-9]+)(?:@\w+)?$/.exec(im.fullsize || '') || [])[1] || '';
    add({ kind: 'image', thumb: im.thumb || im.thumbnail, cands: [cdnFull(im.fullsize, mime)], ...dims(im.aspectRatio), alt: im.alt || '', mime, cid, dupKey: cid });
  };
  const addVideo = (v, rawV) => {
    const blob = rawV && (rawV.video || rawV);
    const cid = v.cid || (blob && blob.ref && blob.ref.$link) || '';
    add({ kind: 'video', src: 'hls', url: v.playlist, poster: v.thumbnail, ...dims(v.aspectRatio), alt: v.alt || '', cid, mime: (blob && blob.mimeType) || '', gif: v.presentation === 'gif' });
  };
  if (/embed\.images#view/.test(type)) (view.images || []).forEach((im, i) => addImage(im, (raw.images || [])[i]));
  else if (/embed\.gallery#view/.test(type)) {
    (view.items || []).forEach((im, i) => {
      const r = (raw.items || [])[i];
      if (im.playlist) addVideo(im, r); else if (im.fullsize) addImage(im, r);
    });
  } else if (/embed\.video#view/.test(type)) addVideo(view, raw);
  return out;
}

async function pdsOf(did) {
  if (bskyPds.has(did)) return bskyPds.get(did);
  let pds = '';
  try {
    let doc;
    if (did.startsWith('did:plc:')) doc = await (await fetch('https://plc.directory/' + did, { credentials: 'omit' })).json();
    else if (did.startsWith('did:web:')) doc = await (await fetch('https://' + decodeURIComponent(did.slice(8)) + '/.well-known/did.json', { credentials: 'omit' })).json();
    const svc = ((doc && doc.service) || []).find((s) => /#atproto_pds$/.test(s.id || '') && /^https:\/\//.test(s.serviceEndpoint || ''));
    if (svc) pds = svc.serviceEndpoint.replace(/\/+$/, '');
  } catch (e) { /* fall back to Bluesky's image server */ }
  bskyPds.set(did, pds);
  return pds;
}

async function originalUrl(it) {
  if (!it.cid || !it.did) return '';
  const pds = await pdsOf(it.did);
  return pds ? `${pds}/xrpc/com.atproto.sync.getBlob?did=${encodeURIComponent(it.did)}&cid=${encodeURIComponent(it.cid)}` : '';
}

const SITE = {
  key: 'bs',
  name: 'Bluesky Saver',
  credentials: 'omit',
  legal: 'Bluesky Saver is an independent tool, not made by or affiliated with Bluesky Social PBC. It only reads public posts. The pictures and videos belong to the people who posted them: only save what you have the right to keep.',
  options: [
    { id: 'max', label: 'How many', value: 500, reload: true, when: (job) => job.kind !== 'post',
      choices: [[100, '100 posts'], [250, '250 posts'], [500, '500 posts'], [1000, '1,000 posts'], [2500, '2,500 posts'], [0, 'All posts']] },
    { id: 'reposts', type: 'check', label: 'Include reposts', value: false, reload: true, when: (job) => job.kind === 'profile' },
    { id: 'original', type: 'check', label: 'Original files (from the poster\'s server)', value: false },
    { id: 'csv', type: 'check', label: 'Add a CSV of post text and alt text', value: false }
  ],
  help: {
    how: ['Bluesky Saver', 'Open a Bluesky profile, a post, a feed or a list on bsky.app, then click the Bluesky Saver icon in the toolbar. Bluesky Saver lists every picture and video so you can pick what to download.'],
    wrong: ['Open a Bluesky profile, post or feed', 'Bluesky Saver works on bsky.app profile pages (bsky.app/profile/name), single posts, feeds and lists. Open one, then click the Bluesky Saver icon again.'],
    access: ['Bluesky Saver needs permission', 'Bluesky Saver needs access to bsky.app and Bluesky\'s image and video servers. Click the icon again and choose Allow.'],
    expired: ['This download has expired', 'Click the Bluesky Saver icon on the Bluesky page again to start a new one.'],
    empty: ['No pictures or videos found', 'Bluesky Saver didn\'t find any pictures or videos in these posts. Reposts are left out unless you tick Include reposts.']
  },
  describe: (job) => job.kind === 'post' ? 'Post by @' + job.actor : job.kind === 'profile' ? '@' + job.actor : `${KIND_WORD[job.kind]} ${job.rkey} by @${job.actor}`,
  // Account name (or feed name) plus today's date, e.g. techygeekshome.info_bluesky_2026-10-13.zip
  zipName: (job) => {
    const who = job.handle || job.actor;
    if (job.kind === 'post') return `${who}_${job.rkey}_${today()}`;
    if (job.kind === 'feed' || job.kind === 'list') return `${who}_${job.kind}_${job.name || job.rkey}_${today()}`;
    return `${who}_bluesky_${today()}`;
  },
  fileBase: (it) => `${it.post.handle}_${it.post.date || 'undated'}_${it.post.rkey}_${it.n}`,
  csvColumns: ['handle', 'date', 'post_url', 'post_id', 'type', 'width', 'height', 'alt_text', 'post_text', 'reposted_by'],
  csvRow: (it) => [it.post.handle, it.post.date, it.post.url, it.post.rkey, it.kind, it.w || '', it.h || '', it.alt, it.post.text, it.post.by || ''],
  explainError: (msg) => /not found|could not find|resolve/i.test(msg)
    ? 'Bluesky couldn\'t find this profile or post. Check the address and try again.'
    : `Bluesky's server said: ${msg}. Try again in a minute.`,

  async cands(it, opts) {
    const list = [...it.cands];
    if (opts.original) { const o = await originalUrl(it); if (o) list.unshift(o); }
    return list;
  },
  async videoSources(it, opts) {
    const list = [{ src: 'hls', url: it.url }];
    if (opts.original) { const o = await originalUrl(it); if (o) list.unshift({ src: 'file', url: o }); }
    return list;
  },

  async load(ctx) {
    const { job, opts, signal } = ctx;
    if (job.kind === 'post') return loadPost(ctx);
    if (job.kind === 'feed' || job.kind === 'list') return loadFeed(ctx);
    const prof = await bskyApi('app.bsky.actor.getProfile', { actor: job.actor }, signal);
    job.handle = prof.handle;
    ctx.title((prof.displayName ? prof.displayName + ' ' : '') + '@' + prof.handle);
    const max = opts.max || Infinity;
    const filter = opts.reposts ? 'posts_with_replies' : 'posts_with_media';
    let cursor = '', posts = 0, pages = 0;
    const goal = Math.min(max, prof.postsCount || max);
    ctx.status('Reading posts...', 0);
    while (posts < max) {
      const page = await bskyApi('app.bsky.feed.getAuthorFeed', { actor: prof.did, filter, limit: 100, cursor }, signal);
      pages++;
      const found = [];
      for (const item of page.feed || []) {
        const reason = (item.reason && item.reason.$type) || '';
        const repost = /reasonRepost/.test(reason);
        if (/reasonPin/.test(reason)) continue;
        if (repost && !opts.reposts) continue;
        if (!repost && item.post.author.did !== prof.did) continue;
        const media = mediaOf(item.post, repost ? prof.handle : '');
        if (!media.length) continue;
        found.push(...media);
        if (++posts >= max) break;
      }
      ctx.emit(found);
      ctx.status(`${posts} posts with pictures or videos`, goal && Number.isFinite(goal) ? Math.min(1, posts / goal) : 0);
      cursor = page.cursor;
      if (!cursor || !(page.feed || []).length) break;
      await sleep(PAGE_PAUSE, signal);
    }
    ctx.status(`${posts} posts read in ${pages} page${pages === 1 ? '' : 's'}`, 1);
  }
};

async function loadPost(ctx) {
  const { job, signal } = ctx;
  let did = job.actor;
  if (!did.startsWith('did:')) did = (await bskyApi('com.atproto.identity.resolveHandle', { handle: job.actor }, signal)).did;
  const uri = `at://${did}/app.bsky.feed.post/${job.rkey}`;
  const res = await bskyApi('app.bsky.feed.getPostThread', { uri, depth: 10, parentHeight: 0 }, signal);
  const root = res.thread;
  if (!root || !root.post) throw new Error('Post not found');
  job.handle = root.post.author.handle;
  ctx.title('Post by @' + job.handle);
  // The post itself, plus the author's own replies under it (a thread they wrote).
  const media = [...mediaOf(root.post, '')];
  const walk = (node) => {
    for (const r of node.replies || []) {
      if (!r.post || r.post.author.did !== root.post.author.did) continue;
      media.push(...mediaOf(r.post, ''));
      walk(r);
    }
  };
  walk(root);
  ctx.emit(media);
  const n = new Set(media.map((m) => m.post.uri)).size;
  ctx.status(n > 1 ? `the post and ${n - 1} more in the author's thread` : '1 post', 1);
}

// A custom feed (bsky.app/profile/x/feed/name) or a list (bsky.app/profile/x/lists/id):
// posts from many people, read page by page like a profile.
async function loadFeed(ctx) {
  const { job, opts, signal } = ctx;
  let did = job.actor;
  if (!did.startsWith('did:')) did = (await bskyApi('com.atproto.identity.resolveHandle', { handle: job.actor }, signal)).did;
  const isList = job.kind === 'list';
  const uri = `at://${did}/${isList ? 'app.bsky.graph.list' : 'app.bsky.feed.generator'}/${job.rkey}`;
  try {
    if (isList) {
      const l = await bskyApi('app.bsky.graph.getList', { list: uri, limit: 1 }, signal);
      job.name = (l.list && l.list.name) || ''; job.handle = (l.list && l.list.creator && l.list.creator.handle) || '';
    } else {
      const g = await bskyApi('app.bsky.feed.getFeedGenerator', { feed: uri }, signal);
      job.name = (g.view && g.view.displayName) || ''; job.handle = (g.view && g.view.creator && g.view.creator.handle) || '';
    }
  } catch (e) { if (signal.aborted) throw e; /* the name is only for the title */ }
  if (job.name) ctx.title(`${job.name} (${isList ? 'list' : 'feed'} by @${job.handle || job.actor})`);
  const max = opts.max || Infinity;
  let cursor = '', posts = 0, pages = 0;
  const seen = new Set();
  ctx.status('Reading posts...', 0);
  while (posts < max) {
    const page = isList
      ? await bskyApi('app.bsky.feed.getListFeed', { list: uri, limit: 100, cursor }, signal)
      : await bskyApi('app.bsky.feed.getFeed', { feed: uri, limit: 100, cursor }, signal);
    pages++;
    const found = [];
    for (const item of page.feed || []) {
      if (!item.post || seen.has(item.post.uri)) continue;
      seen.add(item.post.uri);
      const media = mediaOf(item.post, '');
      if (!media.length) continue;
      found.push(...media);
      if (++posts >= max) break;
    }
    ctx.emit(found);
    ctx.status(`${posts} posts with pictures or videos`, Number.isFinite(max) ? Math.min(1, posts / max) : 0);
    cursor = page.cursor;
    if (!cursor || !(page.feed || []).length) break;
    await sleep(PAGE_PAUSE, signal);
  }
  ctx.status(`${posts} posts read in ${pages} page${pages === 1 ? '' : 's'}`, 1);
}
