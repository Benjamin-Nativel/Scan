const BASE = 'https://world.openfoodfacts.org/api/v0/product';

/**
 * Récupère les infos produit depuis Open Food Facts (gratuit, sans clé).
 * @param {string} ean
 * @returns {Promise<{ ok: boolean, data?: object, error?: string }>}
 */
export async function fetchOpenFoodFacts(ean) {
  const controller = new AbortController();
  const t = setTimeout(() => controller.abort(), 12000);
  try {
    const res = await fetch(`${BASE}/${encodeURIComponent(ean)}.json`, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return { ok: false, error: `HTTP ${res.status}` };
    const json = await res.json();
    if (json.status !== 1 || !json.product) {
      return { ok: false, error: 'Produit introuvable dans la base' };
    }
    const p = json.product;
    return {
      ok: true,
      data: {
        nom: p.product_name || '',
        marque: p.brands || '',
        quantite: p.quantity || '',
        categories: p.categories || '',
        nutriscore: p.nutriscore_grade || '',
        code: p.code || ean,
      },
    };
  } catch (e) {
    if (e.name === 'AbortError') return { ok: false, error: 'Délai dépassé' };
    return { ok: false, error: e.message || String(e) };
  } finally {
    clearTimeout(t);
  }
}
