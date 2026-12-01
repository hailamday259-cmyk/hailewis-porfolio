/* A saved edition belongs to this browser and to this copy of the portfolio. */
const studioKey = 'portfolio:' + (portfolio.edition || 'hailewis-original');

async function studioRecord(mode, update) {
  const db = await new Promise((resolve, reject) => {
    const req = indexedDB.open('hailewis-portfolio-studio', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('editions');
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('editions', mode);
      const store = tx.objectStore('editions');
      const read = store.get(studioKey);
      let result, failure;
      read.onsuccess = () => {
        result = read.result;
        if (update) {
          try { result = update(result); store.put(result, studioKey); }
          catch (error) { failure = error; tx.abort(); }
        }
      };
      tx.oncomplete = () => resolve(result);
      tx.onabort = () => reject(failure || tx.error || new Error('Không thể lưu dữ liệu.'));
      tx.onerror = () => reject(tx.error);
    });
  } finally { db.close(); }
}

function editablePortfolio(base, additions) {
  const copy = structuredClone(base);
  const projectIds = new Set(copy.projects.map(item => item.id));
  copy.projects.push(...additions.projects.filter(item => !projectIds.has(item.id)));
  const workIds = new Set(copy.work.map(item => item.id));
  copy.work.unshift(...[...additions.work].reverse().filter(item => !workIds.has(item.id)));
  return copy;
}
