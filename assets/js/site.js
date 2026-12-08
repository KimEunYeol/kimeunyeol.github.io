import { configurePortfolioSharing } from './share.js?v=white-share-20261113';
import { documents } from './search-data.js?v=navigation-20261130';

document.documentElement.classList.add('js');
configurePortfolioSharing();
const searchButton = document.querySelector('.search-open');
const searchDialog = document.querySelector('#search-dialog');
const searchInput = document.querySelector('#search-input');
const searchResults = document.querySelector('.search-results');
const searchStatus = document.querySelector('.search-status');

document.querySelectorAll('[data-close-dialog]').forEach(button => {
  button.addEventListener('click', () => button.closest('dialog').close());
});
document.querySelectorAll('dialog').forEach(dialog => {
  dialog.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !event.isComposing) {
      event.preventDefault();
      dialog.close();
    }
  });
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const box = dialog.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) dialog.close();
  });
});

const normalize = value => value.normalize('NFKC').toLocaleLowerCase('ko').trim();
// /about/ is an alternate URL for the homepage.
const index = documents.filter(item => item.url !== '/about/').map(item => ({
  ...item,
  titleText: normalize(item.title),
  summaryText: normalize(item.summary),
  searchable: normalize(`${item.title} ${item.summary} ${item.text}`)
}));

function renderSearch() {
  const query = normalize(searchInput.value);
  if (!query) {
    searchResults.replaceChildren();
    searchStatus.textContent = '검색 예시 · Airflow, 데이터레이크, 물류';
    return;
  }
  const terms = query.split(/\s+/);
  const matches = index.filter(item => terms.every(term => item.searchable.includes(term)))
    .map(item => ({
      item,
      titleHits: terms.filter(term => item.titleText.includes(term)).length,
      summaryHits: terms.filter(term => item.summaryText.includes(term)).length
    }))
    .sort((a, b) => b.titleHits - a.titleHits || b.summaryHits - a.summaryHits);
  const fragment = document.createDocumentFragment();
  for (const { item } of matches) {
    const row = document.createElement('li');
    const link = document.createElement('a');
    const title = document.createElement('strong');
    const summary = document.createElement('p');
    link.href = item.url;
    title.textContent = item.title;
    summary.textContent = item.summary;
    link.append(title, summary);
    row.append(link);
    fragment.append(row);
  }
  searchResults.replaceChildren(fragment);
  searchResults.scrollTop = 0;
  searchStatus.textContent = matches.length ? `검색 결과 ${matches.length}건`
    : '일치하는 문서가 없습니다. 다른 검색어를 입력해 보세요.';
}
searchButton.addEventListener('click', () => {
  searchDialog.showModal();
  renderSearch();
  searchInput.focus();
  searchInput.select();
});
searchInput.addEventListener('input', event => {
  if (!event.isComposing) renderSearch();
});
searchInput.addEventListener('compositionend', renderSearch);
searchResults.addEventListener('click', event => { if (event.target.closest('a')) searchDialog.close(); });

const explorer = document.querySelector('.project-explorer');
if (explorer) {
  const rows = [...explorer.querySelectorAll('[data-project-row]')];
  const previews = [...explorer.querySelectorAll('[data-project-preview]')];
  const filterButtons = [...explorer.querySelectorAll('[data-project-filter]')];
  const projectSearch = explorer.querySelector('[data-project-search]');
  const count = explorer.querySelector('[data-project-count]');
  const empty = explorer.querySelector('[data-project-empty]');
  const previewContainer = explorer.querySelector('.project-previews');
  const projectIndex = new Map(rows.map(row => {
    const slug = row.dataset.projectRow;
    const entry = documents.find(item => item.url === `/projects/${slug}/`);
    return [slug, normalize(`${row.textContent} ${entry?.text || ''}`)];
  }));
  let category = 'all';
  let selected = rows[0]?.dataset.projectRow;
  const triggers = [...explorer.querySelectorAll('[data-project-select]')];
  function selectProject(slug) {
    selected = slug;
    rows.forEach(row => {
      const active = row.dataset.projectRow === slug;
      row.classList.toggle('is-selected', active);
    });
    triggers.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.projectSelect === slug)));
    previews.forEach(preview => preview.hidden = preview.dataset.projectPreview !== slug);
  }
  function filterProjects() {
    const terms = normalize(projectSearch.value).split(/\s+/).filter(Boolean);
    const visible = rows.filter(row => {
      const match = (category === 'all' || row.dataset.kind === category)
        && terms.every(term => projectIndex.get(row.dataset.projectRow).includes(term));
      row.hidden = !match;
      return match;
    });
    count.textContent = `${visible.length}개 프로젝트`;
    empty.hidden = visible.length > 0;
    previewContainer.hidden = visible.length === 0;
    if (visible.length && !visible.some(row => row.dataset.projectRow === selected)) selectProject(visible[0].dataset.projectRow);
  }
  triggers.forEach(button => {
    button.addEventListener('click', () => {
      selectProject(button.dataset.projectSelect);
      const preview = document.getElementById(button.getAttribute('aria-controls'));
      preview.querySelector('h2').focus();
    });
  });
  filterButtons.forEach(button => button.addEventListener('click', () => {
    category = button.dataset.projectFilter;
    filterButtons.forEach(item => item.setAttribute('aria-pressed', String(item === button)));
    filterProjects();
  }));
  projectSearch.addEventListener('input', filterProjects);
}
