/* Culture Connect v2 &mdash; Core JS */

// -- Theme ---------------------------------------------------------------------
const Theme = {
  get()  { return localStorage.getItem('cc_theme')||'light' },
  set(t) { localStorage.setItem('cc_theme',t); document.documentElement.setAttribute('data-theme',t) },
  toggle(){ this.set(this.get()==='dark'?'light':'dark'); this.icon() },
  icon() { const e=document.getElementById('theme-icon'); if(e) e.textContent=this.get()==='dark'?'L':'D' },
  init() { this.set(this.get()); this.icon() }
};
Theme.init();

// -- Auth ----------------------------------------------------------------------
const Auth = {
  getUser()   { try{return JSON.parse(localStorage.getItem('cc_user'))}catch{return null} },
  getAccess() { return localStorage.getItem('cc_access') },
  getRefresh(){ return localStorage.getItem('cc_refresh') },
  isLoggedIn(){ return !!(this.getAccess()&&this.getUser()) },
  role()      { return this.getUser()?.role },
  save(d)     { localStorage.setItem('cc_user',JSON.stringify(d.user)); localStorage.setItem('cc_access',d.access); localStorage.setItem('cc_refresh',d.refresh) },
  clear()     { ['cc_user','cc_access','cc_refresh'].forEach(k=>localStorage.removeItem(k)) }
};

// -- API -----------------------------------------------------------------------
async function request(method,path,body,isForm){
  const h={};
  const t=Auth.getAccess();
  if(t) h['Authorization']=`Bearer ${t}`;
  if(!isForm&&body) h['Content-Type']='application/json';
  const o={method,headers:h};
  if(body) o.body=isForm?body:JSON.stringify(body);
  let res=await fetch(`/api${path}`,o);
  if(res.status===401&&Auth.getRefresh()){
    const rr=await fetch('/api/auth/refresh',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({refresh:Auth.getRefresh()})});
    if(rr.ok){
      const rd=await rr.json(); localStorage.setItem('cc_access',rd.access);
      h['Authorization']=`Bearer ${rd.access}`; res=await fetch(`/api${path}`,{method,headers:h,body:o.body});
    } else { Auth.clear(); toast('Session expired, please sign in','error'); setTimeout(()=>window.location.href='/pages/login.html',1500); return {ok:false}; }
  }
  return res.json();
}
const api={
  get:(p)=>request('GET',p),
  post:(p,b)=>request('POST',p,b),
  put:(p,b)=>request('PUT',p,b),
  del:(p)=>request('DELETE',p),
  upload:(p,f)=>request('POST',p,f,true),
  putUp:(p,f)=>request('PUT',p,f,true),
};

// -- Toast ---------------------------------------------------------------------
function toast(msg,type='info'){
  let c=document.getElementById('toasts');
  if(!c){c=document.createElement('div');c.id='toasts';document.body.appendChild(c)}
  const ico={success:'[OK]',error:'[Error]',info:'[Info]'};
  const el=document.createElement('div');
  el.className=`toast toast-${type}`;
  el.innerHTML=`<span>${ico[type]||'[Info]'}</span><span>${msg}</span>`;
  c.appendChild(el);
  setTimeout(()=>{el.style.animation='toastOut 0.3s ease forwards';setTimeout(()=>el.remove(),300)},3200);
}

async function logout(){
  await api.post('/auth/logout',{refresh:Auth.getRefresh()}).catch(()=>{});
  Auth.clear(); toast('Signed out','success');
  setTimeout(()=>window.location.href='/',800);
}

// -- Navbar ---------------------------------------------------------------------
function renderNav(){
  const el=document.getElementById('nav-actions');
  if(!el) return;
  const user=Auth.getUser();
  const nl=document.getElementById('nav-links');

  if(nl){
    // Remove previously injected links
    nl.querySelectorAll('.injected').forEach(l=>l.remove());
    if(user){
      if(user.role==='admin')
        nl.insertAdjacentHTML('beforeend','<li class="injected nav-admin-link"><a href="/pages/admin.html">Admin Panel</a></li>');
      else if(user.role==='vendor')
        nl.insertAdjacentHTML('beforeend','<li class="injected"><a href="/pages/vendor.html">My Dashboard</a></li>');
      nl.insertAdjacentHTML('beforeend','<li class="injected"><a href="/pages/add-place.html">+ Add Place</a></li>');
    }
  }

  if(user){
    const dash=user.role==='admin'?'/pages/admin.html':user.role==='vendor'?'/pages/vendor.html':'/pages/profile.html';
    el.innerHTML=`
      <a href="${dash}" class="nav-user">
        <div class="nav-avatar">${user.name.slice(0,2).toUpperCase()}</div>
        <span style="font-size:0.84rem;font-weight:600">${user.name.split(' ')[0]}</span>
      </a>
      <button class="btn btn-ghost btn-sm" onclick="logout()">Sign Out</button>`;
  } else {
    el.innerHTML=`<a href="/pages/login.html" class="btn btn-ghost btn-sm">Sign In</a>
      <a href="/pages/register.html" class="btn btn-primary btn-sm">Join Free</a>`;
  }

  document.querySelectorAll('.nav-links a').forEach(a=>{
    const h=a.getAttribute('href');
    a.classList.toggle('active',window.location.pathname===h||
      (h!=='/'&&window.location.pathname.startsWith(h.replace('.html',''))));
  });
}

