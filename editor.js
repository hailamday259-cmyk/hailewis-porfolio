'use strict';

const panel = document.querySelector('#panel');
const statusLine = document.querySelector('#status');
const saveButton = document.querySelector('#save');
const exportButton = document.querySelector('#export');
const previewLink = document.querySelector('#preview');
const sections = {
  home: 'Hồ sơ & trang chủ', projects: 'Dự án nổi bật', work: 'Quá trình công tác',
  skills: 'Năng lực', automation: 'AI & Automation', site: 'Menu, liên hệ & màu sắc'
};
let data, revision = 0, dirty = false, section = 'projects', busy = false;
let selection = {projects: 0, work: 0};
let pendingImages = 0;

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}
function tell(message) { statusLine.textContent = message; }
function changed() { dirty = true; tell('Có thay đổi chưa lưu.'); }
function button(parent, title, act) {
  const node = element('button', title, 'small');
  node.type = 'button'; node.addEventListener('click', act); parent.append(node); return node;
}
function field(parent, label, value, apply, type = 'text') {
  const wrap = element('label', label);
  const node = element(type === 'long' ? 'textarea' : 'input');
  if (type === 'long') node.rows = 3;
  else node.type = type;
  if (type === 'checkbox') node.checked = !!value;
  else node.value = value ?? '';
  node.addEventListener('input', () => {
    apply(type === 'checkbox' ? node.checked : node.value);
    changed();
  });
  wrap.append(node); parent.append(wrap); return node;
}
function prop(parent, item, key, label, type) {
  return field(parent, label, item[key], v => { item[key] = v; }, type);
}
function group(parent, title) {
  const box = element('details');
  box.append(element('summary', title)); parent.append(box); return box;
}
function dropdown(parent, label, options, value, apply) {
  const wrap = element('label', label), node = element('select');
  for (const [key, name] of options) node.add(new Option(name, key));
  node.value = value; node.onchange = () => apply(node.value); wrap.append(node); parent.append(wrap);
  return node;
}
function imageField(parent, label, value, apply) {
  const wrap = element('div');
  const input = field(wrap, label, value?.startsWith('data:') ? '' : value, v => {
    if (!validLink(v.trim(),true)) { input.setCustomValidity('Chọn ảnh trên máy hoặc nhập đường dẫn HTTPS hợp lệ.'); input.reportValidity(); return; }
    input.setCustomValidity(''); apply(v.trim()); show(v.trim());
  });
  const img = element('img', undefined, 'studio-thumb');
  img.alt = label;
  function show(v) {
    if (v && validLink(v, true)) { img.src = v; img.hidden = false; }
    else { img.removeAttribute('src'); img.hidden = true; }
  }
  show(value);
  const upload = element('input');
  upload.type = 'file'; upload.accept = 'image/png,image/jpeg,image/webp';
  upload.setAttribute('aria-label', 'Tải ảnh cho ' + label);
  upload.onchange = async () => {
    const file = upload.files[0];
    if (!file) return;
    pendingImages++;
    try {
      if (!['image/png','image/jpeg','image/webp'].includes(file.type)) throw Error('Chọn ảnh PNG, JPEG hoặc WebP.');
      const src = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(Error('Chưa đọc được ảnh.'));
        reader.readAsDataURL(file);
      });
      const probe = new Image(); probe.src = src; await probe.decode();
      apply(src); input.setCustomValidity(''); input.value = ''; show(src); changed();
    } catch (err) { tell(err.message); }
    finally { pendingImages--; }
  };
  wrap.append(img, upload);
  button(wrap, 'Gỡ ảnh', () => { apply(''); input.setCustomValidity(''); input.value = ''; upload.value = ''; show(''); changed(); });
  parent.append(wrap);
}
function validLink(v, image = false) {
  if (!v) return true;
  if (image && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(v)) return true;
  if (/^(?:\.\/)?assets\/[\w./-]+$/.test(v) && !v.includes('..')) return true;
  if (!image && /^(?:\?|#|\.\/\?|\.\/#)/.test(v)) return true;
  return Boolean(httpsURL(v));
}
function controls(parent, items, i, refresh, label) {
  const row = element('div', undefined, 'studio-row'); parent.append(row);
  function move(delta) {
    const j = i + delta;
    [items[j],items[i]] = [items[i],items[j]]; changed(); refresh(j);
  }
  button(row, '↑ Lên', () => move(-1)).disabled = i === 0;
  button(row, '↓ Xuống', () => move(1)).disabled = i + 1 === items.length;
  button(row, 'Xóa', () => {
    if (!confirm('Xóa ' + label + '?')) return;
    items.splice(i, 1); changed(); refresh(Math.max(0, i - 1));
  });
}
function rows(parent, title, items, make, edit, caption) {
  const box = group(parent, title);
  const list = element('div'); box.append(list);
  function draw(openIndex = -1) {
    list.replaceChildren();
    items.forEach((item, i) => {
      const card = group(list, caption(item, i) || ('Mục ' + (i+1)));
      card.open = i === openIndex;
      edit(card, item, i); controls(card, items, i, draw, 'mục này');
    });
  }
  draw();
  button(box, 'Thêm mục', () => { items.push(make()); changed(); draw(items.length - 1); });
}
function lines(parent, obj, key, label) {
  field(parent, label, (obj[key] || []).join('\n'), v => { obj[key] = v.split('\n').map(s=>s.trim()).filter(Boolean); }, 'long');
}
function metrics(parent, obj, key, title) {
  rows(parent, title, obj[key] ??= [], () => ['', ''], (box, pair) => {
    prop(box,pair,0,'Giá trị'); prop(box,pair,1,'Tên chỉ số');
  }, pair => pair.filter(Boolean).join(' · '));
}
function rich(parent, obj, key, title) {
  if (!obj[key]) return;
  const wrap = group(parent, title);
  // Calling this lazily keeps the long case studies inexpensive to open.
  wrap.addEventListener('toggle', () => {
    if (!wrap.open || wrap.dataset.ready) return;
    wrap.dataset.ready = '1';
    const template = document.createElement('template');
    template.innerHTML = obj[key];
    const content = template.content;
    const write = () => { obj[key] = template.innerHTML; };
    const walker = document.createTreeWalker(content, NodeFilter.SHOW_TEXT);
    let text;
    while ((text = walker.nextNode())) {
      const target = text, original = target.nodeValue;
      if (!original.trim()) continue;
      field(wrap, target.parentElement?.tagName.match(/^H\d$/) ? 'Tiêu đề' : 'Văn bản',
        original.trim(), v => { target.nodeValue = original.match(/^\s*/)[0] + v + original.match(/\s*$/)[0]; write(); },
        original.length > 90 ? 'long' : 'text');
    }
    for (const img of content.querySelectorAll('img')) {
      imageField(wrap, 'Ảnh · ' + (img.alt || 'Minh họa'), img.getAttribute('src'), v => {
        const link = img.closest('a[data-evidence]');
        img.setAttribute('src', v); if (link) link.setAttribute('href', v); write();
      });
      field(wrap, 'Mô tả ảnh', img.alt, v => { img.alt=v; write(); });
    }
    for (const a of content.querySelectorAll('a[href]:not([data-evidence])')) {
      const input = field(wrap, 'Liên kết · ' + a.textContent.trim().slice(0,60), a.getAttribute('href'), v => {
        if (validLink(v)) { a.setAttribute('href',v); write(); input.setCustomValidity(''); }
        else { input.setCustomValidity('Dùng URL HTTPS hoặc liên kết trong portfolio.'); input.reportValidity(); }
      });
    }
  });
}
function projectForm(parent, p) {
  prop(parent,p,'title','Tên dự án'); prop(parent,p,'meta','Ngành / thời lượng');
  prop(parent,p,'summary','Tóm tắt','long');
  dropdown(parent, 'Nhóm dự án', ['general','seodo','toponseek'].map(k=>[k,data.site[k]]), p.agency || 'general', v => {
    if (v === 'general') delete p.agency; else p.agency=v; changed();
  });
  imageField(parent, 'Logo trên tab dự án', p.logo, v=>{p.logo=v;});
  prop(parent,p,'logoDark','Nền tối cho logo','checkbox');
  imageField(parent,'Ảnh bìa',p.image,v=>{p.image=v;});
  imageField(parent,'Ảnh chụp website',p.siteSnapshot,v=>{p.siteSnapshot=v;});
  rows(parent,'Ảnh báo cáo dự án',p.gallery ??= [],()=>({image:'',caption:''}),(box,photo)=>{
    imageField(box,'Ảnh báo cáo',photo.image,v=>{photo.image=v;}); prop(box,photo,'caption','Chú thích');
  }, photo=>photo.caption);
  prop(parent,p,'url','Website dự án'); prop(parent,p,'embed','Nhúng website','checkbox');
  prop(parent,p,'wideEmbed','Hiển thị khung nhúng rộng','checkbox');
  if (!p.body) lines(parent,p,'details','Vai trò và kết quả · mỗi ý một dòng');
  rich(parent,p,'body','Chi tiết case study · văn bản, ảnh và liên kết');
  if (p.metrics) metrics(parent,p,'metrics','Chỉ số SEO');
  for (const [key, title] of [['googleAds','Google Ads'],['searchConsole','Google Search Console']]) {
    if (!p[key]) continue;
    const box = group(parent,title);
    metrics(box,p[key],'metrics','Chỉ số');
    for (const [k,label] of [['summary','Tóm tắt'],['source','Nguồn'],['note','Ghi chú']])
      if (k in p[key]) prop(box,p[key],k,label,'long');
  }
}
function workForm(parent,w) {
  prop(parent,w,'company','Công ty'); prop(parent,w,'role','Chức danh'); prop(parent,w,'period','Thời gian');
  lines(parent,w,'details','Công việc · mỗi ý một dòng');
  rows(parent,'Liên kết',w.links ??= [],()=>({label:'',path:''}),(box,a)=>{
    prop(box,a,'label','Tên liên kết'); prop(box,a,'path','Đường dẫn');
  }, a=>a.label);
}
function recordSection() {
  const items = data[section], isProject = section==='projects';
  const name = isProject ? 'dự án' : 'mốc công tác';
  const refresh = i=>{ selection[section]=i; render(); };
  const i = Math.min(selection[section],Math.max(0,items.length-1));
  dropdown(panel, 'Chọn '+name, items.map((item,idx)=>[String(idx),item.title || item.company || 'Mục mới']), String(i), v=>refresh(Number(v)));
  button(panel, 'Thêm '+name, () => {
    items.push(isProject ? {id:'entry-'+crypto.randomUUID(),title:'Dự án mới',meta:'',summary:'',details:[]} :
      {company:'Công ty mới',period:'',role:'',details:[]});
    changed(); refresh(items.length-1);
  });
  if (!items[i]) return;
  controls(panel,items,i,refresh,name+' này');
  (isProject ? projectForm : workForm)(panel,items[i]);
  previewLink.href = isProject ? './?project='+encodeURIComponent(items[i].id) : './?view=profile';
}
function render() {
  panel.replaceChildren(element('h2',sections[section])); previewLink.href='./';
  for (const b of document.querySelectorAll('#sections button')) b.setAttribute('aria-current', String(b.value===section));
  if (section==='projects' || section==='work') return recordSection();
  if (section==='home') {
    prop(panel,data,'name','Họ tên'); prop(panel,data,'role','Chức danh');
    prop(panel,data,'intro','Giới thiệu','long'); imageField(panel,'Ảnh chân dung',data.site.avatar,v=>{data.site.avatar=v;});
    lines(panel,data,'tags','Chuyên môn · mỗi mục một dòng'); metrics(panel,data,'stats','Kinh nghiệm và kết quả');
    rich(panel,data,'other','Dự án khác'); return;
  }
  if (section==='skills') { previewLink.href='./?view=about'; return rich(panel,data,'skills','Nội dung năng lực'); }
  if (section==='automation') {
    previewLink.href='./?view=lab';
    prop(panel,data.automation,'intro','Giới thiệu','long');
    const training = group(panel,'SEODO Automation Social Matrix');
    for (const [k,l] of [['label','Tên liên kết'],['preview','URL nhúng video'],['path','URL mở video']]) prop(training,data.trainingLink,k,l);
    rich(panel,data.automation,'body','Các luồng AI & Automation');
    const g=data.automation.videoGallery;
    prop(panel,g,'folder','Thư mục video Google Drive');
    rows(panel,'Video trong quy trình',g.videos,()=>({id:'',title:'',path:''}),(box,v)=>{
      prop(box,v,'title','Tên video'); field(box,'Liên kết Google Drive',v.path,s=>{
        v.path=s.trim(); v.id=v.path.match(/\/d\/([\w-]+)/)?.[1] || '';
      });
    },v=>v.title); return;
  }
  for (const [k,l] of Object.entries({footerRole:'Chức danh ở chân trang',email:'Email',phone:'Điện thoại',
    projects:'Menu dự án',about:'Menu năng lực',lab:'Menu AI',profile:'Menu công tác',general:'Tab dự án chung',seodo:'Tab SEODO',toponseek:'Tab TopOnSeek'})) prop(panel,data.site,k,l);
  const labels = group(panel,'Tiêu đề và nút trên website');
  for (const key of Object.keys(data.labels)) prop(labels,data.labels,key,portfolio.labels[key]);
  for (const k of ['seodo','toponseek']) imageField(panel,'Logo '+data.site[k],data.collectionLogos[k],v=>{data.collectionLogos[k]=v;});
  for (const [k,l] of [['accent','Màu nhấn'],['paper','Màu nền'],['ink','Màu chữ']]) prop(panel,data.site,k,l,'color');
}

function validate() {
  if (pendingImages) throw Error('Vui lòng đợi tải ảnh xong.');
  if (!data.name.trim()) throw Error('Điền họ tên trong phần hồ sơ.');
  const check = (value,label,img=false) => { if (!validLink(value,img)) throw Error(label+' có đường dẫn không hợp lệ.'); };
  for (const p of data.projects) {
    if (!p.title.trim()) throw Error('Mỗi dự án cần có tên.');
    check(p.url,p.title+' · Website');
    for (const k of ['image','siteSnapshot','logo']) check(p[k],p.title+' · Ảnh',true);
    for (const photo of p.gallery || []) {
      if (!photo.image) throw Error(p.title+' có mục ảnh báo cáo còn trống.');
      check(photo.image,'Ảnh báo cáo '+p.title,true);
    }
  }
  for (const w of data.work) {
    if (!w.company.trim()) throw Error('Điền tên công ty cho mỗi mốc công tác.');
    for (const l of w.links || []) check(l.path,'Liên kết '+w.company);
  }
  for (const v of data.automation.videoGallery.videos) {
    if (!v.title.trim() || !/^[\w-]+$/.test(v.id)) throw Error('Kiểm tra tên và URL Google Drive của video.');
    check(v.path,'URL video');
  }
  for (const v of [data.trainingLink.path,data.trainingLink.preview,data.automation.videoGallery.folder]) check(v,'Liên kết đào tạo');
  for (const v of [data.site.avatar,...Object.values(data.collectionLogos)]) check(v,'Ảnh nhận diện',true);
  const invalid = panel.querySelector(':invalid'); if (invalid) { invalid.reportValidity(); throw Error('Kiểm tra trường vừa chỉnh sửa.'); }
}

async function saveDraft() {
  const saved = await studioRecord('readwrite', previous => {
    if ((previous?.revision || 0) !== revision) throw Error('Một tab khác đã lưu phiên bản mới. Hãy xuất ZIP để giữ bản của bạn trước khi tải lại trang.');
    return {revision:revision+1,data};
  });
  revision=saved.revision; dirty=false;
  try { localStorage.setItem(studioKey,String(revision)); } catch { /* The IndexedDB save has completed. */ }
}
async function websiteZip(snapshot) {
  const manifest = await fetch('./bundle-files.json',{cache:'no-store'});
  if (!manifest.ok) throw Error('Không tải được danh sách tệp website.');
  const paths = await manifest.json(), zip = new JSZip();
  await Promise.all(paths.map(async path=>{
    if (path==='content.js' || path===additionsFile) return;
    const response=await fetch('./'+path,{cache:'no-cache'});
    if (!response.ok) throw Error('Không thể đóng gói '+path);
    zip.file(path,await response.arrayBuffer());
  }));
  snapshot.edition=crypto.randomUUID();
  zip.file('content.js','const portfolio = '+JSON.stringify(snapshot,null,2)+';\n');
  zip.file(additionsFile,JSON.stringify(emptyEntries(),null,2)+'\n');
  return zip.generateAsync({type:'blob',compression:'DEFLATE'});
}

async function action(exporting) {
  if (busy) return;
  busy=true; saveButton.disabled=exportButton.disabled=true;
  panel.inert=document.querySelector('#sections').inert=true;
  try {
    validate();
    if (exporting) {
      tell('Đang đóng gói toàn bộ website và ảnh…');
      const result = await websiteZip(structuredClone(data));
      const url=URL.createObjectURL(result), a=element('a');
      a.href=url; a.download='hailewis-portfolio.zip'; document.body.append(a); a.click(); a.remove();
      setTimeout(()=>URL.revokeObjectURL(url),60000); tell('Đã xuất ZIP với nội dung hiện tại.');
    } else {
      await saveDraft(); tell('Đã lưu trên trình duyệt này. Chọn Xem portfolio để kiểm tra.');
    }
  } catch(e) { tell('Chưa hoàn tất. '+e.message); }
  finally { busy=false; panel.inert=document.querySelector('#sections').inert=false; saveButton.disabled=exportButton.disabled=false; }
}
async function init() {
  if (location.protocol === 'file:') {tell('Để chỉnh sửa và xuất ZIP, hãy mở website bằng máy chủ cục bộ theo HUONG-DAN.txt.'); return;}
  let saved, drafts=emptyEntries();
  try {saved=await studioRecord('readonly');} catch { /* Export still works without database access. */ }
  if (saved) {data=saved.data;revision=saved.revision;}
  else {
    try { drafts=loadDrafts(); } catch { /* Ignore unavailable legacy storage. */ }
    data=editablePortfolio(portfolio,mergeEntries(await fetchPublished(),drafts));
  }
  for (const [k,label] of Object.entries(sections)) {
    const b=button(document.querySelector('#sections'),label,()=>{section=k;render();}); b.value=k;
  }
  saveButton.onclick=()=>action(false); exportButton.onclick=()=>action(true);
  previewLink.addEventListener('click', async event=>{
    if (!dirty) return;
    event.preventDefault(); tell('Chọn Lưu thay đổi trước khi xem bản vừa sửa.');
  });
  window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue='';}});
  render(); saveButton.disabled=exportButton.disabled=false;
  tell(saved ? 'Đã mở bản bạn lưu trên trình duyệt này.' : 'Đã mở nội dung của website.');
}
init().catch(e=>tell('Chưa mở được trình chỉnh sửa. '+e.message));
