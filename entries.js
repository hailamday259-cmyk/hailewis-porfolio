const additionsKey = portfolio.edition ? 'hailewis-additions-' + portfolio.edition : 'hailewis-additions-v1';
const additionsFile = 'portfolio-additions.json';
const emptyEntries = () => ({ projects: [], work: [] });

function readEntries(value) {
  if (!value || !Array.isArray(value.projects) || !Array.isArray(value.work)) {
    throw new Error('Tệp dữ liệu portfolio phải có danh sách projects và work.');
  }
  const clip = (text, max) => typeof text === 'string' ? text.trim().slice(0, max) : '';
  const read = (items, work) => items.map(item => {
    const id = clip(item?.id, 60);
    const details = Array.isArray(item?.details) ? item.details.map(line => clip(line, 500)).filter(Boolean).slice(0, 12) : [];
    const result = work
      ? { id, company: clip(item?.company, 120), role: clip(item?.role, 120), period: clip(item?.period, 80), details }
      : { id, title: clip(item?.title, 120), meta: clip(item?.meta, 120), summary: clip(item?.summary, 1500), image: clip(item?.image, 1000), url: clip(item?.url, 1000), details };
    if (!/^entry-[a-z0-9-]{5,54}$/.test(id) ||
        (work ? !result.company || !result.role || !result.period : !result.title || !result.summary) ||
        (result.image && !imageURL(result.image)) || (result.url && !httpsURL(result.url))) {
      throw new Error('Một mục trong tệp dữ liệu thiếu thông tin hoặc có liên kết không hợp lệ.');
    }
    return result;
  });
  return { projects: read(value.projects, false), work: read(value.work, true) };
}

function httpsURL(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : '';
  } catch {
    return '';
  }
}

function imageURL(value) {
  return /^assets\/[a-z0-9][a-z0-9_.-]*\.(?:jpe?g|webp|png|avif)$/i.test(value) ? value : httpsURL(value);
}

function mergeEntries(published, drafts) {
  const merge = key => [...new Map([...published[key], ...drafts[key]].map(item => [item.id, item])).values()];
  return { projects: merge('projects'), work: merge('work') };
}

function loadDrafts() {
  const saved = localStorage.getItem(additionsKey);
  return saved ? readEntries(JSON.parse(saved)) : emptyEntries();
}

async function fetchPublished() {
  const response = await fetch('./' + additionsFile, { cache: 'no-cache' });
  if (!response.ok) throw new Error('Không tải được dữ liệu bổ sung.');
  return readEntries(await response.json());
}
