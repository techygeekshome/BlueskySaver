// Bluesky Saver background script: on a toolbar click, works out which profile, post, feed or list
// the tab shows and opens the results tab for it.
/* global HOSTMAP_TEST */
if (typeof importScripts === 'function') importScripts('hostmap.js');

const HOSTS = ['https://bsky.app/*', 'https://public.api.bsky.app/*', 'https://cdn.bsky.app/*', 'https://video.bsky.app/*', 'https://video.cdn.bsky.app/*'];
// Profile tabs that show the person's own posts. Others (likes, lists, feeds) are not theirs.
const PROFILE_TABS = new Set(['', 'posts', 'media', 'videos', 'replies']);

function parseBskyUrl(u) {
  let x;
  try { x = new URL(u); } catch (e) { return null; }
  if (!/^(www\.)?bsky\.app$/.test(x.hostname) && !(HOSTMAP_TEST && x.hostname === '127.0.0.1')) return null;
  const p = x.pathname.split('/').filter(Boolean).map((s) => { try { return decodeURIComponent(s); } catch (e) { return s; } });
  if (p[0] !== 'profile' || !p[1]) return null;
  const actor = p[1].replace(/^@/, '');
  if (!/^(did:[a-z]+:[A-Za-z0-9._:%-]+|[A-Za-z0-9.-]+\.[A-Za-z]{2,})$/.test(actor)) return null;
  const rkeyOk = (k) => /^[A-Za-z0-9._:~-]{1,64}$/.test(k || '');
  if (p[3] && p[2] === 'post') return rkeyOk(p[3]) ? { kind: 'post', actor, rkey: p[3] } : null;
  if (p[3] && p[2] === 'feed') return rkeyOk(p[3]) ? { kind: 'feed', actor, rkey: p[3] } : null;
  if (p[3] && p[2] === 'lists') return rkeyOk(p[3]) ? { kind: 'list', actor, rkey: p[3] } : null;
  if (p.length <= 3 && PROFILE_TABS.has(p[2] || '')) return { kind: 'profile', actor };
  return null;
}

async function openResults(query, tab) {
  await chrome.tabs.create({ url: chrome.runtime.getURL('results.html?' + query), index: tab && tab.index != null ? tab.index + 1 : undefined });
}

async function startJob(tab) {
  const target = parseBskyUrl((tab && tab.url) || '');
  if (!target) return openResults('help=wrong', tab);
  const id = 'job_' + Date.now();
  await chrome.storage.local.set({ [id]: { ...target, source: tab.url, created: Date.now() } });
  return openResults('job=' + id, tab);
}

chrome.action.onClicked.addListener(async (tab) => {
  // Firefox lets people switch off site access, so ask again if needed.
  // Asked straight away (no await first) so Firefox still counts it as the user's click.
  // Nothing is shown when access is already there.
  try {
    if (!(await chrome.permissions.request({ origins: HOSTS }))) return openResults('help=access', tab);
  } catch (e) { /* not supported: nothing to ask */ }
  startJob(tab);
});

if (typeof module !== 'undefined') module.exports = { parseBskyUrl };

// After an update, the page offers "See what's new" once (links.js). Nothing opens by itself.
chrome.runtime.onInstalled.addListener((d) => {
  if (d.reason === 'update' && d.previousVersion !== chrome.runtime.getManifest().version) chrome.storage.local.set({ whatsNew: true });
});
