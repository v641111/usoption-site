/* The option seller's page: one engine for options.zxcapitalgroup.com (cn.js) and usoption.zxcapitalgroup.com (us.js).
   Kept in options-site; usoption-site/scripts/build.py copies it. Each site's own file hands Opt() an object with its data
   source, margin rules, number formats and words. The colours, menu and share pictures are the main site's (zx.css, share.js). */
function Opt(O){
'use strict';
const $=Z.$,esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const f=(v,d=2)=>v==null||isNaN(v)?'—':Number(v).toFixed(d),pct=(v,d=1)=>v==null||isNaN(v)?'—':Number(v).toFixed(d)+'%';
const fi=v=>v==null||isNaN(v)?'—':Math.round(v).toLocaleString('en-US'),sg=(v,s)=>(v>0?'+':v<0?'−':'')+s;
const KIND=O.kind||{};

/* what the reader chose, kept in the browser */
const S=Object.assign({},O.defaults);
try{const old=O.oldKey&&localStorage.getItem(O.oldKey);if(old&&!localStorage.getItem(O.key)){const o=JSON.parse(old);O.drop.forEach(k=>delete o[k]);localStorage.setItem(O.key,JSON.stringify(o));localStorage.removeItem(O.oldKey)}Object.assign(S,JSON.parse(localStorage.getItem(O.key))||{})}catch(e){}
let exp=null,sel=null,all=false,more=false,ver=0,q='';
const save=()=>{try{const o={};Object.keys(O.defaults).forEach(k=>o[k]=S[k]);localStorage.setItem(O.key,JSON.stringify(o))}catch(e){}};
const tick=id=>O.list().find(x=>x.id===id);

/* ---- the sums ---- */
const ncdf=x=>{const t=1/(1+.2316419*Math.abs(x)),d=.3989423*Math.exp(-x*x/2),p=d*t*(.3193815+t*(-.3565638+t*(1.781478+t*(-1.821256+t*1.330274))));return x>0?1-p:p};
function probITM(c,spot){
 if(c.delta!=null&&Math.abs(c.delta)<.999)return Math.abs(c.delta);
 if(!c.iv||!c.days)return c.delta!=null?Math.abs(c.delta):null;
 const T=c.days/365,v=c.iv,d1=(Math.log(spot/c.strike)+(O.r+v*v/2)*T)/(v*Math.sqrt(T));return c.type==='P'?ncdf(-d1):ncdf(d1)}
function calc(c,spot){
 const isPut=c.type==='P',K=c.strike,fee=O.fee(S),mid=c.bid>0&&c.ask>0?(c.bid+c.ask)/2:null,px=(S.px==='mid'&&mid?mid:c.bid)||0;
 const intrinsic=isPut?Math.max(K-spot,0):Math.max(spot-K,0),otm=isPut?Math.max(spot-K,0):Math.max(K-spot,0);
 const timeVal=Math.max(px-intrinsic-fee,0),mny=spot>0?(isPut?spot-K:K-spot)/spot*100:0;
 const marginPx=S.margin==='cash'?(isPut?K:spot):O.margin({isPut,K,spot,px,otm},S);
 const net=Math.max(px-fee,0),be=isPut?K-net:K+net,cushion=spot>0?(isPut?spot-be:be-spot)/spot*100:null;
 const ok=px>0&&c.days>0&&marginPx>0,yldp=ok?timeVal/marginPx*100:null,yld=ok?yldp*365/c.days:null,spread=mid?(c.ask-c.bid)/mid*100:null;
 return Object.assign({},c,{spot,isPut,px,intrinsic,timeVal,otm,mny,marginPx,fee,be,cushion,yldp,yld,spread,premium:px*O.mult,margin:marginPx*O.mult,
  prob:probITM(c,spot),illiq:!!c.bad||!(c.bid>0)||!(c.ask>0)||(spread!==null&&spread>(O.maxSpread||1e9))})}
let rc=new Map(),rk='';
function rowsFor(id){const raw=O.rows(id);if(!raw)return null;const k=[ver,S.type,S.margin,S.px,S.fee,S.uplift].join();if(k!==rk){rc.clear();rk=k}
 let a=rc.get(raw);if(!a){const sp=tick(id).spot;a=raw.filter(c=>c.type===S.type).map(c=>calc(c,sp));rc.set(raw,a)}return a}
let sk='',sv=[];
function screened(){const n=O.ready()[0],k=[rk,ver,n,S.type,S.margin,S.px,S.fee,S.uplift,S.days,S.oi,S.fDelta,S.scope,S.earn,S.scope==='fav'?S.fav:''].join();if(k===sk)return sv;
 const [d0,d1]=S.days.split('-').map(Number),out=[];
 O.list().forEach(t=>{if(!O.scope(t,S.scope,S))return;(rowsFor(t.id)||[]).forEach(r=>{
  if(r.illiq||r.adj||r.mny<=-.5||r.days<d0||r.days>d1||!(r.openInterest>=+S.oi)||r.prob==null||r.prob>S.fDelta+1e-9||!(r.yld>0)||(S.earn==='avoid'&&r.earnIn))return;out.push(r)})});
 out.sort((a,b)=>b.yld-a.yld);sk=k;return sv=out}
const ASC=['strike','days','prob','spread','margin','id','earn'];
function sorted(a,[k,d]){return a.slice().sort((x,y)=>{if(x.illiq!==y.illiq)return x.illiq?1:-1;let u=x[k],v=y[k];if(typeof u==='string')return d*u.localeCompare(v)||x.days-y.days;
 if(u==null||isNaN(u))u=-d*Infinity;if(v==null||isNaN(v))v=-d*Infinity;return u===v?x.days-y.days:d*(u<v?-1:1)})}

/* ---- small pieces ---- */
const chg=v=>v==null?'':'<i class="'+Z.cl(v)+'">'+Z.pc(v)+'</i>';
const lvl=p=>p==null?'':p<=.2005?'p1':p<=.3505?'p2':'p3';
const day=e=>+e.slice(5,7)+'/'+ +e.slice(8,10);
const dayY=e=>O.exp(e,1),due=e=>dayY(e)+(O.isCn?'到期':' 到期');
function line(v,w,h){v=(v||[]).filter(x=>x!=null);if(v.length<3)return '';const a=Math.min(...v),b=Math.max(...v)-a||1,P=v.map((x,i)=>(i/(v.length-1)*(w-4)+1).toFixed(1)+','+(h-3-(x-a)/b*(h-6)).toFixed(1));
 return '<svg class="ln" viewBox="0 0 '+w+' '+h+'" preserveAspectRatio="none" aria-hidden="true"><polyline points="'+P.join(' ')+'"/></svg>'}
/* profit at expiry, per contract, drawn from the exact corners so that share.js can trace it too */
function payoff(o,w,h){
 const span=Math.max(.12,Math.min(.45,(o.iv||.3)*Math.sqrt(Math.max(o.days,7)/365)*2.4)),px=Math.max(o.px-o.fee,0);
 let lo=o.spot*(o.isPut?1-span:1-span*.35),hi=o.spot*(o.isPut?1+span*.35:1+span);lo=Math.min(lo,o.be*.97,o.strike*.97);hi=Math.max(hi,o.be*1.03,o.strike*1.03);
 const top=26,foot=24,yM=px*1.35,ym=-px*1.9,X=x=>(x-lo)/(hi-lo)*w,Y=y=>top+(yM-y)/(yM-ym)*(h-top-foot),y0=Y(0),K=X(o.strike),B=X(o.be),yp=Y(px);
 const out=o.isPut?Math.max(lo,o.strike-px-1.9*px):Math.min(hi,o.strike+px+1.9*px),pn=x=>o.isPut?px-Math.max(o.strike-x,0):px-Math.max(x-o.strike,0),far=o.isPut?w:0,E=X(out),yE=Y(pn(out)),wall=o.isPut?0:w,n=v=>v.toFixed(1),pt=a=>a.map(p=>n(p[0])+','+n(p[1])).join(' ');
 const U='var(--up)',D='var(--dn)',t=(x,y,s,c,a,z)=>'<text x="'+n(x)+'" y="'+n(y)+'"'+(a?' text-anchor="'+a+'"':'')+' style="font:600 '+(z||12)+'px var(--num);fill:'+c+'">'+s+'</text>';
 const sx=X(o.spot),bx=Math.max(34,Math.min(w-34,B)),cx=Math.max(34,Math.min(w-34,sx)),near=Math.abs(bx-cx)<118,L=[[bx,'平衡点 '+O.fp(o.be),'var(--amber)'],[cx,'现价 '+O.fp(o.spot),'var(--tx)']].sort((a,b)=>a[0]-b[0]);
 if(near){const m=Math.max(62,Math.min(w-62,(L[0][0]+L[1][0])/2));L[0][0]=m-4;L[0][3]='end';L[1][0]=m+4;L[1][3]='start';if(m<118){L[0][0]=0;L[0][3]='start';L[1][0]=118}if(w-m<118){L[1][0]=w;L[1][3]='end';L[0][0]=w-118}}
 return '<polygon points="'+pt([[far,y0],[far,yp],[K,yp],[B,y0]])+'" style="fill:'+U+';fill-opacity:.22"/><polygon points="'+pt([[B,y0],[E,yE],[wall,yE],[wall,y0]])+'" style="fill:'+D+';fill-opacity:.2"/>'
  +'<line x1="0" x2="'+w+'" y1="'+n(y0)+'" y2="'+n(y0)+'" style="stroke:var(--dim);stroke-width:1"/><line x1="'+n(sx)+'" x2="'+n(sx)+'" y1="14" y2="'+(h-foot+4)+'" style="stroke:var(--tx);stroke-width:1;stroke-dasharray:2,3"/>'
  +'<polyline points="'+pt([[far,yp],[K,yp],[B,y0]])+'" style="fill:none;stroke:'+U+';stroke-width:2.5"/><polyline points="'+pt([[B,y0],[E,yE]])+'" style="fill:none;stroke:'+D+';stroke-width:2.5"/><circle cx="'+n(B)+'" cy="'+n(y0)+'" r="4.5" style="fill:var(--amber)"/>'
  +t(o.isPut?w:0,yp-8,'最多赚 '+O.money(px*O.mult),U,o.isPut?'end':'start',13)+t(o.isPut?0:w,Math.min(h-foot-5,y0+18),'开始亏',D,o.isPut?'start':'end',13)+L.map(l=>t(l[0],h-5,l[1],l[2],l[3]||'middle')).join('')}

/* ---- top of the page ---- */
function name(t){return O.isCn?t.name:t.id}
const full=t=>O.isCn||t.name===t.id?t.name:t.id+' '+t.name;
const cname=r=>O.fk(r.strike)+' '+(r.type==='P'?O.put:O.call);
function head(){
 const L=O.list();if(!L.length)return;$('lead').innerHTML=O.lead(L,S);
 const [n,tot]=O.ready();if(n<tot){$('tops').innerHTML='<p>正在读取合约，'+n+' / '+tot+'</p>';return}
 const seen={},top=[];for(const r of screened()){if(seen[r.id])continue;seen[r.id]=1;if(top.push(r)===3)break}
 $('tops').innerHTML=top.length?'<p>年化最高的三张，行权概率 '+Math.round(S.fDelta*100)+'% 以内</p>'+top.map(r=>'<button type="button" data-code="'+esc(r.code)+'" data-id="'+r.id+'"><b class="n">'+pct(r.yld)+'</b><span>'+esc(full(tick(r.id)))+'<small class="n">'+cname(r)+'，'+due(r.expiry)+'，安全垫 '+pct(r.cushion)+'</small></span></button>').join(''):'<p>现在的筛选下没有合约。</p>'}
function strip(){
 const L=O.list(),el=$('strip');if(!L.length)return;const s=q.trim().toLowerCase(),i=S.type==='P'?0:1;
 let a=O.groups?L.filter(t=>s?(t.id+' '+t.name+' '+(t.long||'')).toLowerCase().includes(s):S.grp==='all'||(S.grp==='fav'?S.fav.includes(t.id):t.grp===S.grp)):L;
 if(S.grp==='fav'&&!s)a=a.slice().sort((x,y)=>S.fav.indexOf(x.id)-S.fav.indexOf(y.id));
 el.innerHTML=a.map(t=>'<div class="uc'+(t.id===S.under&&S.view==='chain'?' on':'')+'"><button type="button" data-u="'+t.id+'"><b>'+esc(name(t))+'</b>'+(O.isCn?'':'<small>'+esc(t.name)+'</small>')+'<span class="n">'+O.fp(t.spot)+chg(t.chg)+'</span>'+line(t.line[i]||t.line[0],120,26)+'<em class="n">'+O.tile(t,i)+'</em></button>'+(O.groups?star(t.id):'')+'</div>').join('')||'<p class="em">'+(S.grp==='fav'&&!s?'还没有自选，点标的右上角的星星添加。':'没有找到。')+'</p>';
 el.classList.toggle('all',more||!!s);
 if(O.groups){$('grp').innerHTML=['all','fav',...O.groups].map(g=>'<button type="button" data-v="'+g+'"'+(S.grp===g?' class="on"':'')+'>'+(g==='all'?'全部':g==='fav'?'自选':g)+'<small>'+(g==='all'?L.length:g==='fav'?S.fav.length:L.filter(t=>t.grp===g).length)+'</small></button>').join('');
  $('exg').textContent=more?'收起':'展开';$('exg').hidden=!!s||a.length<9}}
const star=id=>{const on=O.groups&&S.fav.includes(id);return '<button type="button" class="star'+(on?' on':'')+'" data-fav="'+id+'" aria-label="'+(on?'取消自选':'加自选')+'"><svg viewBox="0 0 20 20"><path d="m10 2.2 2.4 5 5.4.7-4 3.8 1 5.4L10 14.5l-4.8 2.6 1-5.4-4-3.8 5.4-.7z"/></svg></button>'};

/* ---- one underlying's chain ---- */
function expiries(R){const m=new Map();R.forEach(r=>{if(!m.has(r.expiry))m.set(r.expiry,{e:r.expiry,days:r.days,kind:r.kind,earn:r.earnIn})});return [...m.values()].sort((a,b)=>a.days-b.days)}
function chips(E){
 if(exp!=='all'&&!E.some(e=>e.e===exp))exp=(O.defExp(E)||{e:'all'}).e;
 const el=$('exps'),x=el.scrollLeft;el.innerHTML='<button type="button" data-e="all"'+(exp==='all'?' class="on"':'')+'>全部</button>'+E.map(e=>'<button type="button" data-e="'+e.e+'" class="'+(exp===e.e?'on ':'')+(e.earn?'er':'')+'"'+(e.earn?' data-tip="到期前有一次财报"':'')+'>'+(O.chip||O.exp)(e.e,e.days>300)+'<small>'+e.days+' 天</small></button>').join('');
 el.scrollLeft=x;if(!el.dataset.at||el.dataset.at!==S.under+exp){el.dataset.at=S.under+exp;const b=el.querySelector('.on');if(b&&(b.offsetLeft<el.scrollLeft||b.offsetLeft+b.offsetWidth>el.scrollLeft+el.clientWidth))el.scrollLeft=Math.max(0,b.offsetLeft-120)}}
function chainRows(){return (rowsFor(S.under)||[]).filter(r=>(exp==='all'||r.expiry===exp)&&(S.mny==='all'||(S.mny==='otm'?r.mny>-1:r.mny<=-1))&&(r.openInterest||0)>=+S.coi)}
function tipOf(r){return '<b>'+cname(r)+'，'+due(r.expiry)+'</b><br>年化 '+pct(r.yld)+'，持有到期 '+pct(r.yldp,2)+'<br>安全垫 '+pct(r.cushion)+'，行权概率 '+pct(r.prob*100,0)+'<br>权利金 '+O.money(r.premium)+(r.illiq?'<br>报价不全，只供参考':'')}
let cv=null;
function chart(R){
 const el=$('ct'),one=exp!=='all';let A;
 if(one)A=R.filter(r=>r.yld!=null).sort((a,b)=>a.strike-b.strike);
 else{const by=new Map();R.forEach(r=>{if(r.illiq||r.adj||r.prob==null||!(r.yld>0)||r.mny<-.5)return;const c=by.get(r.expiry);if(!c||Math.abs(r.prob-.25)<Math.abs(c.prob-.25))by.set(r.expiry,r)});A=[...by.values()].filter(r=>Math.abs(r.prob-.25)<.12).sort((a,b)=>a.days-b.days)}
 el.hidden=A.length<2;if(A.length<2)return;
 const w=Math.round(el.clientWidth)||600,ph=w<560,h=ph?168:196,l=38,t=22,b=22,W=w-l,good=A.filter(r=>!r.illiq),mx=Math.max(1,...(good.length?good:A).map(r=>r.yld)),st=[1,2,5,10,20,25,50,100,200,500,1000,2000].find(s=>mx/s<=3.2)||5000,M=Math.max(mx*1.04,st),p=W/A.length,bw=Math.min(34,Math.max(2,p-Math.max(1.5,p*.22))),Y=v=>t+(1-Math.min(v,M)/M)*(h-t-b);
 let s='';for(let g=st;g<=M;g+=st)s+='<line x1="'+l+'" x2="'+w+'" y1="'+Y(g)+'" y2="'+Y(g)+'" class="g"/><text x="'+(l-7)+'" y="'+(Y(g)+4)+'" text-anchor="end">'+g+'%</text>';
 const k=Math.ceil((ph?46:56)/p),sp=tick(S.under).spot,mid=one?A.findIndex(r=>r.strike>sp):-2,X=mid<0?w:l+p*mid;
 A.forEach((r,i)=>{const x=l+p*i+(p-bw)/2,y=Y(r.yld);s+='<rect class="'+lvl(r.prob)+(r.illiq?' il':'')+(sel&&sel.code===r.code?' on':'')+'" x="'+x.toFixed(1)+'" y="'+y.toFixed(1)+'" width="'+bw.toFixed(1)+'" height="'+Math.max(1.5,h-b-y).toFixed(1)+'" rx="'+Math.min(3,bw/3)+'"/>';
  if((one?(A.length-1-i):i)%k===0)s+='<text x="'+Math.min(w-13,l+p*(i+.5)).toFixed(1)+'" y="'+(h-5)+'" text-anchor="middle">'+(one?O.fk(r.strike):O.exp(r.expiry,r.days>300))+'</text>'});
 if(one){const e=X>w-70;s+='<line x1="'+X+'" x2="'+X+'" y1="6" y2="'+(h-b)+'" class="s"/><text class="s" x="'+(X+(e?-6:6))+'" y="15" text-anchor="'+(e?'end':'start')+'">现价 '+O.fp(sp)+'</text>'}
 el.innerHTML='<svg viewBox="0 0 '+w+' '+h+'" width="'+w+'" height="'+h+'" role="img" aria-label="各'+(one?'行权价':'到期日')+'的年化收益">'+s+'</svg><figcaption><span>'+(one?'各行权价的年化收益':'各到期日的年化收益，都取行权概率最接近 25% 的一张')+'</span><span class="lg"><i class="p1"></i>行权概率 20% 以内<i class="p2"></i>20% 到 35%<i class="p3"></i>35% 以上</span></figcaption>';
 cv={A,l,p}}

/* ---- the table: the same one for the three views ---- */
const TIP=O.tips;
function cols(){const pick=S.view==='pick',c=[];
 if(pick)c.push(['id','合约']);else c.push(['strike','行权价']);
 if(pick||exp==='all')c.push(['days','到期',TIP.exp]);
 c.push(['yld','年化收益',TIP.yld],['cushion','安全垫',TIP.cush],['prob','行权概率',TIP.prob],['premium','权利金',TIP.prem],['margin','占用资金',TIP.mgn],['spread',O.ba,TIP.ba],['iv','IV',TIP.iv],['openInterest','持仓',TIP.oi]);return c}
function thead(C,s){$('th').innerHTML='<tr>'+C.map(c=>'<th class="c_'+c[0]+(s[0]===c[0]?' on'+(s[1]>0?' a':''):'')+'"'+(c[2]?' data-tip="'+esc(c[2])+'"':'')+'><button type="button" data-s="'+c[0]+'"'+(c[3]?' disabled':'')+'>'+c[1]+'</button></th>').join('')+'</tr>'}
const mnyT=p=>Math.abs(p)<1?'平值':p>0?'虚值 '+f(p,1)+'%':'实值 '+f(-p,1)+'%';
function tr(r,C,mx){const pick=S.view==='pick',t=tick(r.id),er=r.earnIn?'<u>含财报</u>':'',W={
  id:()=>'<b>'+esc(name(t))+'</b><small>'+cname(r)+(O.isCn||t.name===t.id?'':'，'+esc(t.name))+'</small>',
  strike:()=>'<b class="n">'+O.fk(r.strike)+'</b><small>'+mnyT(r.mny)+(r.adj?'，调整合约':'')+'</small>',
  days:()=>dayY(r.expiry)+'<small>'+r.days+' 天'+(er?'，'+er:'')+'</small>',
  yld:()=>'<span class="yb"><b>'+pct(r.yld)+'</b><i class="'+lvl(r.prob)+'" style="width:'+(r.yld>0?Math.max(1,Math.min(100,r.yld/mx*100)).toFixed(1):0)+'%"></i></span>',
  cushion:()=>'<span'+(r.cushion<=0?' class="w"':'')+'>'+pct(r.cushion)+'</span>',prob:()=>r.prob==null?'—':pct(r.prob*100,0),
  iv:()=>r.iv?pct(r.iv*100):'—',premium:()=>O.money(r.premium),margin:()=>O.money(r.margin),
  spread:()=>(r.bid>0?O.fo(r.bid):'无')+' / '+(r.ask>0?O.fo(r.ask):'无')+'<small'+(r.spread>O.wide?' class="w"':'')+'>'+(r.spread===null?'单边报价':'价差 '+f(r.spread,1)+'%')+'</small>',
  openInterest:()=>fi(r.openInterest)+'<small>成交 '+fi(r.volume)+'</small>'};
 return '<tr tabindex="0" data-code="'+esc(r.code)+'" data-id="'+r.id+'" class="'+(r.illiq?'il ':'')+(sel&&sel.code===r.code?'on':'')+'">'+C.map(c=>'<td class="c_'+c[0]+'">'+W[c[0]]()+'</td>').join('')
  +'<td class="m">'+(pick||exp==='all'?'<span>'+dayY(r.expiry)+'，'+r.days+' 天</span>':'')+(er?'<span>'+er+'</span>':'')+'<span>安全垫 '+pct(r.cushion)+'</span><span>概率 '+(r.prob==null?'—':pct(r.prob*100,0))+'</span><span>权利金 '+O.money(r.premium)+'</span><span class="o">持仓 '+fi(r.openInterest)+'</span></td></tr>'}
let shown=[];
function table(R,C,s,cap,none){
 thead(C,s);const T=sorted(R,s),mx=Math.max(1e-9,...R.filter(r=>!r.illiq&&r.yld!=null).map(r=>r.yld)),one=S.view==='chain'&&exp!=='all'&&s[0]==='strike',sp=S.view==='chain'&&tick(S.under).spot,n=all?T.length:cap;shown=T;
 const cut='<tr class="sp"><td colspan="'+C.length+'"><span class="n">现价 '+(sp?O.fp(sp):'')+'</span></td></tr>';let done=!one,h='';
 T.slice(0,n).forEach(r=>{if(!done&&!r.illiq&&(s[1]<0?r.strike<=sp:r.strike>=sp)){h+=cut;done=true}h+=tr(r,C,mx)});
 $('tb').innerHTML=h||'<tr class="em"><td colspan="'+C.length+'">'+none+'</td></tr>';$('more').hidden=T.length<=n;$('more').textContent='再看其余 '+(T.length-n)+' 张'}
function chain(){
 const t=tick(S.under),R0=rowsFor(S.under);if(!t)return;$('spot').innerHTML=O.fp(t.spot)+chg(t.chg);if(O.groups)$('fav').innerHTML=star(t.id);
 if(!R0){const u=S.under,p=O.ensure(u);if(p)p.then(()=>{if(O.rows(u)&&S.under===u)render()});$('why').textContent='正在读取 '+name(t)+' 的合约。';$('tb').innerHTML='';$('ct').hidden=true;return}
 chips(expiries(R0));$('why').innerHTML=O.note(t,S,expiries(R0));const R=chainRows();keep(R,1);chart(R);table(R,cols(),S.sortChain,exp==='all'?60:400,'没有符合的合约，把“虚实”或“持仓”放宽试试。')}
function pick(){
 const [n,tot]=O.ready();let R=screened();const c={},tN=R.length;if(+S.per<99)R=sorted(R,S.sortPick).filter(r=>(c[r.id]=(c[r.id]||0)+1)<=+S.per);
 $('why').textContent=(n<tot?'已读取 '+n+' / '+tot+' 只，':tot+' 只标的里，')+'虚值、有人交易、行权概率 '+Math.round(S.fDelta*100)+'% 以内'+(S.earn==='avoid'?'、到期前没有财报':'')+'的合约有 '+tN+' 张'+(+S.per<99?'，每只最多列 '+S.per+' 张。':'。');
 keep(sorted(R,S.sortPick));$('ct').hidden=true;table(R,cols(),S.sortPick,O.cap,S.scope==='fav'&&!S.fav.length?'还没有自选，点标的右上角的星星添加。':n<tot?'正在读取。':'没有符合的合约，把行权概率或剩余天数放宽试试。')}
function iv(){
 $('ct').hidden=true;$('more').hidden=true;const V=O.iv(S,{pct,f,line,day,fp:O.fp,chg,esc}),[k,d]=S.sortIv;$('why').textContent=V.note;
 V.rows.sort((a,b)=>{let u=a.v[k],v=b.v[k];if(typeof u==='string')return d*u.localeCompare(v,'zh');if(u==null)u=-d*Infinity;if(v==null)v=-d*Infinity;return u===v?0:d*(u<v?-1:1)});shown=V.rows;
 thead(V.cols,S.sortIv);$('tb').innerHTML=V.rows.map(r=>'<tr tabindex="0" data-u="'+r.id+'">'+V.cols.map(c=>'<td class="c_'+c[0]+'">'+(r.h[c[0]]||'—')+'</td>').join('')+'</tr>').join('')||'<tr class="em"><td colspan="9">还没有自选，点标的右上角的星星添加。</td></tr>'}

/* ---- the contract beside the table ---- */
function keep(R,near){if(sel){const s=R.find(r=>r.code===sel.code);if(s){sel=s;return}if($('pn').classList.contains('on'))return}
 if(!near){sel=R[0]||null;return}let b=null;R.forEach(r=>{if(r.illiq||r.adj||r.prob==null||!(r.yld>0))return;if(!b||Math.abs(r.prob-.25)<Math.abs(b.prob-.25))b=r});sel=b||R[0]||null}
function panel(){
 const r=sel,el=$('pn');$('gd').classList.toggle('one',S.view==='iv');if(S.view==='iv')return;if(!r){el.innerHTML='';return}
 const t=tick(r.id),be=r.isPut?-r.cushion:r.cushion,cov=!r.isPut&&S.margin==='cash',base=r.isPut?O.downs:O.ups,mv=base.filter(x=>Math.abs(x-be)>.3).concat(be).sort((a,b)=>a-b);
 const sc=mv.map(m=>{const B=m===be,E=B?r.be:r.spot*(1+m/100),pay=r.isPut?Math.max(r.strike-E,0):Math.max(E-r.strike,0);let v=(r.px-pay-r.fee)*O.mult;if(cov)v+=(E-r.spot)*O.mult;if(Math.abs(v)<.5)v=0;const c=Z.cl(v);
  return '<tr'+(B?' class="b"':'')+'><td>'+(m===0?'不动':(m>0?'涨 ':'跌 ')+f(Math.abs(m),1)+'%')+(B?'<small>平衡点</small>':'')+'</td><td>'+O.fp(E)+'</td><td class="'+c+'">'+sg(v,O.money(Math.abs(v)))+'</td><td class="'+c+'">'+Z.pc(v/r.margin*100)+'</td></tr>'}).join('');
 const F=[[by()+(O.isCn||S.px==='mid'?'':' ')+'成交',O.fo(r.px)],[O.ba,(r.bid>0?O.fo(r.bid):'无')+' / '+(r.ask>0?O.fo(r.ask):'无')],[r.fee?'时间价值减佣金':'时间价值',O.money(r.timeVal*O.mult)],['占用资金',O.money(r.margin)],['IV',r.iv?pct(r.iv*100):'—'],['Delta',f(r.delta,3)],['成交 / 持仓',fi(r.volume)+' / '+fi(r.openInterest)]];
 const W=[];if(r.earnIn)W.push('到期前有财报（'+day(t.earn)+'）。财报会抬高 IV，公布后常常跳空，实际风险比表里的概率高。');if(r.illiq)W.push('报价不全或价差太大，这个价格很难真的成交。');if(r.adj)W.push('这是分红后调整过的合约，每张的份数不是 '+O.mult.toLocaleString('en-US')+'，金额只供参考。');
 const st=el.querySelector('.pi'),y=st?st.scrollTop:0;
 el.innerHTML='<div class="pi"><button type="button" class="x" id="px" aria-label="关闭"></button><header><h2>'+esc(name(t))+' '+cname(r)+'</h2><p>'+(O.isCn||t.name===t.id?'':esc(t.name)+'，')+due(r.expiry)+'，还有 '+r.days+' 天，'+mnyT(r.mny)+'</p></header>'
  +W.map(w=>'<p class="wn">'+w+'</p>').join('')
  +'<div class="big n"><b>'+pct(r.yld)+'</b><span>年化，持有到期 '+pct(r.yldp,2)+'</span></div><svg class="po" id="po" height="170"></svg>'
  +'<div class="f3"><div><b class="n">'+pct(r.cushion)+'</b><span>安全垫</span></div><div><b class="n">'+(r.prob==null?'—':pct(r.prob*100,0))+'</b><span>行权概率</span></div><div><b class="n">'+O.money(r.premium)+'</b><span>权利金</span></div></div>'
  +'<h3>到期时每张赚亏'+(cov?'<small>含手里'+(O.isCn?' ETF ':'股票')+'的涨跌</small>':'')+'</h3><table class="sc n"><tbody>'+sc+'</tbody></table>'
  +'<dl class="n">'+F.map(x=>'<div><dt>'+x[0]+'</dt><dd>'+x[1]+'</dd></div>').join('')+'</dl><details'+(S.mf?' open':'')+' id="mf"><summary>占用资金和年化怎么算</summary><p class="n">'+O.formula(r,S,f)+'<br>年化 = 时间价值 '+O.fo(r.timeVal,1)+' ÷ '+f(r.marginPx,O.isCn?4:2)+' × 365 ÷ '+r.days+' = '+pct(r.yld)+'</p></details><div class="ps" id="ps"></div></div>';
 const po=$('po'),w=Math.round(po.getBoundingClientRect().width)||340;po.setAttribute('viewBox','0 0 '+w+' 170');po.innerHTML=payoff(r,w,170);if(y)el.querySelector('.pi').scrollTop=y;
 $('ps').appendChild(Z.share(name(t)+' '+cname(r),()=>{const r=sel;return {file:'zx-option',url:O.host,title:name(t)+' '+cname(r),sub:'卖出一张，'+due(r.expiry)+'，还有 '+r.days+' 天',num:[pct(r.yld),'年化','#b3b6da',by()+'，'+marginName()+'，'+O.stamp()],plot:function(w,wide){const g=wide?230:210,B=[['安全垫',pct(r.cushion)],['行权概率',r.prob==null?'—':pct(r.prob*100,0)],['权利金',O.money(r.premium)],['占用资金',O.money(r.margin)]],n=wide?4:2;
  return {h:g+24+(wide?50:104),html:payoff(r,w,g)+B.map((b,i)=>{const x=w/n*(i%n),y=g+34+Math.floor(i/n)*54;return ZShare.text(x,y,b[0],12.5,400,'#8f92bd')+ZShare.text(x,y+24,b[1],20,700,'#f0f1ff')}).join('')}}}}));}
function open(){$('pn').classList.add('on');if(innerWidth<=1080)document.body.style.overflow='hidden'}
function shut(){if(!$('pn').classList.contains('on'))return;$('pn').classList.remove('on');document.body.style.overflow=''}
const by=()=>S.px==='mid'?'按中间价':O.isCn?'按买一价':'按 Bid';
const marginName=()=>S.margin==='cash'?(S.type==='P'?'现金担保':'备兑'):O.marginName;

/* ---- everything together ---- */
function status(){const s=O.status();$('stt').innerHTML='<i class="'+(s.on?'on':'')+'"></i>'+s.a+(s.t?'，<span'+(s.old?' class="old"':'')+'>数据 '+s.t+'</span>':'')+'，下次更新 '+s.next}
function sync(){
 document.querySelectorAll('[data-k]').forEach(e=>{const v=String(S[e.dataset.k]);if(e.tagName==='SELECT')e.value=v;else if(e.tagName==='INPUT'){e.value=Math.round(S[e.dataset.k]*100);e.nextElementSibling.textContent=e.value+'%'}else[].forEach.call(e.children,b=>b.classList.toggle('on',b.dataset.v===v))});
 document.querySelectorAll('[data-for]').forEach(e=>e.hidden=!e.dataset.for.split(' ').includes(S.view));document.querySelectorAll('[data-if]').forEach(e=>{const p=e.dataset.if.split('=');e.hidden=String(S[p[0]])!==p[1]});$('wk').className='wk v_'+S.view}
function under(){const e=$('under');if(!e.options.length&&O.list().length)e.innerHTML=O.options();e.value=S.under}
function render(){status();if(!O.list().length)return;if(!tick(S.under))S.under=O.defaults.under;head();strip();under();$('gd').classList.toggle('a_all',S.view==='pick'||exp==='all');if(S.view==='chain')chain();else if(S.view==='pick')pick();else iv();$('gd').classList.toggle('a_all',S.view==='pick'||exp==='all');panel()}
function set(k,v){S[k]=v;if(k==='type'){sel=null;if(S.sortChain[0]==='strike')S.sortChain=['strike',v==='P'?-1:1]}if(k==='view'){sel=null;all=false}save();sync();render()}
function go(id){S.under=id;exp=null;sel=null;all=false;S.view='chain';save();sync();render();O.ensure(id);const y=$('wk').getBoundingClientRect().top;if(y>innerHeight*.55||y<0)scrollTo({top:scrollY+y-80,behavior:Z.still?'auto':'smooth'})}
function choose(id,code,show){const r=(rowsFor(id)||[]).find(x=>x.code===code);if(!r)return;sel=r;document.querySelectorAll('#tb tr').forEach(e=>e.classList.toggle('on',e.dataset.code===code));if(S.view==='chain')chart(chainRows());panel();if(show)open()}

document.addEventListener('change',e=>{const k=e.target.dataset&&e.target.dataset.k;if(e.target.id==='under')go(e.target.value);else if(k&&e.target.tagName==='SELECT')set(k,e.target.value)});
let dt;document.addEventListener('input',e=>{const t=e.target;if(t.id==='q'){q=t.value;strip()}else if(t.type==='range'){S[t.dataset.k]=t.value/100;t.nextElementSibling.textContent=t.value+'%';clearTimeout(dt);dt=setTimeout(()=>{save();render()},120)}});
document.addEventListener('keydown',e=>{if(e.key==='Escape')shut();if(e.key==='Enter'&&e.target.id==='q'){const s=q.trim().toUpperCase(),L=O.list(),h=s&&(L.find(t=>t.id===s)||L.find(t=>t.id.includes(s)||t.name.toUpperCase().includes(s)));if(h)go(h.id)}if(e.key==='Enter'&&e.target.tagName==='TR')e.target.click()});
document.addEventListener('click',e=>{const x=s=>e.target.closest(s);let b;
 if(b=x('[data-fav]')){const i=S.fav.indexOf(b.dataset.fav);i<0?S.fav.push(b.dataset.fav):S.fav.splice(i,1);save();render()}
 else if(b=x('#tab button,.sg[data-k] button'))set(b.parentNode.dataset.k,b.dataset.v);
 else if(b=x('#grp button')){S.grp=b.dataset.v;q=$('q').value='';save();strip()}
 else if(b=x('#exg')){more=!more;strip()}
 else if(b=x('#exps button')){exp=b.dataset.e;sel=null;all=false;render()}
 else if(b=x('#th button')){const k=b.dataset.s,s={chain:'sortChain',pick:'sortPick',iv:'sortIv'}[S.view];S[s]=S[s][0]===k?[k,-S[s][1]]:[k,ASC.includes(k)&&!(k==='strike'&&S.type==='P')?1:-1];save();render()}
 else if(b=x('#more')){all=true;render()}
 else if(b=x('#rf'))load(true);
 else if(b=x('#px'))shut();
 else if(e.target.id==='pn')shut();
 else if(b=x('#tops button')){const id=b.dataset.id,c=b.dataset.code;if(S.view!=='pick'){S.view='chain';S.under=id;exp=c&&(rowsFor(id).find(r=>r.code===c)||{}).expiry;sel=null;save();sync();render()}choose(id,c,innerWidth<=1080)}
 else if(b=x('#tb tr[data-code]'))choose(b.dataset.id,b.dataset.code,innerWidth<=1080);
 else if(b=x('[data-u]'))go(b.dataset.u);
 else if((b=x('#ct svg'))&&cv){const r=hit(e,b);if(r)choose(r.id,r.code,innerWidth<=1080)}});
document.addEventListener('toggle',e=>{if(e.target.id==='mf')S.mf=e.target.open},true);
function hit(e,s){const i=Math.floor((e.clientX-s.getBoundingClientRect().left-cv.l)/cv.p);return cv.A[i]}
/* hints: one box, for the chart's bars and for anything with data-tip */
document.addEventListener('mousemove',e=>{const c=e.target.closest&&e.target.closest('#ct svg'),d=!c&&e.target.closest&&e.target.closest('[data-tip]');if(c&&cv){const r=hit(e,c);Z.tip(e,r?tipOf(r):'')}else Z.tip(e,d?esc(d.dataset.tip).replace(/\n/g,'<br>'):'')});
document.addEventListener('mouseleave',e=>Z.tip(e,''));addEventListener('scroll',()=>Z.tip({},''),{passive:true});

$('shb').appendChild(Z.share(O.title,()=>{
 if(!O.list().length)return '数据还没有读到，稍等一下。';const how=O.stamp()+'，'+by()+'、'+marginName(),side=(O.isCn?'卖':'卖 ')+(S.type==='P'?O.put:O.call),C={p1:'#7cd6f0',p2:'#a684e6',p3:'#f2b56b'};
 if(S.view==='iv'){const L=shown.filter(r=>r.v.iv).slice(0,12),m=Math.max(...L.map(r=>r.v.iv));return {file:'zx-iv',url:O.host,title:O.title+'，IV 对比',sub:O.stamp()+'，平值'+(S.type==='P'?O.put:O.call),plot:(w,wide)=>ZShare.rows(w,L.map(r=>{const t=tick(r.id);return {n:full(t),v:r.v.iv/m,t:pct(r.v.iv*100),u:O.ivShare(r),uc:'#b3b6da'}}),wide,{lab:190})}}
 let R=shown.filter(r=>!r.illiq&&r.yld!=null);if(!R.length)return '现在表里没有合约，先换一个筛选。';const pk=S.view==='pick';
 if(!pk&&S.sortChain[0]==='strike')R=R.slice().sort((a,b)=>Math.abs(a.mny)-Math.abs(b.mny)).slice(0,12).sort((a,b)=>S.sortChain[1]*(a.strike-b.strike));else R=R.slice(0,12);
 const m=Math.max(...R.map(r=>r.yld)),t=tick(S.under);return {file:'zx-options',url:O.host,title:pk?O.title+'，'+side+(S.sortPick[0]==='yld'&&S.sortPick[1]<0?(O.isCn?'':' ')+'年化最高的合约':'精选'):name(t)+(exp==='all'?'':' '+due(exp))+'，'+side,sub:(pk?'行权概率 '+Math.round(S.fDelta*100)+'% 以内，':'现价 '+O.fp(t.spot)+'，')+how,
  legend:[['行权概率 20% 以内',C.p1],['20% 到 35%',C.p2],['35% 以上',C.p3]],plot:(w,wide)=>ZShare.rows(w,R.map(r=>({n:(pk?name(tick(r.id))+' ':'')+cname(r)+(pk||exp==='all'?' '+dayY(r.expiry):'')+'　安全垫 '+pct(r.cushion),v:Math.max(0,r.yld)/m,t:pct(r.yld),c:C[lvl(r.prob)]})),wide,{lab:pk?330:210,val:80})}}));

async function get(u){for(let i=0;;i++)try{const r=await fetch(u+'?_='+Date.now(),{cache:'no-store'});if(!r.ok)throw new Error('HTTP '+r.status);return await r.json()}catch(e){if(i)throw e;await new Promise(s=>setTimeout(s,700))}}
let busy=0,rq=null;const soft=()=>{rq=rq||setTimeout(()=>{rq=null;ver++;render()},350)};
async function load(force){if(busy)return;busy=1;$('rf').classList.add('sp');let m='';try{m=await O.load(get,!!force,S,()=>{ver++;render()},soft)}catch(e){m='数据没有读到，稍后自动重试。'}$('err').textContent=m||'';$('err').hidden=!m;$('rf').classList.remove('sp');busy=0;ver++;render()}
let rw=innerWidth,rt;addEventListener('resize',()=>{if(innerWidth===rw)return;rw=innerWidth;if(rw>1080)shut();clearTimeout(rt);rt=setTimeout(render,150)});
Opt.fav=id=>S.fav&&S.fav.includes(id);sync();status();load();
setInterval(status,3e4);setInterval(()=>{if(!document.hidden&&O.live())load()},12e4);document.addEventListener('visibilitychange',()=>{if(!document.hidden)load()});
if(location.hash==='#test')window.OT={S,rowsFor,screened,calc};
}
