// 글 목록/상세 로딩과 렌더링. 사용자 데이터는 textContent로만 넣고, 본문만 파서 결과(이스케이프됨)를 innerHTML로 넣는다.
import { parseFrontmatter, renderMarkdown } from './markdown.js';

const INDEX_URL = 'posts/index.json';
const SLUG_RE = /^[\p{L}\p{N}_-]+$/u; // 경로 이탈 방지

function el(tag, { className, text, attrs } = {}, children = []) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  for (const [k, v] of Object.entries(attrs || {})) node.setAttribute(k, v);
  node.append(...children);
  return node;
}

export function formatDate(str) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(str || '');
  if (!m) return str || '';
  const d = new Date(+m[1], +m[2] - 1, +m[3]);
  return d.toLocaleDateString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric' });
}

function dateEl(dateStr) {
  const t = el('time', { text: formatDate(dateStr) });
  t.dateTime = dateStr;
  return t;
}

function tagList(tags = []) {
  if (!tags.length) return null;
  return el(
    'ul',
    { className: 'tags', attrs: { 'aria-label': '태그' } },
    tags.map((t) => el('li', { className: 'tag', text: t }))
  );
}

function showStatus(root, message) {
  root.replaceChildren(el('p', { className: 'status', text: message }));
}

async function loadIndex() {
  const res = await fetch(INDEX_URL);
  if (!res.ok) throw new Error(`${INDEX_URL} (${res.status})`);
  const posts = await res.json();
  return posts.sort((a, b) => String(b.date).localeCompare(String(a.date)));
}

export async function renderList(root) {
  showStatus(root, '불러오는 중…');
  let posts;
  try {
    posts = await loadIndex();
  } catch (err) {
    console.error(err);
    showStatus(root, '글 목록을 불러오지 못했습니다. 정적 서버로 실행 중인지 확인해 주세요.');
    return;
  }
  if (!posts.length) return showStatus(root, '아직 작성된 글이 없습니다.');

  const items = posts.map((p) => {
    const link = el('a', {
      text: p.title,
      attrs: { href: `post.html?slug=${encodeURIComponent(p.slug)}` },
    });
    const meta = el('div', { className: 'post-meta' }, [dateEl(p.date), tagList(p.tags)].filter(Boolean));
    const item = el('li', { className: 'post-item' }, [el('h2', {}, [link]), meta]);
    if (p.summary) item.append(el('p', { text: p.summary }));
    return item;
  });

  root.replaceChildren(
    el('h1', { className: 'page-title', text: '최근 글' }),
    el('ul', { className: 'post-list' }, items)
  );
  document.title = 'My Blog';
}

export async function renderPost(root) {
  const slug = new URLSearchParams(location.search).get('slug') || '';
  if (!SLUG_RE.test(slug)) return showStatus(root, '존재하지 않는 글입니다.');

  showStatus(root, '불러오는 중…');
  let src;
  try {
    const res = await fetch(`posts/${encodeURIComponent(slug)}.md`);
    if (!res.ok) return showStatus(root, '존재하지 않는 글입니다.');
    src = await res.text();
  } catch (err) {
    console.error(err);
    return showStatus(root, '글을 불러오지 못했습니다. 정적 서버로 실행 중인지 확인해 주세요.');
  }

  const { meta, body } = parseFrontmatter(src);
  const title = meta.title || slug;
  const tags = Array.isArray(meta.tags) ? meta.tags : [];

  const prose = el('div', { className: 'prose' });
  prose.innerHTML = renderMarkdown(body);

  const header = el('header', { className: 'post-header' }, [
    el('h1', { text: title }),
    el('div', { className: 'post-meta' }, [meta.date ? dateEl(meta.date) : null, tagList(tags)].filter(Boolean)),
  ]);

  root.replaceChildren(
    el('a', { className: 'back-link', text: '← 목록으로', attrs: { href: 'index.html' } }),
    el('article', {}, [header, prose])
  );
  document.title = `${title} · My Blog`;
}
