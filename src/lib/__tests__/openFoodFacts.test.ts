import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { lookupBarcode } from '../openFoodFacts';

// No network in tests: replace fetch with a fake that returns what each test needs.
const realFetch = globalThis.fetch;
let lastUrl = '';
function fakeFetch(status: number, body?: unknown) {
  globalThis.fetch = (async (url: string) => {
    lastUrl = String(url);
    return { ok: status >= 200 && status < 300, status, json: async () => body } as Response;
  }) as typeof fetch;
}
afterEach(() => {
  globalThis.fetch = realFetch;
});

const product = (p: Record<string, unknown>) => ({ status: 1, product: p });

describe('barcode lookup', () => {
  test('a dairy product goes in the fridge', async () => {
    fakeFetch(200, product({ product_name: 'Greek yogurt', brands: 'Fage, Other', quantity: '500 g', categories_tags: ['en:dairies', 'en:yogurts'], image_front_small_url: 'https://img/x.jpg' }));
    assert.deepEqual(await lookupBarcode('5201054017289'), {
      status: 'found',
      product: { barcode: '5201054017289', name: 'Greek yogurt', brand: 'Fage', quantity: '500 g', category: 'Dairy', place: 'fridge', imageUrl: 'https://img/x.jpg' },
    });
    assert.match(lastUrl, /\/api\/v2\/product\/5201054017289\.json/);
  });

  test('frozen food goes in the freezer, even if it is also meat', async () => {
    fakeFetch(200, product({ product_name: 'Chicken nuggets', categories_tags: ['en:frozen-foods', 'en:chicken'] }));
    const r = await lookupBarcode('1');
    assert.equal(r.status === 'found' && r.product.place, 'freezer');
    assert.equal(r.status === 'found' && r.product.category, 'Frozen');
  });

  test('cupboard food goes in the pantry; unknown categories default to the fridge', async () => {
    fakeFetch(200, product({ product_name: 'Penne', categories_tags: ['en:pastas'] }));
    const pasta = await lookupBarcode('2');
    assert.equal(pasta.status === 'found' && pasta.product.place, 'pantry');
    fakeFetch(200, product({ product_name: 'Mystery' }));
    const other = await lookupBarcode('3');
    assert.equal(other.status === 'found' && other.product.place, 'fridge');
    assert.equal(other.status === 'found' && other.product.category, undefined);
  });

  test('falls back to the English name and trims it', async () => {
    fakeFetch(200, product({ product_name: '', product_name_en: '  Oat milk ' }));
    const r = await lookupBarcode('4');
    assert.equal(r.status === 'found' && r.product.name, 'Oat milk');
  });

  test('not found: 404, unknown product, or no name', async () => {
    fakeFetch(404);
    assert.deepEqual(await lookupBarcode('5'), { status: 'not_found' });
    fakeFetch(200, { status: 0 });
    assert.deepEqual(await lookupBarcode('6'), { status: 'not_found' });
    fakeFetch(200, product({ product_name: '   ' }));
    assert.deepEqual(await lookupBarcode('7'), { status: 'not_found' });
  });

  test('server errors and no connection are reported as errors', async () => {
    fakeFetch(503);
    assert.deepEqual(await lookupBarcode('8'), { status: 'error' });
    globalThis.fetch = (async () => {
      throw new TypeError('Network request failed');
    }) as typeof fetch;
    assert.deepEqual(await lookupBarcode('9'), { status: 'error' });
  });

  test('gives up after the timeout', async () => {
    globalThis.fetch = ((_url: string, init?: RequestInit) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => reject(new Error('aborted')));
      })) as typeof fetch;
    const started = Date.now();
    assert.deepEqual(await lookupBarcode('10', 50), { status: 'error' });
    assert.ok(Date.now() - started < 1000);
  });

  test('odd characters in a code are made safe for the URL', async () => {
    fakeFetch(404);
    await lookupBarcode('12/34?x');
    assert.match(lastUrl, /product\/12%2F34%3Fx\.json/);
  });
});
