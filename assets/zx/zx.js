/* Shared helpers: nav, number formats, tooltip, treemap, price-move colours. */
var Z=(function(){
var zh=document.documentElement.lang==='zh';
function T(a,b){return zh?a:b}
var $=function(i){return document.getElementById(i)};
function fmt(v,d){return v.toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d})}
function pc(v,d){if(Math.abs(v)<.5*Math.pow(10,-(d===undefined?2:d)))v=0;return (v>0?'+':v<0?'−':'')+Math.abs(v).toFixed(d===undefined?2:d)+'%'}
function cl(v){return v>0?'up':v<0?'dn':''}
function mix(a,b,t){return a+(b-a)*t}
/* full saturation at `full` percent */
function tone(c,full){var t=Math.min(1,Math.abs(c)/(full||3)),n=[50,53,96],z=(c>0)===zh?[214,48,68]:[10,138,92];t=t?.18+.82*t:0;return 'rgb('+n.map(function(v,i){return Math.round(mix(v,z[i],t))}).join(',')+')'}
function tip(e,h){var t=$('tip');if(!h){t.style.display='none';return}t.innerHTML=h;t.style.display='block';
 var x=e.clientX+14;if(x+t.offsetWidth>innerWidth-8)x=e.clientX-14-t.offsetWidth;t.style.left=Math.max(8,x)+'px';t.style.top=Math.max(8,e.clientY-t.offsetHeight-10)+'px'}
/* squarified treemap: items need .v, sorted large to small; returns [item,x,y,w,h] */
function squares(items,x,y,w,h){var out=[],tot=items.reduce(function(a,b){return a+b.v},0),k=w*h/tot,i=0;
 while(i<items.length){var side=Math.min(w,h),row=[],sum=0,best=1e9;
  while(i<items.length){var a=items[i].v*k,s=sum+a,mx=row.length?row[0].v*k:a,wr=Math.max(side*side*mx/(s*s),s*s/(side*side*a));if(wr>best)break;best=wr;row.push(items[i]);sum=s;i++}
  var th=sum/side,p=0;row.forEach(function(r){var l=r.v*k/th;out.push(w>=h?[r,x,y+p,th,l]:[r,x+p,y,l,th]);p+=l});if(w>=h){x+=th;w-=th}else{y+=th;h-=th}}return out}
/* the bar is written by scripts/zx_ui.py; this only opens the phone menu and fills the bar in on scroll */
function nav(){var n=$('nav'),b=$('mbt'),h=$('sheet');if(!n)return;
 var s=function(){n.classList.toggle('solid',scrollY>20||h.classList.contains('on'))};
 b.onclick=function(){var o=h.classList.toggle('on');b.textContent=o?T('关闭','Close'):T('菜单','Menu');b.setAttribute('aria-expanded',o);document.body.style.overflow=o?'hidden':'';s()};
 addEventListener('scroll',s,{passive:true});s()}
/* US dollars given in billions */
function usd(b){return zh?(b>=1000?(b/1000).toFixed(2)+' 万亿':fmt(b*10,0)+' 亿')+'美元':b>=1000?'$'+(b/1000).toFixed(2)+'T':'$'+fmt(b,0)+'B'}
/* What the menu written into each page does not have: entries added after the pages were built, and the third level.
   Changing the menu in generate_site.py rewrites thousands of pages, so small additions live here and reach every page
   and sub-site at once. Links follow the one they stand next to, so the domain and the language are its own. */
var MORE=[['/valuation/','/us/fear-index/','Fear Index','恐慌指数'],['/us/fear-index/','/industry/tesla/','Tesla','特斯拉'],['/gold/','/gold/signals.html','Gold Signals','黄金技术信号']],
 THIRD={'/industry/tesla/':[['robotaxi.html','Robotaxi','Robotaxi'],['valuation.html','Valuation','估值拆解'],['musk-pay.html','Musk\'s Pay','马斯克薪酬'],['sales.html','Sales','销量'],['fsd.html','FSD','FSD'],['earnings.html','Results','财报'],['stock.html','Shares','股价与大事']],
 '/industry/memory/':[['dram.html','DRAM Prices','DRAM 价格'],['nand.html','NAND Prices','NAND 价格'],['hbm.html','HBM','HBM'],['cycle.html','Cycle & Supply','供需周期'],['makers.html','Makers','厂商财报'],['stocks.html','Memory Stocks','存储股'],['news.html','News','动态']]};
