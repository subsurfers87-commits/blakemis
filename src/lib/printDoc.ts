export function esc(v: unknown) {
  return String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

/** Prints a standalone document (not the app page) via a hidden iframe. */
export function printDocument(title: string, body: string, landscape = true) {
  const frame = document.createElement("iframe");
  frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0";
  document.body.appendChild(frame);
  const doc = frame.contentDocument!;
  doc.open();
  doc.write(`<!doctype html><html><head><title>${esc(title)}</title><style>
    @page { size: A4 ${landscape ? "landscape" : "portrait"}; margin: 12mm; }
    body { font-family: Arial, Helvetica, sans-serif; color: #111; font-size: 12px; }
    h1 { font-size: 18px; margin: 0 0 4px; } .meta { margin: 0 0 10px; color: #444; }
    table { width: 100%; border-collapse: collapse; table-layout: fixed; }
    th, td { border: 1px solid #555; padding: 4px 6px; text-align: left; vertical-align: top; }
    th { background: #eee; } td.box { height: 22px; } .small { font-size: 10px; color: #444; }
    tr { page-break-inside: avoid; }
  </style></head><body>${body}</body></html>`);
  doc.close();
  setTimeout(() => {
    frame.contentWindow?.focus();
    frame.contentWindow?.print();
    setTimeout(() => frame.remove(), 1000);
  }, 200);
}
