import { useCallback, useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { isValidEan13 } from './ean13.js';
import { fetchOpenFoodFacts } from './openFoodFacts.js';
import { buildCsv } from './csv.js';

const SCAN_DEBOUNCE_MS = 1800;

function nowIso() {
  return new Date().toISOString();
}

export default function App() {
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState(null);
  const [rows, setRows] = useState([]);
  const [busy, setBusy] = useState(false);
  const html5Ref = useRef(null);
  const lastScanRef = useRef({ code: '', at: 0 });
  const readerId = 'qr-reader';

  const stopScanner = useCallback(async () => {
    const h = html5Ref.current;
    if (!h) return;
    try {
      await h.stop();
    } catch {
      /* déjà arrêté */
    }
    try {
      h.clear();
    } catch {
      /* */
    }
    html5Ref.current = null;
    setScanning(false);
  }, []);

  const startScanner = useCallback(async () => {
    setError(null);
    await stopScanner();
    const el = document.getElementById(readerId);
    if (!el) return;
    const h = new Html5Qrcode(readerId, { verbose: false });
    html5Ref.current = h;
    const scanConfig = {
      fps: 12,
      qrbox: (viewfinderWidth, viewfinderHeight) => {
        const minEdge = Math.min(viewfinderWidth, viewfinderHeight);
        const size = Math.floor(minEdge * 0.72);
        return { width: size, height: Math.floor(size * 0.45) };
      },
      aspectRatio: 1.777,
    };

    const onScan = async (decodedText) => {
      const digits = String(decodedText).replace(/\D/g, '');
      if (digits.length !== 13 || !isValidEan13(digits)) return;
      const t = Date.now();
      if (
        lastScanRef.current.code === digits &&
        t - lastScanRef.current.at < SCAN_DEBOUNCE_MS
      ) {
        return;
      }
      lastScanRef.current = { code: digits, at: t };
      setBusy(true);
      const ts = nowIso();
      const off = await fetchOpenFoodFacts(digits);
      const baseRow = {
        horodatage: ts,
        ean13: digits,
        nom: '',
        marque: '',
        quantite: '',
        categories: '',
        nutriscore: '',
        statut: '',
        detail_erreur: '',
      };
      if (off.ok && off.data) {
        baseRow.nom = off.data.nom;
        baseRow.marque = off.data.marque;
        baseRow.quantite = off.data.quantite;
        baseRow.categories = off.data.categories;
        baseRow.nutriscore = off.data.nutriscore;
        baseRow.statut = 'ok';
      } else {
        baseRow.statut = 'donnees_indisponibles';
        baseRow.detail_erreur = off.error || '';
      }
      setRows((prev) => [baseRow, ...prev]);
      setBusy(false);
    };

    try {
      try {
        await h.start({ facingMode: 'environment' }, scanConfig, onScan, () => {});
      } catch {
        const cams = await Html5Qrcode.getCameras();
        if (!cams?.length) throw new Error('Aucune caméra détectée');
        await h.start(cams[cams.length - 1].id, scanConfig, onScan, () => {});
      }
      setScanning(true);
    } catch (e) {
      setError(e.message || String(e));
      html5Ref.current = null;
    }
  }, [stopScanner]);

  useEffect(() => {
    return () => {
      const h = html5Ref.current;
      if (h) {
        h.stop().catch(() => {});
        html5Ref.current = null;
      }
    };
  }, []);

  const exportCsv = async () => {
    const text = buildCsv(rows);
    if (window.electronAPI?.saveCsv) {
      const r = await window.electronAPI.saveCsv(text);
      if (!r?.ok && r?.error) setError(r.error);
    } else {
      const blob = new Blob([`\uFEFF${text}`], { type: 'text/csv;charset=utf-8' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `scans-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(a.href);
    }
  };

  const clearList = () => setRows([]);

  return (
    <div className="app">
      <header className="header">
        <h1>Scan JR</h1>
        <p className="subtitle">EAN-13 → Open Food Facts → CSV</p>
      </header>

      <section className="scanner-section">
        <div id={readerId} className="reader" />
        {!scanning && (
          <div className="reader-placeholder">
            <p>Caméra inactive</p>
          </div>
        )}
        <div className="actions">
          {!scanning ? (
            <button type="button" className="btn primary" onClick={startScanner}>
              Démarrer le scan
            </button>
          ) : (
            <button type="button" className="btn secondary" onClick={stopScanner}>
              Arrêter
            </button>
          )}
        </div>
        {error && <p className="msg error">{error}</p>}
        {busy && <p className="msg busy">Récupération des données…</p>}
      </section>

      <section className="list-section">
        <div className="list-toolbar">
          <span className="count">{rows.length} scan(s)</span>
          <button
            type="button"
            className="btn small"
            onClick={exportCsv}
            disabled={rows.length === 0}
          >
            Exporter CSV
          </button>
          <button
            type="button"
            className="btn small ghost"
            onClick={clearList}
            disabled={rows.length === 0}
          >
            Vider
          </button>
        </div>
        <ul className="scan-list">
          {rows.map((r, i) => (
            <li key={`${r.horodatage}-${r.ean13}-${i}`} className="scan-item">
              <strong className="ean">{r.ean13}</strong>
              <span className="meta">
                {r.nom || '—'}
                {r.marque ? ` · ${r.marque}` : ''}
              </span>
              <span className={`badge ${r.statut === 'ok' ? 'ok' : 'warn'}`}>
                {r.statut === 'ok' ? 'OK' : 'Sans fiche'}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