function more(){var g=document.querySelectorAll('.mn .dd,.sheet div>span');if(!g.length)return;
 function find(b,p){return [].filter.call(b.querySelectorAll('a'),function(a){return a.pathname.replace(/^\/zh/,'')===p})[0]}
 function link(a,p,t){var u=new URL(a.href),l=document.createElement('a');l.href=(u.origin===location.origin?'':u.origin)+(/^\/zh\//.test(u.pathname)?'/zh':'')+p;l.textContent=t;if(u.origin===location.origin&&l.pathname===location.pathname)l.setAttribute('aria-current','page');return l}
 [].forEach.call(g,function(b){var top=b.parentNode.querySelector('a'),h=top&&top.pathname.replace(/^\/zh/,'');
  MORE.forEach(function(m){var a=find(b,m[0]);if(!a||find(b,m[1])||(h!=='/us/'&&h!=='/gold/'))return;a.after(link(a,m[1],T(m[3],m[2])))});
  if(h==='/industry/')Object.keys(THIRD).forEach(function(k){var a=find(b,k);if(!a)return;var w=document.createElement('div'),d=document.createElement('div');w.className='m3';d.className='d3';a.before(w);w.appendChild(a);w.appendChild(d);THIRD[k].forEach(function(x){d.appendChild(link(a,k+x[0],T(x[2],x[1])))})})});
 var s=document.createElement('style');s.textContent='.mn .m3{position:relative}.mn .m3>a::before{content:"";display:inline-block;width:6px;height:6px;margin-right:9px;border:solid;border-width:0 0 1.5px 1.5px;transform:rotate(45deg)}.mn .d3{position:absolute;right:100%;top:-10px;min-width:150px;padding:10px;background:var(--ink3);border-radius:var(--r2);opacity:0;visibility:hidden;transition:.18s}.mn .m3:hover .d3,.mn .m3:focus-within .d3{opacity:1;visibility:visible}.mn .d3 a{padding:7px 12px}'+
  '.sheet .m3{flex-basis:100%;order:1;border:0;padding:0}.sheet .m3>a{font-size:var(--s2);font-weight:400}.sheet .d3{display:flex;flex-wrap:wrap;gap:0 20px;border:0;border-left:2px solid var(--rule);padding:0 0 0 14px}.sheet .m3 .d3 a{font-size:var(--s2);font-weight:400}';document.head.appendChild(s)}
nav();more();
function seg(el,fn){el.addEventListener('click',function(e){var b=e.target.closest('button');if(!b)return;[].forEach.call(el.children,function(x){x.classList.toggle('on',x===b)});fn(b.dataset.v)})}
/* A "save / share" button for one chart, made by the page's own script; share.js, which draws the picture, comes
   with the first click. spec is what ZShare takes. row() sets a heading and its button on one line.
   SV: raise it whenever share.js or shr.css changes, browsers keep them for hours. */
var SV='?n=2',lib=null,look=null;
function share(label,spec){var b=document.createElement('button');b.type='button';b.className='shr in';b.setAttribute('aria-label',T('保存或分享：','Save or share: ')+label);
 b.innerHTML='<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 10V1.8M4.8 4.8 8 1.6l3.2 3.2M2 9v4.2A1.3 1.3 0 0 0 3.3 14.5h9.4a1.3 1.3 0 0 0 1.3-1.3V9"/></svg>'+T('保存 / 分享','Save / share');
 look=look||new Promise(function(ok){var l=document.createElement('link');l.rel='stylesheet';l.href='/assets/zx/shr.css'+SV;l.onload=l.onerror=ok;document.head.appendChild(l)});b.style.visibility='hidden';look.then(function(){b.style.visibility=''});
 b.onclick=function(){lib=lib||new Promise(function(ok,no){if(window.ZShare)return ok();var s=document.createElement('script');s.src='/assets/zx/share.js'+SV;s.onload=ok;s.onerror=function(){lib=null;no()};document.head.appendChild(s)});
  lib.then(function(){ZShare(b,function(){var s=spec();if(typeof s!=='string'&&!s.url)s.url='zxcapitalgroup.com'+location.pathname.replace(/(index)?\.html$/,'').replace(/\/$/,'');return s});b.click()},function(){})};return b}
function row(h,b){var d=document.createElement('div');d.className='shrow';h.parentNode.insertBefore(d,h);d.appendChild(h);d.appendChild(b)}
return {share:share,row:row,zh:zh,T:T,usd:usd,$:$,fmt:fmt,pc:pc,cl:cl,mix:mix,tone:tone,tip:tip,squares:squares,seg:seg,still:matchMedia('(prefers-reduced-motion:reduce)').matches}})();
/* A long passage or a table copied from the page carries its source along; short bits and form fields copy untouched. */
document.addEventListener('copy',function(e){try{
 if(e.defaultPrevented||!e.clipboardData)return;
 var s=getSelection(),a=document.activeElement;if(!s||!s.rangeCount||a&&/^(INPUT|TEXTAREA)$/.test(a.tagName))return;
 var t=s.toString(),n=t.replace(/\s/g,'').length;if(n<(Z.zh?60:140))return;
 var r=s.getRangeAt(0),d=document.createElement('div'),u=location.origin+location.pathname,b=Z.zh?'珍兴资本':'ZX Capital',l=Z.zh?'来源：':'Source: ',p=document.createElement('p'),k=document.createElement('a');
 d.appendChild(r.cloneContents());
 [].forEach.call(d.querySelectorAll('script,style,button,svg,canvas'),function(x){x.remove()});
 if(!d.querySelector('table')&&d.querySelector('tr,td,th')){var w=document.createElement('table');if(!d.querySelector('tr')){var q=document.createElement('tr');while(d.firstChild)q.appendChild(d.firstChild);d.appendChild(q)}while(d.firstChild)w.appendChild(d.firstChild);d.appendChild(w)}
 k.href=u;k.textContent=b+' '+u;p.appendChild(document.createTextNode(l));p.appendChild(k);d.appendChild(p);
 [].forEach.call(d.querySelectorAll('a[href]'),function(x){x.setAttribute('href',x.href)});
 e.clipboardData.setData('text/plain',t+'\n\n'+l+b+' '+u);e.clipboardData.setData('text/html',d.innerHTML);e.preventDefault();
 if(window.gtag)gtag('event','copy_text',{chars:n})}catch(x){}});
