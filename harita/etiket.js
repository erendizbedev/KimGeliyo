(function(){
function go(){
 var st=document.createElement('style');st.textContent='*{animation-play-state:paused!important}.reveal,[data-reveal]{opacity:1!important;transform:none!important}';
 var root=document.body,out=[],n=0,regs=[];
 var sels='h1,h2,h3,h4,p,li,a,button,img,svg,section.galeri,.badge,.chip,.tag,[class*=card],[class*=kart]';
 var els=[].slice.call(document.querySelectorAll(sels));
 var marked=[];
 function vis(e){var r=e.getBoundingClientRect();var s=getComputedStyle(e);return r.width>=14&&r.height>=10&&s.visibility!='hidden'&&s.display!='none'&&parseFloat(s.opacity)>0.05}
 els.forEach(function(e){
  if(e.closest('.sheet'))return;
  if(!vis(e))return;
  for(var i=0;i<marked.length;i++){var m=marked[i];if(m.contains(e)&&(m.matches('section.galeri,a,button,svg,img,p,h1,h2,h3,h4,li')))return;}
  if(e.matches('[class*=card],[class*=kart]')&&e.querySelectorAll(sels).length<1)return;
  if(e.matches('li')&&e.querySelector('a,button'))return;
  if(e.matches('svg')&&e.closest('a,button'))return;
  marked.push(e);
 });
 var sy=window.scrollY;
 marked.forEach(function(e){
  n++;var r=e.getBoundingClientRect(),x=r.left+window.scrollX,y=r.top+window.scrollY;
  var b=document.createElement('div');b.style.cssText='position:absolute;left:'+x+'px;top:'+y+'px;width:'+r.width+'px;height:'+r.height+'px;outline:1.5px solid #ff2d2d;z-index:99998;pointer-events:none';
  var t=document.createElement('div');t.textContent=n;t.style.cssText='position:absolute;left:'+Math.max(0,x-4)+'px;top:'+Math.max(0,y-8)+'px;background:#e00000;color:#fff;font:700 13px/18px Arial,sans-serif;min-width:18px;padding:0 4px;text-align:center;border-radius:9px;border:1.5px solid #fff;z-index:99999;pointer-events:none';
  document.body.appendChild(b);document.body.appendChild(t);
  var txt=(e.getAttribute('alt')||e.getAttribute('aria-label')||e.innerText||'').replace(/\s+/g,' ').trim().slice(0,60);
  out.push(n+'|'+e.tagName.toLowerCase()+'.'+(e.className&&e.className.baseVal!==undefined?e.className.baseVal:e.className).toString().split(' ')[0]+'|'+Math.round(y)+'|'+txt);
 });
 document.querySelectorAll('header.top,section,footer.foot').forEach(function(s){var r=s.getBoundingClientRect();regs.push((s.id||s.className.split(' ').slice(0,2).join('.'))+'|'+Math.round(r.top+window.scrollY)+'|'+Math.round(r.height));});
 var p=document.createElement('pre');p.id='etiket-liste';p.style.cssText='position:absolute;left:-9999px;top:0';p.textContent='H='+document.documentElement.scrollHeight+'\nREG\n'+regs.join('\n')+'\nEL\n'+out.join('\n');document.body.appendChild(p);
 document.title='ETIKET-HAZIR';
}
window.addEventListener('load',function(){var y=0,h=document.documentElement.scrollHeight;var iv=setInterval(function(){y+=500;window.scrollTo(0,y);if(y>h){clearInterval(iv);window.scrollTo(0,0);setTimeout(go,1500);}},120);});
})();
