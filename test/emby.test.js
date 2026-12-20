import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import { listEmbyLibraries, refreshEmby, refreshEmbyLibrary } from '../src/emby.js';

test('Emby 媒体库列表与指定库刷新使用正确接口', async () => {
  const requests = [];
  const server = http.createServer((req, res) => {
    requests.push({ method: req.method, url: req.url });
    if (req.url.startsWith('/emby/Library/VirtualFolders')) {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify([
        { ItemId: 'lib-movies', Name: '电影', CollectionType: 'movies', Locations: ['/strm/Movies'] },
        { ItemId: 'lib-tv', Name: '剧集', CollectionType: 'tvshows', Locations: ['/strm/TV'] },
      ]));
      return;
    }
    if (req.url.startsWith('/emby/Items/lib-movies/Refresh')) {
      res.writeHead(204);
      res.end();
      return;
    }
    if (req.url.startsWith('/emby/Library/Refresh')) {
      res.writeHead(204);
      res.end();
      return;
    }
    res.writeHead(404);
    res.end();
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    const libraries = await listEmbyLibraries({ url: base, apiKey: 'test-key' });
    assert.deepEqual(libraries.map((item) => item.id), ['lib-movies', 'lib-tv']);
    assert.equal(libraries[0].name, '电影');
    assert.deepEqual(libraries[0].locations, ['/strm/Movies']);

    await refreshEmbyLibrary({ url: base, apiKey: 'test-key', libraryId: 'lib-movies' });
    await refreshEmby({ url: base, apiKey: 'test-key' });
    assert.ok(requests.some((item) => item.method === 'GET' && item.url.includes('/emby/Library/VirtualFolders')));
    assert.ok(requests.some((item) => item.method === 'POST'
      && item.url.includes('/emby/Items/lib-movies/Refresh')
      && item.url.includes('Recursive=true')
      && item.url.includes('api_key=test-key')));
    assert.ok(requests.some((item) => item.method === 'POST' && item.url.includes('/emby/Library/Refresh')));
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
