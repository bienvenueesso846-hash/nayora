import { urlPolices, type Style } from "./style";

/** Scripts embarqués dans les visuels : export PNG et vidéo animée, sans bibliothèque. */

/**
 * Un SVG dessiné sur un canvas n'a pas accès aux polices de la page : on les
 * intègre au fichier. Hors ligne, les polices de repli sont utilisées.
 */
const scriptPolices = (url: string) => `var css=null;function polices(){if(!css)css=fetch('${url}').then(function(r){return r.text()}).then(function(t){var blocs=t.split('/*').filter(function(b){return /^\\s*latin /.test(b)}).map(function(b){return b.slice(b.indexOf('*/')+2)});return Promise.all(blocs.map(function(b){var u=(b.match(/url\\((https:[^)]+)\\)/)||[])[1];if(!u)return b;return fetch(u).then(function(r){return r.blob()}).then(function(bl){return new Promise(function(ok){var f=new FileReader();f.onload=function(){ok(b.replace(u,f.result))};f.readAsDataURL(bl)})})})).then(function(l){return l.join('')})}).catch(function(){return ''});return css}
function image(s,garder){return polices().then(function(f){var c=s.cloneNode(true);c.querySelectorAll('[data-l]').forEach(function(g){if(garder!==undefined&&g.getAttribute('data-l')!==String(garder))g.remove()});if(garder!==undefined&&garder!==0)c.querySelectorAll('svg>rect').forEach(function(r){r.remove()});var st=document.createElementNS('http://www.w3.org/2000/svg','style');st.textContent=f;c.insertBefore(st,c.firstChild);return new Promise(function(ok,ko){var m=new Image();m.onload=function(){(m.decode?m.decode():Promise.resolve()).then(function(){ok(m)},function(){ok(m)})};m.onerror=ko;m.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(new XMLSerializer().serializeToString(c))})})}`;

const SCRIPT_PNG = `function png(i){image(document.querySelectorAll('.visuel>svg')[i]).then(function(m){var c=document.createElement('canvas');c.width=1080;c.height=1350;c.getContext('2d').drawImage(m,0,0);var a=document.createElement('a');a.href=c.toDataURL('image/png');a.download='nayora-'+(i+1)+'.png';a.click()})}`;

/** PDF d'une page par visuel : images JPEG assemblées à la main, sans bibliothèque. */
const SCRIPT_PDF = `function pdf(b){var svgs=[].slice.call(document.querySelectorAll('.visuel>svg')),texte=b.textContent;b.disabled=true;b.textContent='Création du PDF…';
Promise.all(svgs.map(function(s){return image(s)})).then(function(ims){var enc=new TextEncoder(),ch=[],len=0,off=[];function add(x){ch.push(x);len+=x.length}function T(s){return enc.encode(s)}
var jp=ims.map(function(m){var c=document.createElement('canvas');c.width=1080;c.height=1350;var x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,1080,1350);x.drawImage(m,0,0);var b64=c.toDataURL('image/jpeg',.92).split(',')[1],bin=atob(b64),o=new Uint8Array(bin.length);for(var i=0;i<bin.length;i++)o[i]=bin.charCodeAt(i);return o});
var n=jp.length,kids=[];for(var i=0;i<n;i++)kids.push((3+3*i)+' 0 R');
add(T('%PDF-1.4\\n'));
function obj(k,tete,flux){off[k]=len;add(T(k+' 0 obj\\n'+tete));if(flux){add(flux);add(T('\\nendstream'))}add(T('\\nendobj\\n'))}
obj(1,'<< /Type /Catalog /Pages 2 0 R >>');obj(2,'<< /Type /Pages /Kids ['+kids.join(' ')+'] /Count '+n+' >>');
for(var i=0;i<n;i++){var c0=3+3*i,cs='q 540 0 0 675 0 0 cm /Im0 Do Q';
obj(c0,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 540 675] /Resources << /XObject << /Im0 '+(c0+2)+' 0 R >> >> /Contents '+(c0+1)+' 0 R >>');
obj(c0+1,'<< /Length '+cs.length+' >>\\nstream\\n'+cs+'\\nendstream');
obj(c0+2,'<< /Type /XObject /Subtype /Image /Width 1080 /Height 1350 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+jp[i].length+' >>\\nstream\\n',jp[i])}
var N=3+3*n,x0=len,xr='xref\\n0 '+N+'\\n0000000000 65535 f \\n';for(var k=1;k<N;k++)xr+=('0000000000'+off[k]).slice(-10)+' 00000 n \\n';
add(T(xr+'trailer\\n<< /Size '+N+' /Root 1 0 R >>\\nstartxref\\n'+x0+'\\n%%EOF'));
var a=document.createElement('a');a.href=URL.createObjectURL(new Blob(ch,{type:'application/pdf'}));a.download='nayora.pdf';a.click();b.disabled=false;b.textContent=texte}).catch(function(){b.disabled=false;b.textContent='PDF impossible'})}`;

