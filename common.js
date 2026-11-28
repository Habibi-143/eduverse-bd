/* Eduverse Excellence · shared layer.
   BACKEND block = every call to the database, login and file storage. To move to another provider, only this block changes. */
import{videoInfo,SHARE_URL,SHARE_TEXT}from"./content.js";
(()=>{
const R=document.documentElement,$=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const E=s=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const H=s=>{let h=5381;for(const c of s)h=(h*33^c.codePointAt(0))>>>0;return"h"+h.toString(36)};
/* ===== BACKEND (Supabase) ===== */
const config=window.EV_CONFIG||{};
let rawUrl=config.supabaseUrl,rawKey=config.supabaseAnonKey;
if(!rawUrl||rawUrl.startsWith("%VITE_")||!rawKey||rawKey.startsWith("%VITE_")){
  if(typeof import.meta!=="undefined"&&import.meta.env){
    rawUrl=import.meta.env.VITE_SUPABASE_URL||rawUrl;
    rawKey=import.meta.env.VITE_SUPABASE_ANON_KEY||rawKey;
  }
}
if(!rawUrl||rawUrl.startsWith("%VITE_"))rawUrl="https://mckgznkrvlafbknqdozu.supabase.co";
if(!rawKey||rawKey.startsWith("%VITE_"))rawKey="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1ja2d6bmtydmxhZmJrbnFkb3p1Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTUzMzkwMTIsImV4cCI6MjExMDkxNTAxMn0.on0ZCN0nCk2kAQzs6mNq4UdgsrTPtOMe_Cj94o2Btug";
const SB=String(rawUrl||"").replace(/\/+$/,""),KEY=String(rawKey||"");
if(!/^https:\/\/[^/]+\.supabase\.co$/.test(SB)||!KEY)throw new Error("Supabase configuration is missing. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env, then run npm run dev or npm run build.");
const sess=()=>{try{return JSON.parse(localStorage.getItem("ev-s"))}catch(e){return null}};
async function refresh(){const s=sess();if(!s||!s.refresh_token)return false;const r=await fetch(SB+"/auth/v1/token?grant_type=refresh_token",{method:"POST",headers:{apikey:KEY,"Content-Type":"application/json"},body:JSON.stringify({refresh_token:s.refresh_token})});if(!r.ok)return false;try{localStorage.setItem("ev-s",JSON.stringify(await r.json()))}catch(e){}return true}
async function nfetch(u,i,tries){tries=tries||((i&&i.method&&i.method!=="GET")?1:3);for(let n=1;;n++){const c=new AbortController(),tm=setTimeout(()=>c.abort(),30000);try{const r=await fetch(u,Object.assign({},i,{signal:c.signal}));clearTimeout(tm);return r}catch(e){clearTimeout(tm);if(n>=tries)throw Object.assign(new Error("Failed to fetch"),{net:true});await new Promise(r=>setTimeout(r,700*n))}}}
async function rest(p,o={},retry=1){const s=sess(),h={apikey:KEY,"Content-Type":"application/json",Prefer:o.pr||"return=representation"};if(s)h.Authorization="Bearer "+s.access_token;const r=await nfetch(SB+"/rest/v1/"+p,{method:o.m||"GET",headers:h,body:o.b?JSON.stringify(o.b):undefined});if(r.status===401&&retry&&s&&await refresh())return rest(p,o,0);if(!r.ok)throw new Error(await r.text());return r.status===204?null:r.json().catch(()=>null)}
const isAdmin=async()=>{if(!sess())return false;try{return(await rest("rpc/is_admin",{m:"POST",b:{}}))===true}catch(e){return false}};
async function upload(f,bucket="site-media"){const s=sess(),p="u-"+Date.now()+"-"+f.name.replace(/[^\w.]/g,"_");const r=await fetch(SB+"/storage/v1/object/"+bucket+"/"+p,{method:"POST",headers:{apikey:KEY,Authorization:"Bearer "+s.access_token,"Content-Type":f.type||"application/octet-stream"},body:f});if(!r.ok)throw new Error(await r.text());return SB+"/storage/v1/object/public/"+bucket+"/"+p}
async function deleteFile(urlOrPath,bucket="site-media"){
  if(!urlOrPath)return false;
  let path=String(urlOrPath);
  const pfx=`/storage/v1/object/public/${bucket}/`;
  const i=path.indexOf(pfx);
  if(i!==-1)path=path.slice(i+pfx.length);
  else path=path.replace(new RegExp(`^.*\\/${bucket}\\/`),"");
  path=path.replace(/^\/+/,"");
  const s=sess();if(!s)return false;
  try{
    const r=await fetch(SB+"/storage/v1/object/"+bucket+"/"+path.split("/").map(encodeURIComponent).join("/"),{method:"DELETE",headers:{apikey:KEY,Authorization:"Bearer "+s.access_token}});
    return r.ok;
  }catch(e){return false}
}
async function getStorageStats(bucket="site-media"){
  try{
    const res=await rest("rpc/get_storage_stats",{m:"POST",b:{p_bucket:bucket}});
    if(res&&res.total_bytes!==undefined)return res;
  }catch(e){}
  const s=sess();if(!s)return null;
  try{
    const r=await fetch(SB+"/storage/v1/object/list/"+bucket,{method:"POST",headers:{apikey:KEY,Authorization:"Bearer "+s.access_token,"Content-Type":"application/json"},body:JSON.stringify({prefix:"",limit:500,sortBy:{column:"created_at",order:"desc"}})});
    if(!r.ok)return null;
    const items=await r.json();
    let total=0;
    const files=(items||[]).map(x=>{
      const sz=x.metadata&&x.metadata.size||0;
      total+=sz;
      return{name:x.name,size:sz,mimetype:x.metadata&&x.metadata.mimetype||"",created_at:x.created_at,updated_at:x.updated_at};
    });
    const quota=1073741824;
    return{bucket,total_bytes:total,quota_bytes:quota,available_bytes:Math.max(0,quota-total),used_percent:+(total/quota*100).toFixed(2),file_count:files.length,files};
  }catch(e){return null}
}
/* ===== end BACKEND ===== */
const saveSet=(k,v)=>rest("settings?on_conflict=key",{m:"POST",pr:"resolution=merge-duplicates,return=minimal",b:[{key:k,value:v,updated_at:new Date().toISOString()}]});
const getSet=async k=>((await rest("settings?key=eq."+k+"&select=value"))[0]||{}).value||{};
const saveText=(key,en,bn)=>rest("site_content?on_conflict=key",{m:"POST",pr:"resolution=merge-duplicates,return=minimal",b:[{key,en,bn,updated_at:new Date().toISOString()}]});
const pairs=(root=document)=>$$(".e",root).filter(e=>!e.closest("[data-db],[data-ne],#tkc")&&e.nextElementSibling&&e.nextElementSibling.classList.contains("b")).map(e=>({e,b:e.nextElementSibling}));
function applyContent(content){pairs().forEach(p=>{if(!p.e.dataset.k){p.e.dataset.k=p.b.dataset.k=H(p.e.textContent.trim());const r=content[p.e.dataset.k];if(r&&!p.e.children.length&&!p.b.children.length){p.e.textContent=r.en;p.b.textContent=r.bn}}})}
function markMovable(){$$("#app>section,#papp>section").forEach(s=>{if(!["home","free"].includes(s.id)){s.dataset.mv="";s.dataset.mk=s.id}});$$("#app .grid,#app .tr,#app .tiles,#app .mvg,#papp .tiles,#papp .mvg").forEach((g,i)=>{const sec=g.closest("section");g.id=g.id||"g-"+(sec?sec.id:"x")+"-"+i;[...g.children].forEach((c,j)=>{c.dataset.mv="";c.dataset.mk=H((c.querySelector("h3,b")||c).textContent.trim().slice(0,60)||String(j))})})}
function applyLayout(lay){Object.keys(lay||{}).forEach(id=>{const c=document.getElementById(id);if(!c)return;const k=[...c.children];lay[id].forEach(m=>{const el=k.find(x=>x.dataset.mk===m);if(el)c.appendChild(el)})})}
const lang=l=>{R.dataset.l=l;R.lang=l;try{localStorage.setItem("ev-l",l)}catch(e){}};
const theme=()=>{const d=R.dataset.theme?R.dataset.theme==="dark":matchMedia("(prefers-color-scheme:dark)").matches,t=d?"light":"dark";R.dataset.theme=t;try{localStorage.setItem("ev-t",t)}catch(e){}};
(()=>{try{const t=localStorage.getItem("ev-t");if(t)R.dataset.theme=t;lang(localStorage.getItem("ev-l")||"bn")}catch(e){lang("bn")}})();
/* Only YouTube, Vimeo and direct video files are embedded. Any other address shows nothing. */
function emb(u){const v=videoInfo(u);if(!v)return"";return v.type==="file"?`<video class="vid" src="${E(v.src)}" controls playsinline preload="metadata"></video>`:`<iframe class="vid" src="${E(v.src)}" title="Video" allow="fullscreen; encrypted-media; picture-in-picture" allowfullscreen loading="lazy" referrerpolicy="strict-origin-when-cross-origin"></iframe>`}
/* ===== share the website: the phone's own share sheet, with copy-link as the fallback ===== */
async function copyText(t){try{await navigator.clipboard.writeText(t);return true}catch(e){}try{const a=document.createElement("textarea");a.value=t;a.setAttribute("readonly","");a.style.cssText="position:fixed;opacity:0";(document.querySelector("dialog[open]")||document.body).append(a);a.select();const ok=document.execCommand("copy");a.remove();return ok}catch(e){return false}}
const say=(en,bn)=>toast(R.dataset.l==="bn"?bn:en,4200);
async function copyLink(){const ok=await copyText(SHARE_URL);ok?say("Website link copied.","ওয়েবসাইটের লিংক কপি হয়েছে।"):say("Could not copy. The address is "+SHARE_URL,"কপি করা যায়নি। ঠিকানা: "+SHARE_URL);return ok}
/* must be called directly from a click: browsers refuse to open the share sheet otherwise */
async function shareSite(){if(navigator.share){try{await navigator.share({title:"Eduverse Excellence",text:SHARE_TEXT,url:SHARE_URL});return"shared"}catch(e){if(e&&e.name==="AbortError")return"cancelled"}}
const ok=await copyText(SHARE_URL);ok?say("Sharing is not available here, so the link was copied.","এখানে শেয়ার করা যাচ্ছে না, তাই লিংকটি কপি করা হয়েছে।"):say("Could not share. The address is "+SHARE_URL,"শেয়ার করা যায়নি। ঠিকানা: "+SHARE_URL);return ok?"copied":"failed"}
/* ===== field definitions shared by the admin panel and the visual editor ===== */
const THEMES=["generic","ict","math","science","physics","chemistry","biology","english","bangla","social"],OPT={subject_id:[["","— none —"]]},SUBJ={};
const F={
courses:[["slug","Course code (no spaces)"],["name_en","Name (English)"],["name_bn","Name (বাংলা)"],["class_group","Class group (e.g. 9–12)"],["eligibility_en","Eligibility (English)"],["eligibility_bn","Eligibility (বাংলা)"],["subjects","Subjects (comma separated)","j"],["benefits","Included benefits, separated by ; as “English | বাংলা”","k"],["course_fee","Course fee ৳","n"],["paper_fee","Exam / paper fee ৳","n"],["sort","Order","n"],["published","Published","c"]],
addons:[["name_en","Name (English)"],["name_bn","Name (বাংলা)"],["description_en","Description (English)","t"],["description_bn","Description (বাংলা)","t"],["fee","Fee ৳","n"],["billing","Billing (monthly / one-time)"],["class_group","Class group"],["sort","Order","n"],["active","Active (visible)","c"]],
offers:[["title_en","Title (English)"],["title_bn","Title (বাংলা)"],["detail_en","Details (English)","t"],["detail_bn","Details (বাংলা)","t"],["destination","Goes to (e.g. #orient)"],["starts_at","Starts (YYYY-MM-DD, optional)","d"],["ends_at","Ends (YYYY-MM-DD, optional)","d"],["sort","Order","n"],["active","Active (visible)","c"]],
teachers:[["full_name","Name (English)"],["full_name_bn","Name (বাংলা)"],["photo_url","Photo","i"],["university","University / qualification (English)"],["university_bn","University / qualification (বাংলা)"],["subjects","Subjects (comma separated)","j"],["bio_en","Short bio (English)","t"],["bio_bn","Short bio (বাংলা)","t"],["sort","Order","n"],["verified","Verified by the owner","c"],["published","Published","c"]],
notices:[["title_en","Title (English)"],["title_bn","Title (বাংলা)"],["body_en","Notice (English)","t"],["body_bn","Notice (বাংলা)","t"],["pinned","Pin to top","c"],["published","Published","c"]],
routine:[["class_group","Class group (e.g. 9–10)"],["day","Day"],["time","Time"],["subject_en","Subject (English)"],["subject_bn","Subject (বাংলা)"],["note","Note"],["sort","Order","n"],["published","Published","c"]],
subjects:[["course_slug","Course code (e.g. foundation)"],["name_en","Name (English)"],["name_bn","Name (বাংলা)"],["theme","Look & feel","s",THEMES],["image_url","Picture (optional)","i"],["description_en","Short text (English)","t"],["description_bn","Short text (বাংলা)","t"],["sort","Order","n"],["published","Published","c"]],
learning_items:[["subject_id","Subject","s",()=>OPT.subject_id],["kind","Type","s",["routine","notice","homework","material","notes","video","test","plan"]],["title_en","Title (English)"],["title_bn","Title (বাংলা)"],["body_en","Details (English)","t"],["body_bn","Details (বাংলা)","t"],["url","Picture, PDF, video or link","i"],["due_at","Due (YYYY-MM-DD HH:MM, optional)","d"],["published","Published","c"]]};
F.testimonials=[["name","Name"],["role_en","Role (English), e.g. Parent of a Class 9 student"],["role_bn","Role (বাংলা)"],["quote_en","Quote (English)","t"],["quote_bn","Quote (বাংলা)","t"],["photo_url","Photo (optional)","i"],["sort","Order","n"],["published","Published (only with the person’s permission)","c"]];
F.course_subjects=F.subjects;
const DEF={testimonials:()=>({name:"New name",published:false,sort:99}),courses:()=>({slug:"course-"+Date.now().toString(36),name_en:"New course",published:false,sort:99}),addons:()=>({name_en:"New add-on",active:false,sort:99}),teachers:()=>({full_name:"New teacher",published:false,verified:false,sort:99}),notices:()=>({title_en:"New notice",published:false}),routine:()=>({subject_en:"New item",published:false,sort:99}),course_subjects:()=>({name_en:"New subject",theme:"generic",published:false,sort:99}),learning_items:()=>({kind:"material",title_en:"New item",published:false}),offers:()=>({title_en:"New offer",discount_value:0,active:false,sort:99})};
async function loadOpts(){try{const r=await rest("course_subjects?select=id,name_en,course_slug&order=sort");OPT.subject_id=[["","— none —"]].concat(r.map(x=>[x.id,x.name_en+" ("+x.course_slug+")"]));r.forEach(x=>SUBJ[x.id]=x.course_slug)}catch(e){}}
const prep=(tb,b)=>{if(tb==="learning_items"&&b.subject_id&&SUBJ[b.subject_id])b.course_slug=SUBJ[b.subject_id];return b};
const fh=(f,v)=>{const x=v[f[0]],t=f[2];let i;if(t==="c")i=`<input type="checkbox" data-f="${f[0]}" ${x?"checked":""}>`;
else if(t==="s"){const o=(typeof f[3]==="function"?f[3]():f[3]).map(a=>Array.isArray(a)?a:[a,a]);i=`<select data-f="${f[0]}">${o.map(a=>`<option value="${E(a[0])}" ${a[0]===x?"selected":""}>${E(a[1])}</option>`).join("")}</select>`}
else if(t==="t")i=`<textarea rows="3" data-f="${f[0]}">${E(x)}</textarea>`;
else{const s=t==="j"?(x||[]).join(", "):t==="k"?(x||[]).join("; "):x;i=`<input data-f="${f[0]}" value="${E(s)}">${t==="i"?`<input type="file" data-up="${f[0]}" accept="image/*,video/*,application/pdf">`:""}`}return`<div class="edf"><label>${E(f[1])}</label>${i}</div>`};
const rd=(d,Fs)=>{const b={};Fs.forEach(f=>{const i=d.querySelector(`[data-f="${f[0]}"]`),t=f[2];let v=t==="c"?i.checked:i.value;if(t==="n")v=v===""?null:+v;else if(t==="d")v=v===""?null:v;else if(t==="j")v=v.split(",").map(s=>s.trim()).filter(Boolean);else if(t==="k")v=v.split(";").map(s=>s.trim()).filter(Boolean);else if(/_id$/.test(f[0])&&v==="")v=null;b[f[0]]=v});return b};
function form(title,Fs,v,onSave,onDel){const d=document.createElement("dialog");d.className="edm";d.innerHTML=`<h3>${E(title)}</h3><div class="edg">${Fs.map(f=>fh(f,v||{})).join("")}</div><p class="edact"><button type="button" class="ok">Save</button> ${onDel?'<button type="button" class="dl">Delete</button> ':""}<button type="button" class="cx">Cancel</button> <span class="eerr"></span></p>`;document.body.append(d);d.showModal?d.showModal():d.setAttribute("open","");
const cl=()=>{d.close();d.remove()},er=d.querySelector(".eerr");d.querySelector(".cx").onclick=cl;
d.querySelector(".ok").onclick=async()=>{try{await onSave(rd(d,Fs))}catch(x){er.textContent=String(x.message||x).slice(0,160)}};
if(onDel)d.querySelector(".dl").onclick=async()=>{if(confirm("Delete this?")){try{await onDel()}catch(x){er.textContent=String(x.message||x).slice(0,160)}}};
d.querySelectorAll("[data-up]").forEach(i=>i.onchange=async()=>{er.textContent="Uploading…";try{d.querySelector(`[data-f="${i.dataset.up}"]`).value=await upload(i.files[0]);er.textContent="Uploaded ✓"}catch(x){er.textContent=String(x.message).slice(0,140)}})}
/* ===== visual editor ===== */
let ED=false,jd=false,pr=null,dg=null;
const toast=(m,ms=1800)=>{let t=$(".edtoast");if(!t){t=document.createElement("div");t.className="edtoast";t.setAttribute("role","status");document.body.append(t)}(document.querySelector("dialog[open]")||document.body).append(t);t.textContent=m;t.classList.add("on");clearTimeout(t._t);t._t=setTimeout(()=>t.classList.remove("on"),ms)};
function editSpan(sp){const e=sp.classList.contains("e")?sp:sp.previousElementSibling,b=e.nextElementSibling;if(!e.dataset.k||e.children.length||b.children.length){toast("Edit this text in Admin → Website text");return}
sp.contentEditable="true";sp.focus();getSelection().selectAllChildren(sp);const done=async()=>{sp.removeEventListener("blur",done);sp.contentEditable="false";try{await saveText(e.dataset.k,e.textContent.trim(),b.textContent.trim());toast("Saved ✓")}catch(x){toast("Could not save")}};sp.addEventListener("blur",done);sp.onkeydown=ev=>{if(ev.key==="Enter"){ev.preventDefault();sp.blur()}}}
const SP={
async ticker(){const s=await getSet("ticker");form("Ticker (scrolls right to left)",[["en","Text (English)","t"],["bn","Text (বাংলা)","t"],["from","Show from (YYYY-MM-DD)"],["to","Show until (YYYY-MM-DD)"],["on","Show ticker","c"],["speed","Speed in pixels per second (15 to 120; lower is slower)","n"],["paused","Pause scrolling","c"]],Object.assign({on:true,speed:40},s),async b=>{await saveSet("ticker",Object.assign({},s,b));location.reload()})},
logo(){const i=document.createElement("input");i.type="file";i.accept="image/*";i.onchange=async()=>{try{toast("Uploading…");const br=await getSet("branding");br.logo=await upload(i.files[0]);await saveSet("branding",br);location.reload()}catch(x){toast("Upload failed")}};i.click()},
async vid(el){const[k,f]=el.dataset.vid.split(".");const s=await getSet(k);form("Video (paste a link or upload a file)",[[f,"Video link or file","i"]],s,async b=>{await saveSet(k,Object.assign({},s,b));location.reload()})},
async row(el){const[tb,id]=el.dataset.row.split(":");await loadOpts();const r=(await rest(tb+"?id=eq."+id+"&select=*"))[0]||{};form("Edit",F[tb],r,async b=>{await rest(tb+"?id=eq."+id,{m:"PATCH",b:prep(tb,b),pr:"return=minimal"});location.reload()},async()=>{await rest(tb+"?id=eq."+id,{m:"DELETE",pr:"return=minimal"});location.reload()})},
async add(el){const tb=el.dataset.add;await loadOpts();const d=Object.assign(DEF[tb](),el.dataset.pre?JSON.parse(el.dataset.pre):{});form("Add new",F[tb],d,async b=>{await rest(tb,{m:"POST",b:prep(tb,Object.assign({},d,b)),pr:"return=minimal"});location.reload()})}};
async function saveOrder(c){if(c.id==="app"){const cur=await getSet("sections");await saveSet("sections",Object.assign({},cur,{order:$$(":scope>section[data-mk]",c).map(s=>s.id)}))}
else if(c.dataset.sortt){await Promise.all([...c.children].filter(x=>x.dataset.id).map((x,i)=>rest(c.dataset.sortt+"?id=eq."+x.dataset.id,{m:"PATCH",b:{sort:i},pr:"return=minimal"})))}
else{const lay=await getSet("layout");lay[c.id]=[...c.children].map(x=>x.dataset.mk).filter(Boolean);await saveSet("layout",lay)}toast("Layout saved ✓")}
const cancel=()=>{if(pr){clearTimeout(pr.t);pr.el.classList.remove("pressing");pr=null}};
function begin(){const el=pr.el;dg={el,x:pr.x,y:pr.y,free:el.hasAttribute("data-free")};pr=null;el.classList.remove("pressing");el.classList.add("lift");document.body.classList.add("moving");navigator.vibrate&&navigator.vibrate(30)}
function move(e){const d=dg,el=d.el;el.style.transform=`translate(${e.clientX-d.x}px,${e.clientY-d.y}px) scale(1.03)`;if(d.free)return;const sib=[...el.parentNode.children].filter(c=>c!==el&&c.dataset.mv!==undefined);
for(const s of sib){const r=s.getBoundingClientRect();if(e.clientX>r.left&&e.clientX<r.right&&e.clientY>r.top&&e.clientY<r.bottom){const b=el.getBoundingClientRect(),ch=[...el.parentNode.children];el.parentNode.insertBefore(el,ch.indexOf(el)<ch.indexOf(s)?s.nextSibling:s);const a=el.getBoundingClientRect();d.x+=a.left-b.left;d.y+=a.top-b.top;el.style.transform=`translate(${e.clientX-d.x}px,${e.clientY-d.y}px) scale(1.03)`;break}}}
async function end(){const d=dg;dg=null;const el=d.el;document.body.classList.remove("moving");jd=true;setTimeout(()=>jd=false,400);
if(d.free){const p=el.parentNode.getBoundingClientRect(),r=el.getBoundingClientRect();el.style.transform="";el.style.left=((r.left-p.left)/p.width*100).toFixed(1)+"%";el.style.top=((r.top-p.top)/p.height*100).toFixed(1)+"%";el.classList.remove("lift");try{const bp=await getSet("badgepos");bp[el.dataset.bi]={l:el.style.left,t:el.style.top};await saveSet("badgepos",bp);toast("Position saved ✓")}catch(x){toast("Could not save")}return}
el.style.transform="";el.classList.remove("lift");try{await saveOrder(el.parentNode)}catch(x){toast("Could not save")}}
async function startEdit(o={}){if(!(await isAdmin())){location.href="admin.html";return false}ED=true;document.body.classList.add("ed");
const tb=document.createElement("div");tb.className="edtb";tb.innerHTML=`<b>✎ Edit mode</b><span class="hint">Tap text to edit · hold 2 seconds to move</span><span style="flex:1"></span>${o.extra||""}<button data-x="lang">EN / বাং</button><button data-x="exit">Done</button>`;document.body.prepend(tb);
tb.onclick=e=>{const x=e.target.dataset.x;if(!x)return;if(x==="lang")lang(R.dataset.l==="en"?"bn":"en");else if(x==="exit")location.href=o.exit||"admin.html";else o.onTool&&o.onTool(x,e.target)};
$$("header img.hl").forEach(l=>l.dataset.edit="logo");
document.addEventListener("click",e=>{if(!ED||e.target.closest(".edtb,dialog"))return;if(jd){e.preventDefault();e.stopPropagation();return}
if(e.target.closest("[data-go]"))return;const sp=e.target.closest(".e,.b");if(sp&&sp.dataset.k&&!sp.closest("[data-db]")){e.preventDefault();e.stopPropagation();if(sp.contentEditable!=="true")editSpan(sp);return}
const t=e.target.closest("[data-edit]");if(t){e.preventDefault();e.stopPropagation();SP[t.dataset.edit]&&SP[t.dataset.edit](t);return}
if(e.target.closest("a,button,label,summary,input[type=checkbox]")){e.preventDefault();e.stopPropagation()}},true);
document.addEventListener("pointerdown",e=>{if(!ED||e.button>0||e.target.closest("[contenteditable=true],.edtb,dialog"))return;const el=e.target.closest("[data-mv]");if(!el)return;pr={el,x:e.clientX,y:e.clientY};el.classList.add("pressing");pr.t=setTimeout(begin,2000)});
document.addEventListener("pointermove",e=>{if(pr&&Math.hypot(e.clientX-pr.x,e.clientY-pr.y)>12)cancel();if(dg)move(e)});
const up=()=>{cancel();if(dg)end()};document.addEventListener("pointerup",up);document.addEventListener("pointercancel",up);
document.addEventListener("touchmove",e=>{if(dg)e.preventDefault()},{passive:false});document.addEventListener("contextmenu",e=>{if(ED&&e.target.closest("[data-mv]"))e.preventDefault()});return true}
/* ===== mobile menu: focus handling, Escape, background locked while open ===== */
function drawer(){const d=$("#dr"),o=$("#bg"),s=$("#sc2"),x=$("#drx");if(!d||!o)return;
const set=v=>{const had=d.contains(document.activeElement);d.classList.toggle("open",v);s.classList.toggle("open",v);o.setAttribute("aria-expanded",String(v));d.inert=!v;$$("#app,#hdr,#ft,#mb").forEach(el=>el.inert=v);document.body.classList.toggle("nav-open",v);if(v)setTimeout(()=>x.focus(),60);else if(had)o.focus()};
set(false);o.onclick=()=>set(true);x.onclick=s.onclick=()=>set(false);
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&d.classList.contains("open"))set(false)});
d.addEventListener("click",e=>{if(e.target.closest("a"))set(false)});
matchMedia("(min-width:1180px)").addEventListener("change",e=>{if(e.matches)set(false)})}
window.EV={nfetch,shareSite,copyLink,copyText,drawer,fh,rd,prep,SB,KEY,$,$$,E,H,sess,rest,isAdmin,upload,deleteFile,getStorageStats,saveSet,getSet,saveText,pairs,applyContent,markMovable,applyLayout,lang,theme,emb,F,DEF,OPT,SUBJ,loadOpts,form,toast,startEdit,THEMES,isED:()=>ED};
})();
