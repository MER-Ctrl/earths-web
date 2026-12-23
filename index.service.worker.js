// EARTHS PWA service worker. Generated into the exported site by web_host.ps1.
// 这是「按内容哈希缓存」的版本：所有文件都以内容哈希为缓存键。
// 未变的文件（尤其是 wasm）直接命中旧缓存；只有内容变化的文件才联网。
/* global self, caches, fetch, Response, Headers, Request */

const EARTHS_BUILD = '20261224-000039';
/** @type {Record<string, {hash: string, size: number, boot: boolean}>} */
const EARTHS_ASSETS = {"index.144x144.png":{"hash":"d6bffc3296d7006c3cb8f34d4c5ab1be621c3bc2921bff338e51b6e0d88882db","size":23082,"boot":false},"index.180x180.png":{"hash":"97067ce306b082e165ea50fd30f4bd4b74e8617ead9ffdee27a93b2a7a085af8","size":32833,"boot":false},"index.512x512.png":{"hash":"0099aba5ed9a0af3a1e8487e01e0a25f16495267a0ce03d2c1b2951902bc2cd7","size":146583,"boot":false},"index.apple-touch-icon.png":{"hash":"97067ce306b082e165ea50fd30f4bd4b74e8617ead9ffdee27a93b2a7a085af8","size":32833,"boot":false},"index.audio.position.worklet.js":{"hash":"be33985bc7160d6bf9646f259cd86b259cd67b02ccb297ee5c44f8ac84327bc8","size":2973,"boot":false},"index.audio.worklet.js":{"hash":"5b476a9c9ce642c0ee4256436d1bc31d9c38f868aca0f9a8e2a57c18d2dec2a3","size":7298,"boot":false},"index.html":{"hash":"5d4c3c25e54b5b3590561ec222fc74200dd47b381c6ee9af8cc56415c7a67812","size":9496,"boot":true},"index.icon.png":{"hash":"0099aba5ed9a0af3a1e8487e01e0a25f16495267a0ce03d2c1b2951902bc2cd7","size":146583,"boot":false},"index.js":{"hash":"33c94cb3175f3333b82e2a3be5e8e86f77986f0aa2042b1631f6367a4e5bb6ba","size":279815,"boot":true},"index.manifest.json":{"hash":"9bc3bd3f4fbca493b2bca1de41560768a6eb7d1f422bb897093fe658b9ac674e","size":442,"boot":false},"index.media.pck":{"hash":"35a4cb58b5a489a87db58d8d68307b15506acd9184a644cdb0e979d2c2f2bae5","size":15595652,"boot":false},"index.offline.html":{"hash":"b0a5d443e78f58717adac780bac91c1431bfa3b801c41f4707d507fb5ad2e47f","size":971,"boot":true},"index.pck":{"hash":"95e7c12fe84b2b93bfd86c9adc55836a6c3371f25323b4642cf1059d76161ff0","size":3078644,"boot":false},"index.png":{"hash":"3cb4495c0b98dfbe4b663cbf2b6836473572339beb66d902367893162a70be0e","size":21443,"boot":false},"index.wasm":{"hash":"fc74679e3b97f76878947fcd4fbe1268cbfa6188182a2e33bbc3f5dc9bfa57d0","size":39514754,"boot":false}};
const CACHE_NAME = 'earths-pwa-v1';
const LEGACY_CACHE_PREFIX = 'EARTHS-sw-cache-';
const OFFLINE_PAGE = 'index.offline.html';
const SCOPE = self.registration.scope;
const inflight = new Map();

function assetKey(path, hash) {
	const url = new URL(path, SCOPE);
	url.search = '';
	url.hash = '';
	url.searchParams.set('earths-hash', hash);
	return url.href;
}

