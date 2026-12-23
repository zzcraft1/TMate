import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { clearLegacyMapSettings } from '../lib/distribution.ts';
import { createServer } from 'vite';

void test('vivo removes old map settings and keeps language and connections', () => {
  const keys = new Set([
    'tmate-map-provider',
    'tmate-osm-style',
    'tmate-amap-key',
    'tmate-amap-regeo-v1',
    'tmate-language',
    'tmate-saas-url',
  ]);
  clearLegacyMapSettings({ removeItem: (k) => keys.delete(k) });
  assert.deepEqual([...keys], ['tmate-language', 'tmate-saas-url']);
});

for (const platform of ['vivo', 'harmony']) {
  void test(`${platform} rejects map paths before any cloud, Grafana or self-hosted transport`, async (t) => {
    const app = await createServer({
      root: process.cwd(),
      configFile: false,
      appType: 'custom',
      define: {
        __TMATE_VIVO__: String(platform === 'vivo'),
        __TMATE_HARMONY__: String(platform === 'harmony'),
      },
      server: { middlewareMode: true, watch: null, ws: false },
      optimizeDeps: { noDiscovery: true, include: [] },
    });
    t.after(() => app.close());
    const {
      api: channelApi,
      normalizeBase,
      normalizeGrafanaBase,
    } = await app.ssrLoadModule('/lib/api.ts');
    if (platform === 'harmony') {
      for (const normalize of [normalizeBase, normalizeGrafanaBase]) {
        assert.throws(() => normalize('http://localhost:3000'), /HTTPS/);
        assert.equal(
          normalize('https://service.example/'),
          'https://service.example',
        );
      }
    }
    const request = t.mock.method(globalThis, 'fetch', async () =>
      Response.json({}),
    );
    for (const mode of ['saas', 'server', 'grafana']) {
      const connection = {
        mode,
        base: 'https://tmate.cloud',
        key: '',
        session: 1,
      };
      for (const path of [
        '/cars/1/drives/2/map?focus=route',
        '/cars/1/drives/2/map',
        '/cars/1/drives/2/map/',
      ]) {
        await assert.rejects(
          channelApi(connection, path),
          /数据服务暂时不可用/,
        );
      }
    }
    assert.equal(request.mock.callCount(), 0);
  });
}

void test('vivo local policy has 16 complete translations without other channels or tile providers', () => {
  const dir = 'android/app/src/vivo/';
  const policies = [
    dir + 'PRIVACY.md',
    ...readdirSync(dir + 'assets/privacy')
      .filter((x) => x.endsWith('.txt'))
      .map((x) => dir + 'assets/privacy/' + x),
  ];
  assert.equal(policies.length, 16);
  for (const path of policies) {
    const text = readFileSync(path, 'utf8');
    assert.equal(text.trim().split(/\r?\n\r?\n/).length, 28, path);
    for (const word of [
      'vivo',
      '贵州不够科技有限公司',
      'chinabugotech@gmail.com',
      'Grafana',
      'TMate Cloud',
    ])
      assert.ok(text.includes(word), path + ' ' + word);
    assert.doesNotMatch(
      text,
      /Xiaomi|小米|Google Play|openstreetmap|cartocdn|restapi\.amap/i,
    );
  }
});

for (const platform of ['vivo', 'harmony']) {
  void test(`${platform} renders statistics and no map controls for every connection, even with old preferences`, async (t) => {
    const { createElement: h } = await import('react');
    const { renderToStaticMarkup } = await import('react-dom/server');
    const { QueryClient, QueryClientProvider } =
      await import('@tanstack/react-query');
    const { default: react } = await import('@vitejs/plugin-react');
    const app = await createServer({
      root: process.cwd(),
      configFile: false,
      appType: 'custom',
      plugins: [react()],
      resolve: { alias: { '@': process.cwd() } },
      define: {
        __TMATE_VIVO__: String(platform === 'vivo'),
        __TMATE_HARMONY__: String(platform === 'harmony'),
      },
      server: { middlewareMode: true, watch: null, ws: false },
      optimizeDeps: { noDiscovery: true, include: [] },
    });
    t.after(() => app.close());
    const { ConnectionSettings } = await app.ssrLoadModule(
      '/components/connection-settings.tsx',
    );
    const { RecordDetailPane } = await app.ssrLoadModule(
      '/components/record-detail.tsx',
    );
    const { makeDemo } = await app.ssrLoadModule('/lib/data.ts');
    const { demoTrack } = await app.ssrLoadModule('/lib/demo-samples.ts');
    const { demoDriveDetail } = await app.ssrLoadModule('/lib/drive-detail.ts');
    const record = makeDemo(1).drives[0];
    for (const connection of [
      null,
      { mode: 'saas', base: 'https://tmate.cloud', session: 1 },
      { mode: 'saas', base: 'https://cloud.example', session: 2 },
      { mode: 'grafana', base: 'https://grafana.example', session: 3 },
      { mode: 'server', base: 'https://server.example', session: 4 },
    ]) {
      const client = new QueryClient();
      client.setQueryData(
        ['detail', connection?.session, 1, 'drive', record.id],
        demoTrack(record),
      );
      client.setQueryData(
        ['drive-telemetry', connection?.session, 1, record.id],
        demoDriveDetail(record),
      );
      const props = {
        connection,
        currency: 'CNY',
        carId: 1,
        mapProvider: 'amap',
        osmStyle: 'voyager',
        amapKey: 'a'.repeat(32),
      };
      const html = renderToStaticMarkup(
        h(
          QueryClientProvider,
          { client },
          h(ConnectionSettings, {
            ...props,
            localService: true,
            onEnterDemo: () => {},
            electricityPrice: '',
            allowUpdateCheck: false,
          }),
          h(RecordDetailPane, {
            ...props,
            kind: 'drives',
            detail: { type: 'drive', record },
          }),
        ),
      );
      assert.match(html, /settings-tab-source/);
      assert.match(html, /settings-tab-version/);
      assert.match(html, /Trip metrics/);
      assert.match(html, /Trip charts/);
      assert.match(html, /1\.68/);
      if (!connection) assert.match(html, /Try demo/);
      assert.doesNotMatch(
        html,
        /settings-tab-map|trip-map|amap-route|OpenStreetMap|cartocdn|restapi\.amap/,
      );
      assert.equal(
        client
          .getQueryCache()
          .getAll()
          .some((q) => ['trip-map', 'amap-endpoints'].includes(q.queryKey[0])),
        false,
      );
      client.clear();
    }
  });
}
