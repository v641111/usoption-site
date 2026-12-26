/* usoption.zxcapitalgroup.com: 165 US ETFs and shares, every expiry. The page itself is opt.js, kept in options-site.
   GROUPS must match the groups in scripts/update_us.py. */
(function(){
const GROUPS=['指数','行业','收益型','商品债券','海外','科技七巨头','半导体','AI基建','成长','金融','消费','医药','能源工业','中概'],ETF=new Set(GROUPS.slice(0,5));
const HOLI=new Set(['2026-01-01','2026-01-19','2026-02-16','2026-04-03','2026-05-25','2026-06-19','2026-07-03','2026-09-07','2026-11-26','2026-12-25','2027-01-01','2027-01-18','2027-02-15','2027-03-26','2027-05-31','2027-06-18','2027-07-05','2027-09-06','2027-11-25','2027-12-24']);
const f=(v,d)=>v==null||isNaN(v)?'—':Number(v).toFixed(d),P=v=>f(v*100,1)+'%',md=e=>+e.slice(5,7)+'/'+ +e.slice(8,10);
let idx=null,L=[],R={},X={},wait={};
const F=new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',hour12:false,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',weekday:'short'});
function et(t){const p={};F.formatToParts(t?new Date(t):new Date()).forEach(x=>p[x.type]=x.value);const h=+p.hour%24;return {date:p.year+'-'+p.month+'-'+p.day,dow:['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].indexOf(p.weekday),m:h*60+ +p.minute,hm:String(h).padStart(2,'0')+':'+p.minute}}
const open=(d,w)=>w>0&&w<6&&!HOLI.has(d),days=(e,t)=>Math.round((Date.parse(e)-Date.parse(t||et().date))/864e5);
function phase(){const n=et();if(!open(n.date,n.dow))return 'closed';const m=n.m;return m>=240&&m<570?'pre':m>=570&&m<960?'open':m>=960&&m<1200?'after':'closed'}
function next(){const a=[];for(let t=575;t<=955;t+=10)a.push(t);a.push(970);const n=et();
 for(let i=0;i<10;i++){const d=new Date(Date.parse(n.date+'T12:00:00Z')+i*864e5),s=d.toISOString().slice(0,10),w=d.getUTCDay();if(!open(s,w))continue;for(const x of a)if(i>0||x>n.m)return (i===0?'':i===1?'明天 ':'周'+'日一二三四五六'[w]+' ')+String(Math.floor(x/60)).padStart(2,'0')+':'+String(x%60).padStart(2,'0')}return ''}
const at=()=>{const e=et(idx.updated);return md(e.date)+' '+e.hm},stamp=()=>idx?'美东 '+at():'';
function build(){const t0=et().date;L=idx.tickers.map(x=>{const iv=x.iv30||[null,null],ser=[1,2].map(i=>(x.ivSeries||[]).map(s=>s[i]).filter(v=>v!=null));
 return {id:x.t,name:x.name,long:x.long||'',grp:x.grp,spot:x.spot&&x.spot.price,chg:x.spot&&x.spot.prev?(x.spot.price/x.spot.prev-1)*100:null,iv,hv:x.hv20,rel:iv.map(v=>v&&x.hv20?v/x.hv20:null),earn:x.earn&&x.earn>=t0?x.earn:null,n:ser.map(a=>a.length),pct:ser.map((a,i)=>a.length>=20?a.filter(v=>v<iv[i]).length/(a.length-1)*100:null),line:[x.spark]}})}
/* raw row: [expiry index, type, strike, bid, ask, last, volume, open interest, iv, delta] */
function inflate(j){const t0=et().date,E=j.exps.map(e=>({e:e[0],d:days(e[0],t0),k:e[2]})),earn=j.earn&&j.earn>=t0?j.earn:null;
 X[j.t]=E;R[j.t]=j.c.map(r=>{const e=E[r[0]];return {id:j.t,code:j.t+'|'+e.e+'|'+r[1]+'|'+r[2],expiry:e.e,days:e.d,kind:e.k,type:r[1],strike:r[2],bid:r[3]||0,ask:r[4]||0,volume:r[6],openInterest:r[7],iv:r[8],delta:r[9],earnIn:!!(earn&&earn<=e.e)}}).filter(r=>r.days>=0)}
const TEN=[7,30,60,90,180];
function term(t,type){const a=R[t.id];if(!a)return null;const by=new Map();a.forEach(r=>{if(r.type===type&&r.iv&&r.days>=2){if(!by.has(r.days))by.set(r.days,[]);by.get(r.days).push(r)}});
 const p=[...by].sort((x,y)=>x[0]-y[0]).filter(x=>x[1].length>=2).map(x=>{const c=x[1].sort((u,v)=>Math.abs(u.strike-t.spot)-Math.abs(v.strike-t.spot));return [x[0],(c[0].iv+c[1].iv)/2]});
 return TEN.map(d=>{if(!p.length||d<p[0][0]-3||d>p[p.length-1][0]+5)return null;if(d<=p[0][0])return p[0][1];for(let i=1;i<p.length;i++)if(p[i][0]>=d)return p[i-1][1]+(p[i][1]-p[i-1][1])*(d-p[i-1][0])/(p[i][0]-p[i-1][0]);return p[p.length-1][1]})}
const usd=v=>v==null||isNaN(v)?'—':(v<0?'−$':'$')+Math.abs(Math.round(v)).toLocaleString('en-US'),fp=v=>f(v,v>=1000?0:2);
Opt({title:'美股期权',host:'usoption.zxcapitalgroup.com',key:'zx-usopt-v2',oldKey:'zx-usopt-v1',drop:['view','sortChain','sortPick','sortIv'],mult:100,r:.04,cap:60,wide:10,maxSpread:40,groups:GROUPS,
 defaults:{view:'chain',under:'SPY',type:'P',margin:'cash',px:'bid',fee:'0.65',fDelta:.25,days:'7-45',scope:'all',earn:'avoid',oi:'100',per:'2',mny:'otm',coi:'0',ivscope:'all',grp:'all',fav:['SPY','QQQ','NVDA','AAPL'],sortPick:['yld',-1],sortChain:['strike',-1],sortIv:['rel',-1]},
 put:'Put',call:'Call',bidName:'Bid',ba:'Bid / Ask',marginName:'Reg-T 保证金',downs:[-20,-10,-5,0,5],ups:[-5,0,5,10,20],
 fp,fk:k=>k==null?'—':String(+Number(k).toFixed(2)),fo:(v,l)=>f(v,l?3:2),money:usd,exp:(e,y)=>y&&days(e)>300?e.slice(2,4)+'/'+md(e):md(e),
 fee:S=>+S.fee/100,margin:o=>o.isPut?Math.min(o.px+Math.max(.2*o.spot-o.otm,.1*o.K),o.K):o.px+Math.max(.2*o.spot-o.otm,.1*o.spot),
 tips:{exp:'到期日和剩余的日历天数。',yld:'年化 =（时间价值 − 佣金）÷ 占用资金 × 365 ÷ 剩余天数。\n只算股价不动、拿到到期能落袋的部分。\n灰色的行报价不全或价差太大，只供参考。',cush:'股价跌（卖 Call 是涨）超过这个幅度，才开始亏钱。',prob:'到期被行权的概率，用 Delta 近似。',prem:'卖出一张收到的钱 = 成交价 × 100。',mgn:'卖出一张要占用的钱，随上面的“资金”变。',ba:'直接卖出，成交在 Bid 附近。\n价差超过 10% 标黄，说明流动性差。',iv:'隐含波动率，由中间价反推。',oi:'未平仓的张数，下面是今天的成交。'},
 list:()=>idx?L:[],rows:id=>R[id]||null,ready:()=>[Object.keys(R).length,L.length],
 ensure(id){return R[id]?null:wait[id]=wait[id]||this.get('data/t/'+id+'.json').then(inflate,()=>{delete wait[id]})},
 scope:(t,s)=>s==='etf'?ETF.has(t.grp):s==='stock'?!ETF.has(t.grp):s==='fav'?Opt.fav(t.id):true,
 options:()=>GROUPS.map(g=>'<optgroup label="'+g+'">'+L.filter(t=>t.grp===g).map(t=>'<option value="'+t.id+'">'+t.id+(t.name===t.id?'':' '+t.name)+'</option>').join('')+'</optgroup>').join(''),
 defExp:E=>E.find(e=>e.days>=25&&e.kind==='M')||E.find(e=>e.days>=14)||E[0],
 tile:(t,i)=>'IV '+(t.iv[i]?f(t.iv[i]*100,0)+'%':'—')+(t.earn&&days(t.earn)<=30?'<span class="h">财报 '+md(t.earn)+'</span>':t.rel[i]?'<span class="'+(t.rel[i]>=1.2?'h':'')+'">IV/HV '+f(t.rel[i],2)+'</span>':''),
 lead:(L,S)=>{const i=S.type==='P'?0:1,s=L.find(t=>t.id==='SPY'),h=L.filter(t=>t.rel[i]).sort((a,b)=>b.rel[i]-a.rel[i])[0],e=L.filter(t=>t.earn&&days(t.earn)<=14).sort((a,b)=>a.earn<b.earn?-1:1);
  return L.length+' 只 ETF 和个股，从本周到两年后的每个到期日。SPY 30 天 IV '+(s&&s.iv[i]?P(s.iv[i]):'—')+(h?'；期权相对最贵的是 '+h.id+' '+h.name+'，IV 是实际波动的 '+f(h.rel[i],1)+' 倍':'')+'。'+(e.length?'两周内有 '+e.length+' 只出财报：'+e.slice(0,4).map(t=>t.id+' '+md(t.earn)).join('、')+(e.length>4?' 等':'')+'。':'两周内没有个股出财报。')},
 note:(t,S,E)=>{const i=S.type==='P'?0:1;return t.name+'，'+E.length+' 个到期日，最远 '+E[E.length-1].e+'。'+(t.earn?'下次财报 <u>'+t.earn+'</u>，还有 '+days(t.earn)+' 天。':'')+(t.iv[i]&&t.hv?'30 天 IV '+P(t.iv[i])+'，近 20 日实际波动 '+P(t.hv)+'。':'')},
 formula:(r,S)=>S.margin==='cash'?(r.isPut?'占用 = 行权价 '+r.strike+' × 100 = ':'占用（备兑）= 股价 '+fp(r.spot)+' × 100 = ')+usd(r.margin):'虚值额 '+f(r.otm,2)+'<br>每股 = '+(r.isPut?'min(':'')+f(r.px,2)+' + max(20% × '+fp(r.spot)+' − '+f(r.otm,2)+'，10% × '+(r.isPut?r.strike:fp(r.spot))+')'+(r.isPut?'，'+r.strike+')':'')+'<br>每张 '+usd(r.margin),
 ivShare:r=>r.v.rel?f(r.v.rel,2)+' 倍':'',
 iv:(S,h)=>{const i=S.type==='P'?0:1,A=L.filter(t=>S.ivscope==='all'||(S.ivscope==='etf')===ETF.has(t.grp)&&S.ivscope!=='fav'||S.ivscope==='fav'&&S.fav.includes(t.id)),mx=Math.max(...A.map(t=>t.rel[i]||0),.1);
  return {note:'IV/HV 是 30 天平值隐含波动除以近 20 日实际波动，超过 1.2 说明期权偏贵，对卖方有利。右边几列是不同期限的平值 IV。点一行看它的期权链。',
   cols:[['id','标的'],['iv','30 天 IV','相邻两个到期日之间推算出来的 30 天平值隐含波动。'],['hv','实际波动','近 20 个交易日的年化波动。'],['rel','IV/HV','超过 1.2 偏贵，低于 0.9 偏便宜。'],['pct','IV 分位','现在的 IV 高过本站记录里百分之多少的交易日，满 20 天才显示。'],['earn','下次财报'],['ln','近 60 日股价','',1]].concat(TEN.map((d,j)=>['t'+j,d+' 天'])),
   rows:A.map(t=>{const T=term(t,S.type)||[],o={id:t.id,v:{id:t.id,iv:t.iv[i],hv:t.hv,rel:t.rel[i],pct:t.pct[i],earn:t.earn?days(t.earn):null},h:{id:'<b>'+t.id+'</b><small>'+t.name+'　'+fp(t.spot)+' '+h.chg(t.chg)+'</small>',iv:t.iv[i]?'<b>'+P(t.iv[i])+'</b>':'—',hv:t.hv?P(t.hv):'—',rel:t.rel[i]?'<span class="yb"><b>'+f(t.rel[i],2)+'</b><i class="'+(t.rel[i]>=1.2?'p3':'p2')+'" style="width:'+(t.rel[i]/mx*100).toFixed(1)+'%"></i></span>':'—',pct:t.pct[i]==null?'<small>已记 '+t.n[i]+' 天</small>':f(t.pct[i],0)+'%',earn:t.earn?(days(t.earn)<=14?'<u>'+md(t.earn)+'</u>':md(t.earn))+'<small>'+days(t.earn)+' 天后</small>':'—',ln:h.line(t.line[0],150,30)}};
    TEN.forEach((d,j)=>{o.v['t'+j]=T[j]||null;o.h['t'+j]=T[j]?P(T[j]):'—'});return o})}},
 stamp,live:()=>phase()!=='closed',
 status:()=>{const p=phase(),u=idx&&Date.parse(idx.updated),m=u?Math.round((Date.now()-u)/6e4):0,late=p==='open'&&m>35;return {on:p==='open',old:late,a:{open:'交易中',pre:'盘前',after:'盘后',closed:'休市'}[p],t:u?at()+(m<1?'，刚刚':m<60?'，'+m+' 分钟前':'')+(late?'，有延迟':''):'',next:next()+'（美东时间）'}},
 async load(get,force,S,show,soft){this.get=get;const j=await get('data/index.json'),c=!idx||idx.updated!==j.updated;idx=j;build();S.fav=S.fav.filter(t=>L.some(x=>x.id===t));show();let bad=0;
  if(c||force||Object.keys(R).length<L.length){const T=c||force?S.under:null;if(T)try{inflate(await get('data/t/'+T+'.json'));soft()}catch(e){}
   /* the rest come in eight packs (scripts/run_loop.py, pack); one ticker at a time and slowly only where a pack is missing */
   const got=new Set([T]);await Promise.all([0,1,2,3,4,5,6,7].map(async i=>{try{(await get('data/p'+i+'.json')).forEach(j=>{inflate(j);got.add(j.t)})}catch(e){}soft()}));
   for(const t of L.map(t=>t.id).filter(t=>!got.has(t))){try{inflate(await get('data/t/'+t+'.json'))}catch(e){bad++}soft();await new Promise(s=>setTimeout(s,250))}}
  return bad?bad+' 只标的没有读到，稍后自动重试。':j.failed&&j.failed.length?'这一轮没有更新到：'+j.failed.join('、')+'，显示的是上一轮的数据。':''}
})})();
