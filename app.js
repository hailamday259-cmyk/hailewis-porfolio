const pageNames = {
  projects: 'Dự án',
  lab: 'AI & Automation',
  about: 'Năng lực',
  profile: 'Quá trình công tác',
};

const collections = {
  general: 'Dự án chung',
  seodo: 'Agency SEODO',
  toponseek: 'Agency TopOnSeek',
};

function collectionLink(collection) {
  return collection === 'general' ? './#selected-work' : `?collection=${collection}#selected-work`;
}

const main = document.querySelector('main');
const tabs = [...document.querySelectorAll('.tabs a')];
const dialog = document.querySelector('.evidence-dialog');
let additions = emptyEntries();
let evidence = [];
let imageIndex = 0;

function escapeText(text) {
  const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  return text.replace(/[&<>"']/g, char => entities[char]);
}

function toolRow(project) {
  const catalogue = portfolio.toolkit;
  if (!catalogue || !project.tools?.length) return '';
  const chosen = new Set(project.tools);
  // Walk the catalogue, not the project, so every project lists tools in one order.
  const chips = Object.entries(catalogue)
    .filter(([id]) => chosen.has(id))
    .map(([, tool]) => {
      const badge = tool.logo
        ? `<img class="tool-logo" src="${escapeText(tool.logo)}" alt="" width="22" height="22" loading="lazy">`
        : `<span class="tool-mark"${/^#[0-9a-f]{3,8}$/i.test(tool.color || '') ? ` style="background:${tool.color}"` : ''}>${escapeText(tool.mark || tool.name.slice(0, 2))}</span>`;
      return `<li class="tool">${badge}${escapeText(tool.name)}</li>`;
    })
    .join('');
  if (!chips) return '';
  const title = portfolio.labels.toolkit || 'Công cụ sử dụng';
  return `<section class="sec">
    <h2>${escapeText(title)}</h2>
    <ul class="toolrow" aria-label="${escapeText(title)}">${chips}</ul>
  </section>`;
}

function list(items) {
  return items.length ? `<ul>${items.map(item => `<li>${escapeText(item)}</li>`).join('')}</ul>` : '';
}

function resourceLink({ path, label }) {
  const external = path.startsWith('https://');
  return `<a class="back-link" href="${escapeText(path)}"${external ? ' target="_blank" rel="noreferrer"' : ''}>${escapeText(label)}</a>`;
}

function artwork(project, eager = false) {
  const image = project.image || project.siteSnapshot;
  if (!image) return `<span class="artwork artwork-text" aria-hidden="true"><span>${escapeText(project.title)}</span></span>`;
  return `<span class="artwork"><img src="${escapeText(image)}" alt="" ${eager ? '' : 'loading="lazy"'} ${project.id.startsWith('entry-') ? 'referrerpolicy="no-referrer"' : ''}></span>`;
}

function projectThumbnail(project, eager) {
  if (!project.logo) return artwork(project, eager);
  return `<span class="artwork artwork-logo${project.logoDark ? ' artwork-logo-dark' : ''}">
    <img src="${escapeText(project.logo)}" alt="" ${eager ? '' : 'loading="lazy"'}>
  </span>`;
}

function grid(items) {
  return `<div class="projects">
    ${items.map((project, index) => `<a class="tile" href="?project=${encodeURIComponent(project.id)}">
      ${projectThumbnail(project, index < 2)}
      <span class="tile-details">
        <span class="tile-title">${escapeText(project.title)}<span class="icon-arrow icon-up-right tile-arrow" aria-hidden="true"></span></span>
        <span class="tile-category">${escapeText(project.meta)}</span>
      </span>
    </a>`).join('')}
  </div>`;
}

function heading(title, summary = '') {
  return `<header class="section-hero"><h1>${escapeText(title)}</h1>${summary ? `<p>${escapeText(summary)}</p>` : ''}</header>`;
}

function experience() {
  const items = [...additions.work].reverse().concat(portfolio.work);
  return `<div class="timeline">${items.map(item => `<article class="timeline-entry">
    <p class="timeline-period">${escapeText(item.period)}</p>
    <div>
      <h2>${escapeText(item.company)}</h2>
      <p class="timeline-role">${escapeText(item.role)}</p>
      ${list(item.details)}
      ${item.links ? `<ul class="timeline-links">${item.links.map(link => `<li>${resourceLink(link)}</li>`).join('')}</ul>` : ''}
    </div>
  </article>`).join('')}</div>`;
}

function projectPage(project) {
  const cover = project.image
    ? `<a href="${escapeText(project.image)}" class="detail-cover" data-evidence aria-label="Phóng to ảnh ${escapeText(project.title)}">${artwork(project, true)}</a>`
    : '';
  const website = project.url ? resourceLink({ path: project.url, label: portfolio.labels.visitSite }) : '';
  const preview = project.embed && project.url ? `<section class="site-embed${project.wideEmbed ? ' site-embed-wide' : ''}" aria-labelledby="site-preview-title">
    <header><h2 id="site-preview-title">${escapeText(portfolio.labels.embed)}</h2>${website}</header>
    <iframe loading="lazy" src="${escapeText(project.url)}" title="Website ${escapeText(project.title)}"
      sandbox="allow-same-origin allow-scripts" referrerpolicy="no-referrer"></iframe>
  </section>` : '';
  const snapshot = project.siteSnapshot ? `<section class="site-embed" id="anh-website" aria-labelledby="site-snapshot-title">
    <header><h2 id="site-snapshot-title">${escapeText(portfolio.labels.siteSnapshot)}</h2>${preview ? '' : website}</header>
    <a class="site-snapshot" href="${escapeText(project.siteSnapshot)}" data-evidence>
      <img src="${escapeText(project.siteSnapshot)}" alt="Ảnh trang chủ ${escapeText(project.title)}" width="1165" height="747">
    </a>
  </section>` : '';
  const metrics = project.metrics ? `<section class="sec">
    <h2>Kết quả tìm kiếm</h2>
    <dl class="highlights">${project.metrics.map(([value, label]) => `<div><dt>${escapeText(value)}</dt><dd>${escapeText(label)}</dd></div>`).join('')}</dl>
    <p class="srcline">Nguồn: Google Search Console, theo khoảng thời gian hiển thị trong ảnh báo cáo.</p>
  </section>` : '';
  const search = project.searchConsole ? `<section class="sec" id="google-search-console" aria-labelledby="google-search-console-title">
    <h2 id="google-search-console-title">Google Search Console</h2>
    <dl class="highlights">${project.searchConsole.metrics.map(([value, label]) => `<div><dt>${escapeText(value)}</dt><dd>${escapeText(label)}</dd></div>`).join('')}</dl>
    <p class="srcline">${escapeText(project.searchConsole.source)}</p>
  </section>` : '';
  const ads = project.googleAds ? `<section class="sec" id="google-ads" aria-labelledby="google-ads-title">
    <h2 id="google-ads-title">Google Ads</h2>
    <p>${escapeText(project.googleAds.summary)}</p>
    <dl class="highlights">${project.googleAds.metrics.map(([value, label]) => `<div><dt>${escapeText(value)}</dt><dd>${escapeText(label)}</dd></div>`).join('')}</dl>
    <p class="srcline">${escapeText(project.googleAds.source)}</p>
    <p>${escapeText(project.googleAds.note)}</p>
  </section>` : '';
  const details = project.body ?? `<section class="sec">
    ${project.meta ? `<p>${escapeText(project.meta)}</p>` : ''}
    ${list(project.details)}
    ${website && !preview && !snapshot ? `<p>${website}</p>` : ''}
  </section>`;
  const back = {
    href: collectionLink(project.agency || 'general'),
    label: project.agency ? collections[project.agency] : portfolio.labels.featured,
  };
  return `<article class="shell project-detail">
    ${heading(project.title, project.summary)}
    <p class="case-back"><a class="back-link" href="${back.href}"><span class="icon-arrow icon-left" aria-hidden="true"></span> ${escapeText(back.label)}</a></p>
    ${cover}
    ${snapshot}
    ${search || ads ? `<div class="portfolio-content">${search}${ads}</div>` : ''}
    ${project.gallery?.length ? `<section class="sec report-gallery" aria-label="Ảnh báo cáo"><h2>${escapeText(portfolio.labels.evidence)}</h2>${project.gallery.map(photo => `<figure><a data-evidence href="${escapeText(photo.image)}"><img src="${escapeText(photo.image)}" alt="${escapeText(photo.caption)}" loading="lazy"></a><figcaption>${escapeText(photo.caption)}</figcaption></figure>`).join('')}</section>` : ''}
    ${preview}
    <div class="portfolio-content">${metrics}${toolRow(project)}${details}</div>
  </article>`;
}

function driveVideoPreview(video) {
  return `https://drive.google.com/file/d/${encodeURIComponent(video.id)}/preview`;
}

function videoGallery() {
  const { videos, folder } = portfolio.automation.videoGallery;
  const first = videos[0];
  if (!first) return '';
  return `<div class="training-video video-gallery">
    <h3>${escapeText(portfolio.labels.videoGallery)}</h3>
    <label for="ai-video-select">Chọn video (${videos.length})</label>
    <select id="ai-video-select">
      ${videos.map((video, index) => `<option value="${index}">${escapeText(video.title)}</option>`).join('')}
    </select>
    <iframe id="ai-video-player" src="${driveVideoPreview(first)}"
      title="${escapeText(first.title)}" loading="lazy" allow="encrypted-media; fullscreen"
      allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>
    <div class="video-gallery-links">
      <a id="ai-video-open" href="${escapeText(first.path)}" target="_blank" rel="noreferrer">Mở video trên Google Drive</a>
      ${resourceLink({ path: folder, label: 'Mở thư mục video' })}
    </div>
  </div>`;
}

function featuredProjects(collection) {
  const projects = portfolio.projects.filter(item => (item.agency || 'general') === collection);
  if (collection === 'general') projects.push(...additions.projects);
  return `<section id="selected-work" aria-labelledby="work-title">
    <div class="work-heading"><h2 id="work-title">${escapeText(portfolio.labels.featured)}</h2></div>
    <nav class="project-tabs" aria-label="Nhóm dự án">
      ${Object.entries(collections).map(([key, label]) => {
        const logo = portfolio.collectionLogos[key];
        return `<a href="${collectionLink(key)}"${key === collection ? ' aria-current="page"' : ''}>
          ${logo ? `<span class="project-tab-logo"><img src="${escapeText(logo)}" alt="" width="18" height="18"></span>` : ''}${escapeText(label)}
        </a>`;
      }).join('')}
    </nav>
    ${grid(projects)}
  </section>`;
}

function content(view, project, collection = 'general') {
  if (project) return projectPage(project);

  switch (view) {
    case 'lab':
      return `<article class="shell">${heading(pageNames.lab, portfolio.automation.intro)}
        <div class="portfolio-content">
          <section class="sec training-video" id="seodo-automation-social-matrix" aria-labelledby="social-matrix-title">
            <h2 id="social-matrix-title">${escapeText(portfolio.labels.training)}</h2>
            <iframe src="${escapeText(portfolio.trainingLink.preview)}"
              title="Video đào tạo SEODO Automation Social Matrix" loading="lazy"
              allow="encrypted-media; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>
            <p>${resourceLink(portfolio.trainingLink)}</p>
          </section>
          ${portfolio.automation.body.replace('<!-- ai-video-gallery -->', videoGallery())}
        </div>
      </article>`;
    case 'about':
      return `<article class="shell">${heading(pageNames.about)}<div class="portfolio-content">${portfolio.skills}</div></article>`;
    case 'profile':
      return `<article class="shell">${heading(pageNames.profile, portfolio.labels.profileIntro)}${experience()}</article>`;
    default:
      return `<div class="shell">
        <section class="hero">
          <div class="hero-copy">
            <p class="eyebrow">${escapeText(portfolio.role)}</p>
            <h1>${escapeText(portfolio.name)}</h1>
            <p>${escapeText(portfolio.intro)}</p>
            <ul class="tags" aria-label="Lĩnh vực chuyên môn">${portfolio.tags.map(tag => `<li>${escapeText(tag)}</li>`).join('')}</ul>
            <div class="actions">
              <a class="button button-primary" href="#selected-work">${escapeText(portfolio.labels.toProjects)} <span class="icon-arrow icon-down" aria-hidden="true"></span></a>
              <a class="button" href="#contact">${escapeText(portfolio.labels.contact)}</a>
            </div>
          </div>
          <figure class="hero-portrait">
            <img src="${escapeText(portfolio.site.avatar)}" alt="Chân dung ${escapeText(portfolio.name)}" width="1173" height="1341" fetchpriority="high" decoding="async">
          </figure>
        </section>
        ${featuredProjects(collection)}
        <div class="portfolio-content">${portfolio.other}</div>
        <section class="profile-summary" aria-labelledby="summary-heading">
          <h2 id="summary-heading">${escapeText(portfolio.labels.summary)}</h2>
          <dl class="highlights">${portfolio.stats.map(([number, label]) => `<div><dt>${escapeText(number)}</dt><dd>${escapeText(label)}</dd></div>`).join('')}</dl>
          <a class="back-link" href="?view=profile">${escapeText(portfolio.labels.toWork)} <span class="icon-arrow icon-up-right" aria-hidden="true"></span></a>
        </section>
      </div>`;
  }
}

function render({ focus = false, resetScroll = false, anchor = false } = {}) {
  const params = new URLSearchParams(location.search);
  const project = [...portfolio.projects, ...additions.projects].find(item => item.id === params.get('project'));
  const key = params.get('view');
  const view = !project && Object.hasOwn(pageNames, key) ? key : 'projects';
  const requestedCollection = key === 'agency' ? 'toponseek' : params.get('collection');
  const collection = Object.hasOwn(collections, requestedCollection) ? requestedCollection : 'general';

  document.title = project ? `${project.title} — ${portfolio.name}` : `${pageNames[view]} — ${portfolio.name}`;
  for (const tab of tabs) {
    if (tab.dataset.view === view) tab.setAttribute('aria-current', 'page');
    else tab.removeAttribute('aria-current');
  }

  main.innerHTML = `<div class="page-enter">${content(view, project, collection)}</div>`;
  if (resetScroll) window.scrollTo(0, 0);
  if (focus) main.focus({ preventScroll: true });
  if (anchor) {
    const target = location.hash.slice(1) || (!project && key === 'agency' ? 'selected-work' : '');
    if (target) document.getElementById(target)?.scrollIntoView();
  }
}

function showEvidence(index) {
  imageIndex = (index + evidence.length) % evidence.length;
  const link = evidence[imageIndex];
  const image = dialog.querySelector('img');
  image.referrerPolicy = 'no-referrer';
  image.src = link.href;
  image.alt = link.querySelector('img')?.alt || link.getAttribute('aria-label') || '';
  dialog.querySelector('p').textContent = link.closest('figure')?.querySelector('figcaption')?.textContent || image.alt;
}

document.addEventListener('change', event => {
  if (event.target.id !== 'ai-video-select') return;
  const video = portfolio.automation.videoGallery.videos[Number(event.target.value)];
  if (!video) return;
  const player = document.getElementById('ai-video-player');
  player.title = video.title;
  player.src = driveVideoPreview(video);
  document.getElementById('ai-video-open').href = video.path;
});

document.addEventListener('click', event => {
  const link = event.target.closest('a');
  if (!link || event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
  if (link.hasAttribute('data-evidence')) {
    event.preventDefault();
    evidence = [...main.querySelectorAll('[data-evidence]')];
    for (const button of dialog.querySelectorAll('[data-image-prev], [data-image-next]')) button.disabled = evidence.length < 2;
    showEvidence(evidence.indexOf(link));
    dialog.showModal();
    return;
  }
  const url = new URL(link.href);
  const directory = new URL('./', location.href);
  if (url.origin !== directory.origin || url.pathname !== directory.pathname) return;
  if (url.search === location.search && url.hash) return;
  event.preventDefault();
  if (url.href === location.href) {
    window.scrollTo(0, 0);
    return;
  }

  history.pushState({}, '', url);
  render({ focus: true, resetScroll: true, anchor: true });
});

dialog.querySelector('[data-image-prev]').addEventListener('click', () => showEvidence(imageIndex - 1));
dialog.querySelector('[data-image-next]').addEventListener('click', () => showEvidence(imageIndex + 1));
dialog.addEventListener('keydown', event => {
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault();
    showEvidence(imageIndex + (event.key === 'ArrowLeft' ? -1 : 1));
  }
});
window.addEventListener('popstate', () => {
  if (dialog.open) dialog.close();
  render({ anchor: true });
});

async function start() {
  let drafts = emptyEntries();
  let published = emptyEntries();
  try { drafts = loadDrafts(); } catch { /* Existing content stays available if storage is disabled. */ }
  try { published = await fetchPublished(); } catch { /* Existing content stays available if the additions file is missing. */ }
  try {
    const saved = await studioRecord('readonly');
    if (saved) Object.assign(portfolio, saved.data);
    else additions = mergeEntries(published, drafts);
  } catch { additions = mergeEntries(published, drafts); }
  const settings = portfolio.site;
  for (const tab of tabs) {
    const key = tab.dataset.view;
    tab.textContent = settings[key];
    if (key !== 'profile' || settings.profile !== 'Công tác') pageNames[key] = settings[key];
  }
  for (const key of Object.keys(collections)) collections[key] = settings[key];
  // Written as --light-*: the dark palette redefines the resolved token instead.
  for (const key of ['accent','paper','ink']) document.documentElement.style.setProperty('--light-' + key, settings[key]);
  const footerHeadings = document.querySelectorAll('.footer-heading');
  footerHeadings[0].textContent = portfolio.labels.footerExplore;
  footerHeadings[1].textContent = portfolio.labels.contact;
  const brand = document.querySelector('.footer-brand');
  brand.querySelector('img').src = settings.avatar;
  brand.querySelector('a').setAttribute('aria-label', portfolio.name + ', trang chủ');
  brand.querySelector('p').textContent = portfolio.name;
  brand.querySelector('span').textContent = settings.footerRole;
  for (const anchor of document.querySelectorAll('.site-footer a')) {
    const href = anchor.getAttribute('href');
    const url = new URL(href, location.href);
    const key = url.searchParams.get('collection') || url.searchParams.get('view');
    if (key && settings[key]) anchor.textContent = settings[key];
    if (href === './' && !anchor.querySelector('img')) anchor.textContent = settings.projects;
    if (href.startsWith('mailto:')) { anchor.textContent = settings.email; anchor.href = 'mailto:' + settings.email; }
    if (href.startsWith('tel:')) { anchor.textContent = settings.phone; anchor.href = 'tel:' + settings.phone.replace(/[^+0-9]/g, ''); }
  }
  render({ anchor: true });
  window.addEventListener('storage', event => {
    if ([studioKey, additionsKey, null].includes(event.key)) location.reload();
  });
}

const themeToggle = document.getElementById('theme-toggle');
if (themeToggle) {
  const themeKey = 'portfolio-theme';
  const system = window.matchMedia('(prefers-color-scheme: dark)');
  const meta = document.querySelector('meta[name="theme-color"]');
  const read = () => { try { return localStorage.getItem(themeKey); } catch { return null; } };

  const apply = theme => {
    document.documentElement.dataset.theme = theme;
    themeToggle.setAttribute('aria-pressed', String(theme === 'dark'));
    const label = theme === 'dark' ? 'Chuyển sang nền sáng' : 'Chuyển sang nền tối';
    themeToggle.setAttribute('aria-label', label);
    themeToggle.title = label;
    if (meta) meta.content = getComputedStyle(document.documentElement).getPropertyValue('--paper').trim();
  };

  apply(document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');
  themeToggle.addEventListener('click', () => {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem(themeKey, next); } catch { /* the choice then lasts this visit only */ }
    apply(next);
  });
  // Follow the system only while the reader has not picked a side themselves.
  system.addEventListener('change', event => { if (!read()) apply(event.matches ? 'dark' : 'light'); });
}

const toTop = document.getElementById('to-top');
if (toTop) {
  // The button lives outside <main>, so re-rendering a view never drops it.
  const sync = () => toTop.classList.toggle('is-visible', window.scrollY > 400);
  window.addEventListener('scroll', sync, { passive: true });
  sync();
  toTop.addEventListener('click', () => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
    document.querySelector('.tabs a')?.focus({ preventScroll: true });
  });
}

start();
