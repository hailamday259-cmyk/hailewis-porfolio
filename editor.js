'use strict';
(() => {

const form = document.getElementById('unlock-form');
const pin = document.getElementById('editor-pin');
const statusLine = document.getElementById('unlock-status');

function decodeBase64(value) {
  return Uint8Array.from(atob(value), char => char.charCodeAt(0));
}
async function decryptEditor(code) {
  const response = await fetch('./editor.payload.json', { cache: 'no-cache' });
  if (!response.ok) throw new Error('Chưa tải được trình chỉnh sửa. Hãy thử lại.');
  const payload = await response.json();
  const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(code), 'PBKDF2', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey(
    { name:'PBKDF2', salt:decodeBase64(payload.salt), iterations:600000, hash:'SHA-256' },
    material, { name:'AES-GCM', length:256 }, false, ['decrypt']
  );
  let plaintext;
  try {
    plaintext = await crypto.subtle.decrypt({name:'AES-GCM', iv:decodeBase64(payload.iv)}, key, decodeBase64(payload.ciphertext));
  } catch {
    throw new Error('Mã bảo mật chưa đúng.');
  }
  return JSON.parse(new TextDecoder().decode(plaintext));
}

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.onload = resolve;
    script.onerror = () => reject(new Error('Không thể tải trình chỉnh sửa. Vui lòng tải lại trang.'));
    script.src = src;
    document.head.append(script);
  });
}

form.addEventListener('submit', async event => {
  event.preventDefault();
  const button = form.querySelector('button');
  if (button.disabled) return;
  if (!window.crypto?.subtle) {
    statusLine.textContent = 'Hãy mở trang qua HTTPS hoặc localhost để dùng trình chỉnh sửa.';
    return;
  }
  button.disabled = true;
  statusLine.textContent = 'Đang mở khóa…';
  let app;
  try {
    app = await decryptEditor(pin.value);
  } catch (error) {
    statusLine.textContent = error.message;
    pin.select();
    button.disabled = false;
    return;
  }
  pin.value = '';
  try {
    for (const url of ['./content.js','./publisher-config.js','./entries.js','./studio-store.js','./vendor/jszip.min.js']) await loadScript(url);
    document.title = 'Chỉnh sửa portfolio';
    document.body.innerHTML = app.html;
    document.getElementById('lock-editor').onclick = () => location.reload();
    const url = URL.createObjectURL(new Blob([app.script], {type:'text/javascript'}));
    try { await loadScript(url); } finally { URL.revokeObjectURL(url); }
  } catch {
    document.body.textContent = 'Chưa tải được trình chỉnh sửa. Vui lòng tải lại trang để mở khóa.';
  }
});
window.addEventListener('pageshow', event => { if (event.persisted) location.reload(); });

})();