// -- Helpers -------------------------------------------------------------------
function fmtDate(d){ return d?new Date(d).toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'}):''; }
function fmtNum(n) { return Number(n||0).toLocaleString('en-IN'); }
function trunc(s,n){ return s&&s.length>n?s.slice(0,n)+'&hellip;':(s||''); }

function destCard(d){
  // Emoji injected via textContent after render to avoid charset issues
  const uid = 'dc' + d.id;
  const img = d.cover_image
    ? `<img class="dest-card-img" src="${d.cover_image}" alt="${d.title}" loading="lazy">`
    : `<div class="dest-card-ph" id="ph${uid}"></div>`;
  const fee = (d.entry_fee && d.entry_fee !== '0')
    ? `<span class="fee-badge">&#8377;${d.entry_fee}</span>`
    : `<span class="fee-badge" style="color:var(--success)">Free</span>`;
  const comm = d.submitted_by_role === 'user'
    ? `<span style="font-size:0.66rem;background:var(--teallt);color:var(--teal);padding:0.08rem 0.38rem;border-radius:8px;font-weight:700;margin-left:0.3rem">Community</span>` : '';
  const feat = d.is_featured ? '<span class="feat-ribbon">Featured</span>' : '';
  const rating = `<span class="rating-sm">&#11088; ${d.avg_rating||'&#8212;'} <span style="color:var(--text3);font-weight:400">(${d.review_count||0})</span></span>`;
  const loc = `<span style="font-size:0.78rem;color:var(--text3)">&#128205; ${d.city}, ${d.state||'Karnataka'}</span>`;
  setTimeout(function(){
    var ph = document.getElementById('ph'+uid); if(ph) ph.textContent = d.cat_icon || '';
    var cb = document.getElementById('cb'+uid); if(cb) cb.textContent = (d.cat_icon ? d.cat_icon + ' ' : '') + (d.cat_name||'');
    var fr = document.getElementById('fr'+uid); if(fr) fr.textContent = 'Featured';
  }, 0);
  return `<div class="card dest-card" onclick="window.location.href='/pages/destination.html?slug=${d.slug}'">
    <div style="position:relative">${img}${d.is_featured ? '<span class="feat-ribbon" id="fr'+uid+'"></span>' : ''}</div>
    <div class="dest-card-body">
      <div style="display:flex;align-items:center;flex-wrap:wrap;gap:0.25rem;margin-bottom:0.38rem">
        <span class="cat-badge" id="cb${uid}"></span>${comm}
      </div>
      <div class="dest-card-title">${d.title}</div>
      <div class="dest-card-loc">${loc}</div>
      ${d.short_desc ? `<p style="font-size:0.78rem;color:var(--text3);margin-top:0.38rem;line-height:1.5">${trunc(d.short_desc, 85)}</p>` : ''}
      <div class="dest-card-foot">${rating}${fee}</div>
    </div>
  </div>`;
}


// Stars widget
function starsWidget(containerId, onSet){
  const el=document.getElementById(containerId);
  if(!el) return;
  let val=0;
  el.innerHTML='<span>&#11088;</span><span>&#11088;</span><span>&#11088;</span><span>&#11088;</span><span>&#11088;</span>';
  const spans=el.querySelectorAll('span');
  function paint(n){ spans.forEach((s,i)=>s.classList.toggle('on',i<n)); }
  spans.forEach((s,i)=>{
    s.onclick=()=>{ val=i+1; paint(val); if(onSet) onSet(val); };
    s.onmouseover=()=>paint(i+1);
    s.onmouseout=()=>paint(val);
  });
  return ()=>val;
}

function openLightbox(src){
  const lb=document.createElement('div'); lb.className='lightbox';
  lb.innerHTML=`<span class="lightbox-close" onclick="this.parentElement.remove()">&times;</span><img src="${src}" alt="">`;
  lb.onclick=e=>{ if(e.target===lb) lb.remove(); };
  document.body.appendChild(lb);
}

// Karnataka logo SVG (Gandabherunda &mdash; mythical two-headed bird, Karnataka state emblem)
function karnatakaLogo(size=34){
  return `<svg width="${size}" height="${size}" viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg" class="logo-img">
    <circle cx="20" cy="20" r="20" fill="#E8710A"/>
    <!-- Simplified Gandabherunda / Karnataka inspired emblem -->
    <text x="50%" y="55%" dominant-baseline="middle" text-anchor="middle" font-size="18" font-family="serif" font-weight="700" fill="#fff">CC</text>
  </svg>`;
}

document.addEventListener('DOMContentLoaded',()=>{
  renderNav();
  const ham=document.getElementById('hamburger');
  const nl=document.querySelector('.nav-links');
  if(ham&&nl) ham.addEventListener('click',()=>nl.classList.toggle('open'));
  document.querySelectorAll('.modal-overlay').forEach(o=>{
    o.addEventListener('click',e=>{ if(e.target===o) o.style.display='none'; });
  });
});
