import './theme.js';
import { renderList, renderPost } from './posts.js';

const root = document.getElementById('content');
const render = document.body.dataset.page === 'post' ? renderPost : renderList;

render(root).catch((err) => {
  console.error(err);
  root.textContent = '문제가 발생했습니다. 잠시 후 다시 시도해 주세요.';
});
