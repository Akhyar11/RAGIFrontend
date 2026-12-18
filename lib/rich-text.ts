/**
 * Utilitas teks kaya (WYSIWYG) untuk konten yang tampil ke pengguna lain, mis. soal CBT.
 * Daftar putih tag tanpa atribut sama dengan penyaring di backend (App\Support\RichTextSanitizer),
 * sehingga tampilan editor, penyimpanan, dan layar ujian konsisten.
 */

const ALLOWED_TAGS = new Set([
  'P', 'DIV', 'BR', 'B', 'STRONG', 'I', 'EM', 'U', 'S', 'SUB', 'SUP',
  'UL', 'OL', 'LI', 'BLOCKQUOTE', 'SPAN', 'CODE', 'PRE',
]);

// Elemen berbahaya dibuang beserta isinya (bukan sekadar dibuka bungkusnya).
const DROP_WITH_CONTENT = new Set([
  'SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'NOSCRIPT', 'TEMPLATE', 'SVG', 'MATH', 'LINK', 'META', 'FORM', 'TEXTAREA', 'SELECT', 'BUTTON',
]);

const HTML_TAG_PATTERN = /<\/?[a-z][\s\S]*>/i;

/** True bila teks berisi markup HTML (data lama berupa teks biasa bernilai false). */
export function isRichHtml(value: string | null | undefined): boolean {
  return HTML_TAG_PATTERN.test(String(value ?? ''));
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function cleanNode(node: Node, doc: Document): Node | null {
  if (node.nodeType === Node.TEXT_NODE) return doc.createTextNode(node.textContent ?? '');
  if (node.nodeType !== Node.ELEMENT_NODE) return null;

  const el = node as Element;
  const tag = el.tagName.toUpperCase();
  if (DROP_WITH_CONTENT.has(tag)) return null;

  const fragment = doc.createDocumentFragment();
  el.childNodes.forEach((child) => {
    const cleaned = cleanNode(child, doc);
    if (cleaned) fragment.appendChild(cleaned);
  });

  if (!ALLOWED_TAGS.has(tag)) return fragment; // buka bungkus, pertahankan isi
  const out = doc.createElement(tag.toLowerCase()); // tanpa atribut apa pun
  out.appendChild(fragment);
  return out;
}

/** Bersihkan HTML ke daftar putih tag tanpa atribut. Di server (tanpa DOM) hanya teks yang dikembalikan. */
export function sanitizeRichHtml(html: string | null | undefined): string {
  const raw = String(html ?? '');
  if (!raw) return '';
  if (typeof window === 'undefined' || typeof DOMParser === 'undefined') {
    return escapeHtml(raw.replace(/<[^>]*>/g, ''));
  }
  const parsed = new DOMParser().parseFromString(raw, 'text/html');
  const container = parsed.createElement('div');
  parsed.body.childNodes.forEach((child) => {
    const cleaned = cleanNode(child, parsed);
    if (cleaned) container.appendChild(cleaned);
  });
  return container.innerHTML;
}

/** Teks polos (untuk pratinjau satu baris/daftar). */
export function richTextToPlain(html: string | null | undefined): string {
  const raw = String(html ?? '');
  if (!isRichHtml(raw)) return raw;
  if (typeof window === 'undefined' || typeof DOMParser === 'undefined') {
    return raw.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  }
  const parsed = new DOMParser().parseFromString(
    raw.replace(/<\/(p|div|li|blockquote)>|<br\s*\/?>/gi, ' '),
    'text/html',
  );
  return (parsed.body.textContent ?? '').replace(/\s+/g, ' ').trim();
}
