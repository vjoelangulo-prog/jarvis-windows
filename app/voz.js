// Voz y velocidad de Jarvis para Windows. Sin ajustes manuales.
(function(){
'use strict';
if(!window.chrome||!window.chrome.webview)return;
const CFG={finMs:650,maxMs:20000,esperaMs:8000,preMs:1200,reposoMs:60000,modelos:['gemini-3.5-flash-lite','gemini-3.1-flash-lite'],oido:['gemini-3.8-flash','gemini-3.5-flash-lite','gemini-3.1-flash-lite'],adelantoMs:300,charlaMs:45000};

// ---------- Ajustes rapidos, aplicados solos ----------
function ajustar(){try{
if(!localStorage.jv10){localStorage.jv10='1';cfg.hf='1';sv()}
const v={silence:250,vmode:'phone',len:'1',speed:'0',model:CFG.modelos[0]};let cambio=false;for(const k in v)if(cfg[k]!==v[k]){cfg[k]=v[k];cambio=true}if(cambio)sv()}catch(e){}}
setTimeout(ajustar,3500);setInterval(ajustar,10000);

// ---------- Cronometro visible ----------
let t0=0,marca;
let ultimo='';function escuchar(){if(ultimo)new Audio('data:audio/wav;base64,'+ultimo).play()}
setTimeout(()=>{medir('voz v11: di «Jarvis» o toca el micrófono');const b=document.createElement('button');b.textContent='▶ lo que oí';b.style.cssText='position:fixed;left:50%;transform:translateX(-50%);top:4px;z-index:99;font:11px monospace;background:#0a1626;color:#8ec5ff;border:1px solid #1d3550;padding:3px 6px';b.onclick=escuchar;document.body.appendChild(b)},4000);
function medir(t){if(!marca){marca=document.createElement('div');marca.style.cssText='position:fixed;left:50%;transform:translateX(-50%);top:30px;white-space:nowrap;z-index:99;font:11px monospace;color:#5b7a99;pointer-events:none';document.body.appendChild(marca)}marca.textContent=t}
const seg=a=>((performance.now()-a)/1000).toFixed(1)+' s';
setTimeout(()=>{const hablar=window.speak;if(!hablar)return;window.speak=function(t){if(t0){medir('respuesta: '+seg(t0));t0=0}return hablar.apply(this,arguments)}},7000);

// ---------- Microfono siempre listo ----------
let mic=null,activo=null,apagar=0,permiso=0;
for(const ev of ['pointerdown','click'])document.addEventListener(ev,e=>{if(e.isTrusted&&e.target.closest&&e.target.closest('#mic,#cmic,#orb'))permiso=Date.now()},true);
async function abrirMic(){
clearTimeout(apagar);
if(mic)return mic;
const flujo=await navigator.mediaDevices.getUserMedia({audio:{autoGainControl:true,noiseSuppression:true,echoCancellation:true,channelCount:1}});
const ctx=new AudioContext(),nodo=ctx.createScriptProcessor(1024,1,1);
const filtro=ctx.createBiquadFilter();filtro.type='highpass';filtro.frequency.value=85;
ctx.createMediaStreamSource(flujo).connect(filtro);filtro.connect(nodo);nodo.connect(ctx.destination);
mic={flujo,ctx,nodo,pre:[],ruido:0.003};
nodo.onaudioprocess=ev=>{
const d=new Float32Array(ev.inputBuffer.getChannelData(0));let q=0;for(const v of d)q+=v*v;q=Math.sqrt(q/d.length);
const ms=d.length/ctx.sampleRate*1000;
if(window.speechSynthesis&&speechSynthesis.speaking){mic.pre=[];if(activo)activo._reiniciar([]);return}
if(activo)activo._audio(d,q,ms);
else{mic.pre.push(d);while(mic.pre.length*ms>CFG.preMs)mic.pre.shift()}
};
return mic}
function reposo(){clearTimeout(apagar);apagar=setTimeout(()=>{if(activo||!mic)return;try{mic.flujo.getTracks().forEach(t=>t.stop());mic.ctx.close()}catch(e){}mic=null},CFG.reposoMs)}

// ---------- Audio WAV 16 kHz, con volumen nivelado ----------
function wav(trozos,hz){
let len=0,max=0;for(const t of trozos){len+=t.length;for(const v of t)max=Math.max(max,Math.abs(v))}
const todo=new Float32Array(len);let o=0;for(const t of trozos){todo.set(t,o);o+=t.length}
const paso=hz/16000,n=Math.floor(len/paso),g=Math.min(25,0.9/(max||1));
const b=new DataView(new ArrayBuffer(44+n*2)),txt=(p,s)=>{for(let i=0;i<s.length;i++)b.setUint8(p+i,s.charCodeAt(i))};
txt(0,'RIFF');b.setUint32(4,36+n*2,true);txt(8,'WAVEfmt ');b.setUint32(16,16,true);b.setUint16(20,1,true);b.setUint16(22,1,true);
b.setUint32(24,16000,true);b.setUint32(28,32000,true);b.setUint16(32,2,true);b.setUint16(34,16,true);txt(36,'data');b.setUint32(40,n*2,true);
for(let i=0;i<n;i++){const a=Math.floor(i*paso),z=Math.max(a+1,Math.floor((i+1)*paso));let s=0;for(let j=a;j<z;j++)s+=todo[j];
b.setInt16(44+i*2,Math.max(-1,Math.min(1,s/(z-a)*g))*32767,true)}
const u=new Uint8Array(b.buffer);let bin='';for(let i=0;i<u.length;i+=8192)bin+=String.fromCharCode.apply(null,u.subarray(i,i+8192));
return btoa(bin)}

// ---------- Transcripcion directa y rapida ----------
function claves(){let l=[];try{l=(JSON.parse(localStorage.jkeys)||[]).map(x=>x.k)}catch(e){}
const i=+localStorage.jkeyi||0;l=l.slice(i).concat(l.slice(0,i));if(!l.length&&localStorage.jkey)l=[localStorage.jkey];return l}
const agotado={};
const DESPIERTA=/\b(jarvis|yarvis|harvis|jarbis|yervis|charvis|jarvi|garvis|jarves|yarbis)\b/i;
let charlaHasta=0;
async function transcribir(data){
const cuerpo=JSON.stringify({contents:[{role:'user',parts:[{inlineData:{mimeType:'audio/wav',data}},
{text:'Transcribe literalmente este audio en español (Perú).  Devuelve solo el texto. No inventes ni completes palabras: si es ruido, música o no se entiende con claridad, devuelve VACIO. Si no hay palabras, devuelve VACIO.'}]}],
generationConfig:{temperature:0,maxOutputTokens:300,thinkingConfig:{thinkingLevel:'minimal'}}});
let fallo='No hay clave de Gemini';
const libres=CFG.oido.filter(m=>!(agotado[m]>Date.now()));
for(const m of libres.length?libres:CFG.oido){let sin=0;const ks=claves();for(const k of ks){
const c=new AbortController(),t=setTimeout(()=>c.abort(),CFG.esperaMs);
try{const r=await fetch('https://generativelanguage.googleapis.com/v1beta/models/'+m+':generateContent',{method:'POST',headers:{'x-goog-api-key':k,'content-type':'application/json'},body:cuerpo,signal:c.signal});
const j=await r.json();
if(r.ok)return (((j.candidates||[])[0]||{}).content||{parts:[]}).parts.map(p=>p.text||'').join('').trim();
if(r.status==429&&++sin==ks.length)agotado[m]=Date.now()+3600000;
fallo=r.status==429?'Se agotó la cuota de Gemini':'Gemini respondió '+r.status}
catch(e){fallo='Sin respuesta de Gemini'}finally{clearTimeout(t)}}}
throw new Error(fallo)}

// ---------- Limite para no gastar la cuota con ruidos ----------
let envios=[];function permitido(){const a=Date.now();envios=envios.filter(x=>a-x<60000);if(envios.length>=10)return false;envios.push(a);return true}

// ---------- SpeechRecognition para la interfaz ----------
class Reconocedor{
start(){if(!this.continuous&&Date.now()-permiso>20000&&Date.now()>charlaHasta)return;this._vivo=true;this._oir()}
_dar(texto,final){if(!this._vivo||(!final&&!this.interimResults))return;
const r=[{transcript:texto,confidence:0}];r.isFinal=final;this.onresult&&this.onresult({resultIndex:0,results:[r]})}
async _oir(){
try{const m=await abrirMic();if(!this._vivo)return reposo();
if(activo&&activo!==this)activo._fin();
this._hz=m.ctx.sampleRate;this._reiniciar(m.pre.slice());activo=this;
this.onstart&&this.onstart({})}
catch(e){this.onerror&&this.onerror({error:'audio-capture'});this._fin()}}
_reiniciar(pre){this._adelanto=null;this._trozos=pre;this._voz=0;this._silencio=0;this._total=0;this._hablando=false;this._pico=0}
_audio(d,q,ms){
this._total+=ms;this._trozos.push(d);
const alto=q>Math.max(mic.ruido*(this._hablando?1.5:2.4),this._hablando?0.0025:0.0042);
if(q>this._pico)this._pico=q;
if(alto){this._adelanto=null;this._voz+=ms;this._silencio=0;if(this._voz>140)this._hablando=true;if(this._hablando&&!this.continuous)this._dar('',false)}
else if(this._hablando)this._silencio+=ms;
else{mic.ruido=mic.ruido*0.95+q*0.05;this._voz=Math.max(0,this._voz-ms*0.4);while(this._trozos.length*ms>CFG.preMs)this._trozos.shift();if(!this.continuous&&this._total>9000)return this._fin()}
const sirve=()=>!this.continuous||(this._voz>=350&&this._pico>=0.006);
if(this._hablando&&!this._adelanto&&this._silencio>=CFG.adelantoMs&&sirve()&&(!this.continuous||permitido())){
this._adelanto=transcribir(ultimo=wav(this._trozos,this._hz));this._adelanto.catch(()=>{})}
if(this._hablando&&(this._silencio>=CFG.finMs||this._total>=CFG.maxMs)){const p=this._adelanto,t=this._trozos,vale=sirve();
if(this.continuous){this._reiniciar([]);if(p)this._continuo(p);else if(vale&&permitido())this._continuo(transcribir(ultimo=wav(t,this._hz)))}
else{activo=null;mic.pre=[];this._enviar(p)}}}
async _continuo(p){const a=performance.now();try{const x=await p;if(!x||/^VAC[IÍ]O\.?$/i.test(x))return;
const llamado=DESPIERTA.test(x);if(!llamado&&Date.now()>charlaHasta){medir('oí: '+x.slice(0,60)+' (sin «Jarvis», ignorado)');return}
charlaHasta=/desactiv|ap[aá]gate|deja de escuchar/i.test(x)?0:Date.now()+CFG.charlaMs;permiso=Date.now();t0=a;medir('te entendí en '+seg(a));this._dar(x,true)}catch(e){medir(e.message)}}
async _enviar(adelanto){
t0=performance.now();medir('procesando…');
const latido=setInterval(()=>this._dar('',false),150);
try{const x=(await (adelanto||transcribir(ultimo=wav(this._trozos,this._hz)))).replace(/^["“]|["”]$/g,'');
medir('te entendí en '+seg(t0));
if(x&&!/^VAC[IÍ]O\.?$/i.test(x)){permiso=0;if(charlaHasta>Date.now())charlaHasta=Date.now()+CFG.charlaMs;this._dar(x,true)}else medir('no te entendí, repite')}
catch(e){medir(e.message);this.onerror&&this.onerror({error:'network'})}
clearInterval(latido);this._fin()}
_fin(){if(!this._vivo)return;this._vivo=false;if(activo===this)activo=null;reposo();this.onend&&this.onend({})}
stop(){this._fin()}
abort(){this._vivo=false;if(activo===this)activo=null;reposo()}
}
window.SpeechRecognition=window.webkitSpeechRecognition=Reconocedor;
})();
