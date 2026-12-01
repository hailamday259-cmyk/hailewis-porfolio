const REPO = 'hailamday259-cmyk/hailewis-porfolio';
const OWNER = 'hailamday259-cmyk';
const BRANCH = 'gh-pages';
const encoder = new TextEncoder();
const b64 = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes)));
const unb64 = value => Uint8Array.from(atob(value), c => c.charCodeAt(0));
const json = (value, status = 200) => new Response(JSON.stringify(value), {
  status, headers: {'Content-Type':'application/json', 'Cache-Control':'no-store'}
});
function failure(message, status = 400) { throw Object.assign(new Error(message), {status}); }
async function seal(env, value) {
  const key = await crypto.subtle.importKey('raw',unb64(env.SESSION_KEY),'AES-GCM',false,['encrypt']);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const body = await crypto.subtle.encrypt({name:'AES-GCM',iv},key,encoder.encode(JSON.stringify(value)));
  return b64(iv)+'.'+b64(body);
}
async function open(env, value, kind) {
  try {
    const [iv,body] = value.split('.');
    const key = await crypto.subtle.importKey('raw',unb64(env.SESSION_KEY),'AES-GCM',false,['decrypt']);
    const data = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:unb64(iv)},key,unb64(body))));
    if(data.kind !== kind || data.exp < Date.now()) throw Error();
    return data;
  } catch { failure('Phiên đăng nhập hết hạn. Hãy đăng nhập lại.',401); }
}
async function github(token, path, method='GET', body) {
  const result = await fetch('https://api.github.com'+path,{
    method,headers:{Authorization:'Bearer '+token,Accept:'application/vnd.github+json',
      'X-GitHub-Api-Version':'2022-11-28','User-Agent':'Hailewis-Portfolio','Content-Type':'application/json'},
    body:body===undefined?undefined:JSON.stringify(body)
  });
  const data=await result.json();
  if(!result.ok) {
    // GitHub names the missing permission in its own message, so keep both it
    // and the call that failed: the generic text alone cannot be diagnosed.
    const detail=' ['+method+' '+path.split('?')[0]+' → '+result.status+
      (data.message?': '+data.message:'')+']';
    failure((result.status===401?'Hãy đăng nhập GitHub lại.':
      result.status===403?'GitHub chưa cấp đủ quyền cho ứng dụng.':
      'GitHub chưa hoàn tất yêu cầu ('+result.status+').')+detail,
      result.status===401?401:502);
  }
  return data;
}
async function authorize(req,env) {
  const auth=await open(env,req.headers.get('Authorization')?.replace(/^Bearer /,'')||'','session');
  if(auth.login!==OWNER) failure('Tài khoản không được cấp quyền.',403);
  const repo=await github(auth.token,'/repos/'+REPO);
  if(!repo.permissions?.push) failure('Tài khoản chưa có quyền ghi vào repo.',403);
  return auth.token;
}
async function route(req, env) {
  const url=new URL(req.url), origin=env.EDITOR_ORIGIN;
  if(!env.GITHUB_CLIENT_ID || !env.GITHUB_CLIENT_SECRET || !env.SESSION_KEY) return json({error:'Dịch vụ cần cấu hình GitHub App và SESSION_KEY.'},503);
  if(req.method==='GET' && url.pathname==='/auth/start') {
    const nonce=crypto.randomUUID();
    const cookie=await seal(env,{kind:'state',nonce,exp:Date.now()+600000});
    const next=new URL('https://github.com/login/oauth/authorize');
    next.searchParams.set('client_id',env.GITHUB_CLIENT_ID);
    next.searchParams.set('redirect_uri',url.origin+'/auth/callback');
    next.searchParams.set('state',nonce);
    return new Response(null,{status:302,headers:{Location:next.href,
      'Set-Cookie':'oauth_state='+encodeURIComponent(cookie)+'; HttpOnly; Secure; SameSite=Lax; Path=/auth; Max-Age=600','Cache-Control':'no-store'}});
  }
  if(req.method==='GET' && url.pathname==='/auth/callback') {
    const cookie=req.headers.get('Cookie')?.match(/(?:^|; )oauth_state=([^;]+)/)?.[1];
    const state=await open(env,decodeURIComponent(cookie||''),'state');
    if(url.searchParams.get('state')!==state.nonce || !url.searchParams.get('code')) failure('Phiên đăng nhập không hợp lệ.',403);
    const result=await fetch('https://github.com/login/oauth/access_token',{method:'POST',
      headers:{Accept:'application/json','Content-Type':'application/json'},body:JSON.stringify({
        client_id:env.GITHUB_CLIENT_ID,client_secret:env.GITHUB_CLIENT_SECRET,
        code:url.searchParams.get('code'),redirect_uri:url.origin+'/auth/callback'})});
    const grant=await result.json();
    if(!result.ok || !grant.access_token) failure('GitHub chưa cấp quyền đăng nhập.',401);
    const user=await github(grant.access_token,'/user');
    if(user.login!==OWNER) failure('Đăng nhập bằng tài khoản '+OWNER+'.',403);
    const token=await seal(env,{kind:'session',token:grant.access_token,login:user.login,exp:Date.now()+3600000});
    const nonce=crypto.randomUUID();
    return new Response('<!doctype html><meta charset="utf-8"><title>GitHub đã kết nối</title><p>Đã kết nối. Bạn có thể trở về editor.</p><script nonce="'+nonce+'">window.opener?.postMessage('+JSON.stringify({type:'hailewis-github-auth',token})+','+JSON.stringify(origin)+');window.close()</script>',{
      headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store',
        'Content-Security-Policy':"default-src 'none'; script-src 'nonce-"+nonce+"'",
        'Set-Cookie':'oauth_state=; HttpOnly; Secure; SameSite=Lax; Path=/auth; Max-Age=0'}});
  }
  if(req.headers.get('Origin')!==origin) failure('Nguồn yêu cầu không hợp lệ.',403);
  const token=await authorize(req,env);
  const prefix='/repos/'+REPO;
  if(req.method==='GET' && url.pathname==='/session') {
    const ref=await github(token,prefix+'/git/ref/heads/'+BRANCH);
    const file=await github(token,prefix+'/contents/content.js?ref='+ref.object.sha);
    // The contents API answers with an empty body above 1 MB, so read the blob itself.
    const blob=file.encoding==='base64'?file:await github(token,prefix+'/git/blobs/'+file.sha);
    const text=new TextDecoder().decode(unb64(blob.content.replace(/\s/g,'')));
    const original=JSON.parse(text.trim().slice('const portfolio = '.length,-1));
    const fingerprint=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',encoder.encode(JSON.stringify(original)))),b=>b.toString(16).padStart(2,'0')).join('');
    return json({login:OWNER,head:ref.object.sha,fingerprint});
  }
  if(req.method==='POST' && url.pathname==='/publish') {
    const raw=await req.text();
    if(encoder.encode(raw).length>25000000) failure('Gói xuất bản quá lớn. Hãy giảm dung lượng ảnh.',413);
    let body;
    try {body=JSON.parse(raw);} catch {failure('Dữ liệu xuất bản không hợp lệ.');}
    if(!/^[a-f0-9]{40}$/.test(body.expectedHead) || !/^[a-f0-9-]{36}$/.test(body.requestId) ||
      !body.portfolio || !Array.isArray(body.portfolio.projects) || !Array.isArray(body.portfolio.work) ||
      typeof body.portfolio.name!=='string' || !/^[A-Za-z0-9+/=]+$/.test(body.zip||'')) failure('Thiếu dữ liệu xuất bản.');
    const message='Update portfolio from editor ['+body.requestId+']';
    const ref=await github(token,prefix+'/git/ref/heads/'+BRANCH);
    const head=await github(token,prefix+'/git/commits/'+ref.object.sha);
    if(head.message===message) return json({sha:ref.object.sha,repeated:true});
    if(ref.object.sha!==body.expectedHead) failure('Repo đã có thay đổi mới. Tải lại editor và đối chiếu nội dung trước khi xuất bản.',409);
    const content='const portfolio = '+JSON.stringify(body.portfolio,null,2)+';\n';
    const files=[
      ['content.js',content,'utf-8'],
      ['portfolio-additions.json','{"projects":[],"work":[]}\n','utf-8'],
      ['hailewis-portfolio.zip',body.zip,'base64']
    ];
    const tree=[];
    for(const [path,data,encoding] of files) {
      const blob=await github(token,prefix+'/git/blobs','POST',{content:data,encoding});
      tree.push({path,sha:blob.sha,mode:'100644',type:'blob'});
    }
    const next=await github(token,prefix+'/git/trees','POST',{base_tree:head.tree.sha,tree});
    const commit=await github(token,prefix+'/git/commits','POST',{message,tree:next.sha,parents:[ref.object.sha]});
    // GitHub rejects the update if another writer advanced the branch.
    await github(token,prefix+'/git/refs/heads/'+BRANCH,'PATCH',{sha:commit.sha,force:false});
    return json({sha:commit.sha});
  }
  if(req.method==='GET' && url.pathname==='/status') {
    const sha=url.searchParams.get('sha');
    if(!/^[a-f0-9]{40}$/.test(sha||'')) failure('Mã commit không hợp lệ.');
    const builds=await github(token,prefix+'/pages/builds?per_page=30');
    const build=builds.find(item=>item.commit===sha);
    return json({sha,status:build?.status||'queued',url:'https://hailamday259-cmyk.github.io/hailewis-porfolio/'});
  }
  return json({error:'Không tìm thấy chức năng.'},404);
}
export default {
  async fetch(req,env) {
    const path=new URL(req.url).pathname;
    const api=path.startsWith('/auth/') || ['/session','/publish','/status'].includes(path);
    if(!api && env.ASSETS) return env.ASSETS.fetch(req);
    const allowed=req.headers.get('Origin')===env.EDITOR_ORIGIN;
    let res;
    if(req.method==='OPTIONS') res=new Response(null,{status:allowed?204:403});
    else try {res=await route(req,env);} catch(e) {res=json({error:e.status?e.message:'Dịch vụ tạm thời chưa hoàn tất yêu cầu. Vui lòng thử lại.'},e.status||500);}
    const headers=new Headers(res.headers);
    if(allowed) {
      headers.set('Access-Control-Allow-Origin',env.EDITOR_ORIGIN);
      headers.set('Access-Control-Allow-Headers','Content-Type, Authorization');
      headers.set('Access-Control-Allow-Methods','GET, POST, OPTIONS');
      headers.set('Vary','Origin');
    }
    return new Response(res.body,{status:res.status,headers});
  }
};