/** MP4 si le navigateur le permet, sinon WebM. Fond en travelling, éléments qui entrent un à un. */
const SCRIPT_VIDEO = `function video(b){if(!window.MediaRecorder){alert('Vidéo non prise en charge par ce navigateur. Essayez Chrome.');return}var svgs=[].slice.call(document.querySelectorAll('.visuel>svg')),texte=b.textContent;b.disabled=true;b.textContent='Préparation…';
Promise.all(svgs.map(function(s){var n=[];s.querySelectorAll('[data-l]').forEach(function(g){n.push(+g.getAttribute('data-l'))});n.sort(function(x,y){return x-y});return Promise.all(n.map(function(k){return image(s,k).then(function(m){return{k:k,m:m}})}))})).then(function(scenes){var W=720,H=900,c=document.createElement('canvas');c.width=W;c.height=H;var x=c.getContext('2d');var type=['video/mp4','video/webm;codecs=vp9','video/webm'].filter(function(t){return MediaRecorder.isTypeSupported(t)})[0];var r=new MediaRecorder(c.captureStream(30),{mimeType:type,videoBitsPerSecond:8000000}),parts=[],D=scenes.length>1?3800:9000,t0=null;r.ondataavailable=function(e){parts.push(e.data)};r.onstop=function(){var a=document.createElement('a');a.href=URL.createObjectURL(new Blob(parts,{type:type}));a.download='nayora.'+(type.indexOf('mp4')>0?'mp4':'webm');a.click();b.disabled=false;b.textContent=texte};
function doux(p){p=Math.max(0,Math.min(1,p));return 1-Math.pow(1-p,3)}
function scene(i,t){var l=scenes[i];l.forEach(function(e,j){if(e.k===0){var z=1+.09*(t/D);x.drawImage(e.m,W/2-W/2*z,H/2-H/2*z,W*z,H*z);return}var p=doux((t-250-j*230)/650);if(!p)return;x.save();x.globalAlpha=p;var v=+svgs[i].getAttribute('data-m'),dx=e.k>=5&&e.k<9?(1-p)*(v===1?90:-90):0,dy=e.k<5||e.k===9?(1-p)*46:0;if(v===2&&e.k<9){dx=0;dy=0;var q=1.16-.16*p;x.translate(W/2,H*.7);x.scale(q,q);x.translate(-W/2,-H*.7)}if(e.k===9){var s=p*(1+.018*Math.sin(t/260));x.translate(W/2,821);x.scale(s,s);x.translate(-W/2,-821)}x.drawImage(e.m,dx,dy,W,H);x.restore()})}
b.textContent='Enregistrement…';r.start();requestAnimationFrame(function f(n){if(t0===null)t0=n;var g=n-t0,i=Math.floor(g/D);if(i>=scenes.length){r.stop();return}var t=g-i*D;x.fillStyle='#000';x.fillRect(0,0,W,H);scene(i,t);if(i>0&&t<500){var q=doux(t/500);x.save();x.beginPath();x.rect(0,0,W*(1-q),H);x.clip();scene(i-1,D);x.restore()}requestAnimationFrame(f)})}).catch(function(){b.disabled=false;b.textContent='Vidéo impossible'})}`;

export const scriptsVisuel = (s: Style, urlPolicesPerso?: string) => `${scriptPolices(urlPolicesPerso ?? urlPolices(s))};${SCRIPT_PNG};${SCRIPT_PDF};${SCRIPT_VIDEO}`;