function relativePath(url) {
	const scopeUrl = new URL(SCOPE);
	const u = new URL(url);
	if (u.origin !== scopeUrl.origin || !u.pathname.startsWith(scopeUrl.pathname)) {
		return null;
	}
	let rel = u.pathname.slice(scopeUrl.pathname.length);
	if (rel === '' || rel.endsWith('/')) {
		rel += 'index.html';
	}
	return rel;
}

function ensureCrossOriginIsolationHeaders(response) {
	if (response.headers.get('Cross-Origin-Embedder-Policy') === 'require-corp'
		&& response.headers.get('Cross-Origin-Opener-Policy') === 'same-origin') {
		return response;
	}
	const headers = new Headers(response.headers);
	headers.set('Cross-Origin-Embedder-Policy', 'require-corp');
	headers.set('Cross-Origin-Opener-Policy', 'same-origin');
	return new Response(response.body, {
		status: response.status,
		statusText: response.statusText,
		headers: headers,
	});
}

function hasAsset(path) {
	return Object.prototype.hasOwnProperty.call(EARTHS_ASSETS, path);
}

function bytesToHex(buffer) {
	return Array.from(new Uint8Array(buffer)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

// One-time migration from Godot's per-build cache (EARTHS-sw-cache-*). The old
// index.pck is a single full pack and does not map to the new core/media split,
// but index.wasm is often unchanged. Only reuse a legacy response if its SHA-256
// matches the new manifest: even if an old HTTP cache was stale, it can never
// poison the new content-addressed cache.
async function migrateLegacyCache(cache) {
	const legacyNames = (await caches.keys()).filter((name) => name.startsWith(LEGACY_CACHE_PREFIX));
	if (!legacyNames.length) {
		return;
	}
	for (const name of legacyNames) {
		let legacyCache;
		try {
			legacyCache = await caches.open(name);
		} catch (err) {
			continue;
		}
		for (const [path, entry] of Object.entries(EARTHS_ASSETS)) {
			if (entry.boot || path.endsWith('.pck')) {
				continue;
			}
			const key = assetKey(path, entry.hash);
			if (await cache.match(key)) {
				continue;
			}
			try {
				const legacy = await legacyCache.match(new URL(path, SCOPE).href);
				if (!legacy || !legacy.ok) {
					continue;
				}
				const buffer = await legacy.arrayBuffer();
				const digest = await crypto.subtle.digest('SHA-256', buffer);
				if (bytesToHex(digest) !== entry.hash) {
					continue;
				}
				await cache.put(key, new Response(buffer, {
					status: legacy.status,
					statusText: legacy.statusText,
					headers: legacy.headers,
				}));
				console.log('EARTHS: reused legacy cached ' + path);
			} catch (err) {
				console.warn('EARTHS: legacy cache migration skipped for ' + path, err);
			}
		}
	}
}

async function cacheEntry(cache, path) {
	const entry = EARTHS_ASSETS[path];
	if (!entry) {
		return null;
	}
	return cache.match(assetKey(path, entry.hash));
}

async function fetchAsset(request, path, cache) {
	const entry = EARTHS_ASSETS[path];
	if (!entry) {
		throw new Error('Not in manifest: ' + path);
	}
	const key = assetKey(path, entry.hash);
	let promise = inflight.get(key);
	if (!promise) {
		promise = (async () => {
			// cache: 'reload' bypasses GitHub Pages' 10-minute HTTP cache. This is
			// only used on a content-hash cache miss, so unchanged files are not
			// downloaded at all.
			const network = await fetch(request, { cache: 'reload' });
			if (!network.ok) {
				throw new Error('Failed loading ' + path + ': HTTP ' + network.status);
			}
			await cache.put(key, network.clone());
			return network;
		})();
		inflight.set(key, promise);
		promise.finally(() => inflight.delete(key)).catch(() => {});
	}
	const response = await promise;
	return ensureCrossOriginIsolationHeaders(response.clone());
}

async function getAsset(request, path) {
	const entry = EARTHS_ASSETS[path];
	const cache = await caches.open(CACHE_NAME);
	const cached = await cache.match(assetKey(path, entry.hash));
	if (cached) {
		return ensureCrossOriginIsolationHeaders(cached);
	}
	return fetchAsset(request, path, cache);
}

async function serveNavigation() {
	const cache = await caches.open(CACHE_NAME);
	const entry = EARTHS_ASSETS['index.html'];
	if (entry) {
		const cached = await cache.match(assetKey('index.html', entry.hash));
		if (cached) {
			return ensureCrossOriginIsolationHeaders(cached);
		}
		const htmlRequest = new Request(new URL('index.html', SCOPE).href, { cache: 'reload' });
		try {
			return await fetchAsset(htmlRequest, 'index.html', cache);
		} catch (err) {
			console.error('EARTHS: index.html unavailable:', err);
		}
	}
	const offline = await cacheEntry(cache, OFFLINE_PAGE);
	if (offline) {
		return ensureCrossOriginIsolationHeaders(offline);
	}
	return new Response('EARTHS is offline. Reconnect and reload to finish installing the update.', {
		status: 503,
		headers: { 'Content-Type': 'text/plain; charset=utf-8' },
	});
}

self.addEventListener('install', (event) => {
	event.waitUntil((async () => {
		const cache = await caches.open(CACHE_NAME);
		await self.skipWaiting();
		const bootFiles = Object.keys(EARTHS_ASSETS).filter((path) => EARTHS_ASSETS[path].boot);
		for (const path of bootFiles) {
			const entry = EARTHS_ASSETS[path];
			const key = assetKey(path, entry.hash);
			if (await cache.match(key)) {
				continue;
			}
			const request = new Request(new URL(path, SCOPE).href, { cache: 'reload' });
			const response = await fetch(request, { cache: 'reload' });
			if (!response.ok) {
				throw new Error('Precache failed for ' + path + ': HTTP ' + response.status);
			}
			await cache.put(key, response);
		}
		await migrateLegacyCache(cache).catch((err) => console.warn('EARTHS: legacy cache migration failed', err));
	})());
});

self.addEventListener('activate', (event) => {
	event.waitUntil((async () => {
		// The previous Godot-generated workers used a per-build cache name. Drop
		// those caches, then prune this persistent content-addressed cache down
		// to exactly the files needed by the current build.
		for (const name of await caches.keys()) {
			if (name.startsWith(LEGACY_CACHE_PREFIX) || (name.startsWith('earths-pwa-') && name !== CACHE_NAME)) {
				await caches.delete(name);
			}
		}
		const cache = await caches.open(CACHE_NAME);
		const wanted = new Set(Object.keys(EARTHS_ASSETS).map((path) => assetKey(path, EARTHS_ASSETS[path].hash)));
		for (const request of await cache.keys()) {
			if (!wanted.has(request.url)) {
				await cache.delete(request);
			}
		}
		if ('navigationPreload' in self.registration) {
			await self.registration.navigationPreload.disable().catch(() => {});
		}
		await self.clients.claim();
	})());
});

self.addEventListener('fetch', (event) => {
	const request = event.request;
	if (request.method !== 'GET') {
		return;
	}
	const url = new URL(request.url);
	if (url.origin !== self.location.origin) {
		return;
	}
	if (request.mode === 'navigate') {
		event.respondWith(serveNavigation());
		return;
	}
	const path = relativePath(request.url);
	if (!path || !hasAsset(path)) {
		return;
	}
	// Range is not used by Godot's loader; let the network handle any ranged
	// request rather than risk caching a partial response.
	if (request.headers.has('range')) {
		return;
	}
	event.respondWith(getAsset(request, path));
});

self.addEventListener('message', (event) => {
	if (event.origin !== self.origin) {
		return;
	}
	const message = event.data || '';
	if (message === 'clear') {
		event.waitUntil(caches.delete(CACHE_NAME));
	}
});

void EARTHS_BUILD;
