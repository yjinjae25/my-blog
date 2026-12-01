// 의존성 없는 간단한 마크다운 파서.
// 지원: frontmatter, 제목, 문단, 강조, 인라인/펜스 코드, 링크, 이미지,
//       목록(중첩/체크박스), 인용, 표, 구분선.
// 모든 텍스트는 HTML 이스케이프 후 변환하며, 위험한 URL 스킴은 차단한다.

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export function escapeHtml(s) {
  return s.replace(/[&<>"']/g, (c) => ESCAPES[c]);
}

/** ---로 둘러싸인 frontmatter를 분리한다. */
export function parseFrontmatter(src) {
  const text = src.replace(/^﻿/, '').replace(/\r\n?/g, '\n');
  const m = text.match(/^---\n([\s\S]*?)\n---\n?/);
  if (!m) return { meta: {}, body: text };

  const meta = {};
  for (const line of m[1].split('\n')) {
    const kv = line.match(/^([\w-]+)\s*:\s*(.*)$/);
    if (!kv) continue;
    const value = kv[2].trim();
    meta[kv[1]] = /^\[.*\]$/.test(value)
      ? value
          .slice(1, -1)
          .split(',')
          .map((v) => unquote(v.trim()))
          .filter(Boolean)
      : unquote(value);
  }
  return { meta, body: text.slice(m[0].length) };
}

function unquote(v) {
  return v.replace(/^(['"])(.*)\1$/, '$2');
}

/** 마크다운 문자열을 HTML 문자열로 변환한다. */
export function renderMarkdown(src) {
  const lines = src.replace(/\r\n?/g, '\n').split('\n');
  return renderBlocks(lines, { ids: new Map() });
}

// ---------- 블록 ----------
const LIST_RE = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/;
const HR_RE = /^\s{0,3}([-*_])(\s*\1){2,}\s*$/;
const HEADING_RE = /^(#{1,6})\s+(.+?)(?:\s+#+)?\s*$/;
const FENCE_RE = /^\s*(```|~~~)\s*([\w+#-]*)/;
const QUOTE_RE = /^\s{0,3}>/;
const TABLE_SEP_RE = /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/;

function isBlockStart(line) {
  return (
    FENCE_RE.test(line) ||
    HEADING_RE.test(line) ||
    HR_RE.test(line) ||
    QUOTE_RE.test(line) ||
    LIST_RE.test(line)
  );
}

function renderBlocks(lines, ctx) {
  const out = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) {
      i++;
      continue;
    }

    let m = line.match(FENCE_RE);
    if (m) {
      const [, fence, lang] = m;
      const buf = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith(fence)) buf.push(lines[i++]);
      i++; // 닫는 펜스
      const cls = lang ? ` class="language-${escapeHtml(lang)}"` : '';
      out.push(`<pre><code${cls}>${escapeHtml(buf.join('\n'))}</code></pre>`);
      continue;
    }

    m = line.match(HEADING_RE);
    if (m) {
      const level = m[1].length;
      out.push(`<h${level} id="${headingId(m[2], ctx)}">${inline(m[2])}</h${level}>`);
      i++;
      continue;
    }

    if (HR_RE.test(line)) {
      out.push('<hr>');
      i++;
      continue;
    }

    if (QUOTE_RE.test(line)) {
      const buf = [];
      while (i < lines.length && QUOTE_RE.test(lines[i])) {
        buf.push(lines[i].replace(/^\s{0,3}>\s?/, ''));
        i++;
      }
      out.push(`<blockquote>${renderBlocks(buf, ctx)}</blockquote>`);
      continue;
    }

    if (line.includes('|') && i + 1 < lines.length && TABLE_SEP_RE.test(lines[i + 1])) {
      const header = splitRow(line);
      const aligns = splitRow(lines[i + 1]).map(alignOf);
      i += 2;
      const rows = [];
      while (i < lines.length && lines[i].trim() && lines[i].includes('|')) {
        rows.push(splitRow(lines[i++]));
      }
      out.push(renderTable(header, aligns, rows));
      continue;
    }

    if (LIST_RE.test(line)) {
      const [html, next] = parseList(lines, i);
      out.push(html);
      i = next;
      continue;
    }

    // 문단: 첫 줄은 무조건 포함시켜 무한 루프를 막는다.
    const buf = [line.trim()];
    i++;
    while (i < lines.length && lines[i].trim() && !isBlockStart(lines[i])) {
      buf.push(lines[i].trim());
      i++;
    }
    out.push(`<p>${inline(buf.join('\n'))}</p>`);
  }

  return out.join('\n');
}

function headingId(text, ctx) {
  const base =
    text
      .toLowerCase()
      .replace(/[`*_~[\]()]/g, '')
      .replace(/[^\p{L}\p{N}]+/gu, '-')
      .replace(/^-+|-+$/g, '') || 'section';
  const n = ctx.ids.get(base) || 0;
  ctx.ids.set(base, n + 1);
  return n ? `${base}-${n}` : base;
}

function parseList(lines, i) {
  const first = lines[i].match(LIST_RE);
  const indent = first[1].length;
  const ordered = /\d/.test(first[2]);
  const tag = ordered ? 'ol' : 'ul';
  let html = '';

  while (i < lines.length) {
    const m = lines[i].match(LIST_RE);
    if (!m || m[1].length !== indent || /\d/.test(m[2]) !== ordered) break;

    let text = m[3];
    let cls = '';
    const task = text.match(/^\[( |x|X)\]\s+(.*)$/);
    if (task) {
      const checked = task[1] !== ' ' ? ' checked' : '';
      text = `\u0002<input type="checkbox" disabled${checked}> \u0002${task[2]}`;
      cls = ' class="task"';
    }
    let content = taskInline(text);
    let nested = '';
    i++;

    while (i < lines.length) {
      const n = lines[i].match(LIST_RE);
      if (n && n[1].length > indent) {
        const [h, ni] = parseList(lines, i);
        nested += h;
        i = ni;
      } else if (!n && lines[i].trim() && lines[i].match(/^\s*/)[0].length > indent) {
        content += ' ' + inline(lines[i].trim());
        i++;
      } else {
        break;
      }
    }

    html += `<li${cls}>${content}${nested}</li>`;

    // 항목 사이의 빈 줄은 건너뛴다.
    let j = i;
    while (j < lines.length && !lines[j].trim()) j++;
    if (j > i && j < lines.length) {
      const n = lines[j].match(LIST_RE);
      if (n && n[1].length === indent) i = j;
    }
  }

  return [`<${tag}>${html}</${tag}>`, i];
}

// 체크박스 마커(\u0002 사이 구간)는 이미 안전한 HTML이므로 그대로 두고 나머지만 인라인 처리한다.
function taskInline(text) {
  if (!text.includes('\u0002')) return inline(text);
  const [, html, rest] = text.split('\u0002');
  return html + inline(rest);
}

function splitRow(row) {
  return row
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((c) => c.trim());
}

function alignOf(cell) {
  const l = cell.startsWith(':');
  const r = cell.endsWith(':');
  if (l && r) return 'center';
  if (r) return 'right';
  return '';
}

function renderTable(header, aligns, rows) {
  const cell = (tag, text, idx) => {
    const a = aligns[idx] ? ` class="align-${aligns[idx]}"` : '';
    return `<${tag}${a}>${inline(text || '')}</${tag}>`;
  };
  const head = header.map((c, idx) => cell('th', c, idx)).join('');
  const body = rows
    .map((r) => `<tr>${header.map((_, idx) => cell('td', r[idx], idx)).join('')}</tr>`)
    .join('');
  return `<div class="table-wrap"><table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>`;
}

// ---------- 인라인 ----------
function safeUrl(url) {
  // 이스케이프 후 문자열이므로 &#...; 같은 엔티티 우회는 불가능하다.
  return /^\s*(javascript|data|vbscript):/i.test(url) ? '#' : url;
}

function inline(src) {
  const codes = [];
  const tokens = [];
  const stash = (html) => `\u0001${tokens.push(html) - 1}\u0001`;

  // 1) 코드 스팬은 내용을 보호하기 위해 먼저 떼어낸다.
  let s = src.replace(/(`+)([\s\S]*?[^`])\1(?!`)/g, (_, __, c) => {
    codes.push(c.trim());
    return `\u0000${codes.length - 1}\u0000`;
  });

  // 2) 이스케이프
  s = escapeHtml(s);

  // 3) 이미지, 링크 (태그는 토큰으로 보관해 강조 처리의 영향을 받지 않게 한다)
  s = s.replace(
    /!\[([^\]]*)\]\(([^)\s]+)(?:\s+&quot;(.*?)&quot;)?\)/g,
    (_, alt, url, title) =>
      stash(
        `<img src="${safeUrl(url)}" alt="${alt}"${title ? ` title="${title}"` : ''} loading="lazy">`
      )
  );
  s = s.replace(
    /\[([^\]]+)\]\(([^)\s]+)(?:\s+&quot;(.*?)&quot;)?\)/g,
    (_, text, url, title) => {
      const external = /^https?:\/\//i.test(url);
      const open = `<a href="${safeUrl(url)}"${title ? ` title="${title}"` : ''}${
        external ? ' target="_blank" rel="noopener noreferrer"' : ''
      }>`;
      return stash(open) + text + stash('</a>');
    }
  );

  // 4) 강조
  s = s
    .replace(/\*\*(?=\S)(.+?)(?<=\S)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^\w])__(?=\S)(.+?)(?<=\S)__(?!\w)/g, '$1<strong>$2</strong>')
    .replace(/\*(?=\S)(.+?)(?<=\S)\*/g, '<em>$1</em>')
    .replace(/(^|[^\w])_(?=\S)(.+?)(?<=\S)_(?!\w)/g, '$1<em>$2</em>')
    .replace(/~~(?=\S)(.+?)(?<=\S)~~/g, '<del>$1</del>');

  // 5) 복원
  s = s.replace(/\u0001(\d+)\u0001/g, (_, n) => tokens[n]);
  s = s.replace(/\u0000(\d+)\u0000/g, (_, n) => `<code>${escapeHtml(codes[n])}</code>`);
  return s;
}
