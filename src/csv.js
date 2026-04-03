function escapeField(value) {
  const s = String(value ?? '');
  if (/[",\r\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

const HEADERS = [
  'horodatage',
  'ean13',
  'nom',
  'marque',
  'quantite',
  'categories',
  'nutriscore',
  'statut',
  'detail_erreur',
];

/**
 * @param {Array<Record<string, string>>} rows
 */
export function buildCsv(rows) {
  const lines = [HEADERS.join(',')];
  for (const r of rows) {
    lines.push(
      HEADERS.map((h) => escapeField(r[h] ?? '')).join(',')
    );
  }
  return lines.join('\r\n');
}
