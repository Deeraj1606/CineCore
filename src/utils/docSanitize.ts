/**
 * Lightweight client-side HTML sanitizer & plain-text converters for the
 * Google Docs-style Normal Doc editor. Keeps safe formatting tags and strips
 * scripts, event handlers, and dangerous URLs.
 */

const ALLOWED_TAGS = new Set([
  'P', 'DIV', 'BR', 'SPAN', 'H1', 'H2', 'H3', 'H4', 'BLOCKQUOTE',
  'B', 'STRONG', 'I', 'EM', 'U', 'S', 'STRIKE', 'SUB', 'SUP', 'CODE', 'PRE',
  'UL', 'OL', 'LI', 'HR', 'A', 'TABLE', 'THEAD', 'TBODY', 'TR', 'TH', 'TD',
  'FONT', 'LABEL', 'INPUT',
]);

export function sanitizeDocHtml(raw: string): string {
  if (!raw) return '';
  if (typeof DOMParser === 'undefined') {
    return raw.replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '');
  }
  const parser = new DOMParser();
  const doc = parser.parseFromString(`<div>${raw}</div>`, 'text/html');
  const root = doc.body.firstElementChild;
  if (!root) return '';

  const walk = (node: Element) => {
    const children = Array.from(node.children);
    for (const child of children) {
      const tag = child.tagName.toUpperCase();
      if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'IFRAME' || tag === 'OBJECT' || tag === 'EMBED') {
        child.remove();
        continue;
      }
      if (!ALLOWED_TAGS.has(tag)) {
        // Unwrap unknown tags while keeping their text/children
        walk(child);
        const frag = doc.createDocumentFragment();
        while (child.firstChild) frag.appendChild(child.firstChild);
        child.replaceWith(frag);
        continue;
      }
      for (const attr of Array.from(child.attributes)) {
        const name = attr.name.toLowerCase();
        if (name.startsWith('on')) {
          child.removeAttribute(attr.name);
        } else if (name === 'href') {
          const val = attr.value.trim().toLowerCase();
          if (val.startsWith('javascript:') || val.startsWith('data:')) {
            child.removeAttribute(attr.name);
          } else {
            child.setAttribute('rel', 'noopener noreferrer');
            child.setAttribute('target', '_blank');
          }
        } else if (name === 'type' && tag === 'INPUT') {
          if (attr.value.toLowerCase() !== 'checkbox') child.removeAttribute(attr.name);
        } else if (!['style', 'color', 'face', 'size', 'checked', 'data-check', 'rel', 'target', 'colspan', 'rowspan'].includes(name)) {
          child.removeAttribute(attr.name);
        }
      }
      walk(child);
    }
  };
  walk(root);
  return root.innerHTML;
}

export function plainTextToHtml(text: string): string {
  if (!text.trim()) return '<p><br></p>';
  const esc = (s: string) =>
    s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return text
    .split(/\n{2,}/)
    .map((para) => `<p>${esc(para).replace(/\n/g, '<br>')}</p>`)
    .join('');
}

export function htmlToPlainText(html: string): string {
  if (!html) return '';
  if (typeof DOMParser === 'undefined') {
    return html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  }
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, 'text/html');
  doc.querySelectorAll('br').forEach((br) => br.replaceWith('\n'));
  doc.querySelectorAll('p, div, h1, h2, h3, h4, li, blockquote, tr').forEach((el) => {
    el.append('\n');
  });
  return (doc.body.textContent || '').replace(/\n{3,}/g, '\n\n').trim();
}

export function htmlToMarkdown(html: string, title = ''): string {
  const head = title ? `# ${title}\n\n` : '';
  if (!html || typeof DOMParser === 'undefined') return head + htmlToPlainText(html);
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const convert = (node: Node): string => {
    if (node.nodeType === Node.TEXT_NODE) return node.textContent || '';
    if (node.nodeType !== Node.ELEMENT_NODE) return '';
    const el = node as HTMLElement;
    const tag = el.tagName.toUpperCase();
    const inner = Array.from(el.childNodes).map(convert).join('');
    switch (tag) {
      case 'H1': return `# ${inner.trim()}\n\n`;
      case 'H2': return `## ${inner.trim()}\n\n`;
      case 'H3': return `### ${inner.trim()}\n\n`;
      case 'H4': return `#### ${inner.trim()}\n\n`;
      case 'B':
      case 'STRONG': return `**${inner}**`;
      case 'I':
      case 'EM': return `*${inner}*`;
      case 'S':
      case 'STRIKE': return `~~${inner}~~`;
      case 'CODE': return `\`${inner}\``;
      case 'BLOCKQUOTE': return `> ${inner.trim()}\n\n`;
      case 'HR': return `\n---\n\n`;
      case 'BR': return '\n';
      case 'LI': return `- ${inner.trim()}\n`;
      case 'UL':
      case 'OL': return `${inner}\n`;
      case 'A': return `[${inner}](${el.getAttribute('href') || ''})`;
      case 'P':
      case 'DIV': return `${inner.trim()}\n\n`;
      default: return inner;
    }
  };
  return (head + Array.from(doc.body.childNodes).map(convert).join('')).replace(/\n{3,}/g, '\n\n').trim();
}

export function buildExportHtmlDoc(title: string, bodyHtml: string, wordMode = false): string {
  const safeTitle = title.replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const xmlns = wordMode
    ? ` xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"`
    : '';
  return `<!DOCTYPE html>
<html lang="en"${xmlns}>
<head>
<meta charset="utf-8" />
<title>${safeTitle}</title>
<style>
  body { font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; color: #111; line-height: 1.65; max-width: 740px; margin: 40px auto; padding: 0 24px; }
  h1 { font-size: 28px; margin: 0 0 12px; }
  h2 { font-size: 21px; margin: 24px 0 10px; }
  h3 { font-size: 17px; margin: 18px 0 8px; }
  blockquote { border-left: 3px solid #999; margin: 14px 0; padding: 4px 14px; color: #444; }
  hr { border: none; border-top: 1px solid #ddd; margin: 22px 0; }
  table { border-collapse: collapse; width: 100%; margin: 14px 0; }
  td, th { border: 1px solid #ccc; padding: 6px 10px; }
</style>
</head>
<body>${bodyHtml}</body>
</html>`;
}
