// Voz y velocidad de Jarvis para Windows. Sin ajustes manuales.
(function(){
'use strict';
if(!window.chrome||!window.chrome.webview)return;
const CFG={finMs:550,maxMs:20000,esperaMs:8000,preMs:450,reposoMs:60000,modelos:['gemini-3.5-flash-lite','gemini-3.1-flash-lite']};

// ---------- Ajustes rapidos, aplicados solos ----------
function ajustar(){try{
cfg.silence=250;cfg.vmode='phone';cfg.len='1';cfg.speed='0';cfg.model=CFG.modelos[0];sv()}catch(e){}}
setTimeout(ajustar,3500);setTimeout(ajustar,9000);

// ---------- Cronometro visible ----------
let t0=0,marca;
function medir(t){if(!marca){marca=document.createElement('div');marca.style.cssText='position:fixed;right:8px;top:4px;z-index:99;font:11px monospace;color:#5b7a99;pointer-events:none';document.body.appendChild(marca)}marca.textContent=t}
const seg=a=>((performance.now()-a)/1000).toFixed(1)+' s';
setTimeout(()=>{const hablar=window.speak;if(!hablar)return;window.speak=function(t){if(t0){medir('respuesta: '+seg(t0));t0=0}return hablar.apply(this,arguments)}},7000);

// ---------- Microfono siempre listo ----------
let mic=null,activo=null,apagar=0;
async function abrirMic(){
clearTimeout(apagar);
if(mic)return mic;
const flujo=await navigator.mediaDevices.getUserMedia({audio:{autoGainControl:true,noiseSuppression:true,echoCancellation:true,channelCount:1}});
const ctx=new AudioContext(),nodo=ctx.createScriptProcessor(1024,1,1);
ctx.createMediaStreamSource(flujo).connect(nodo);nodo.connect(ctx.destination);
mic={flujo,ctx,nodo,pre:[],ruido:0.003};
nodo.onaudioprocess=ev=>{
const d=new Float32Array(ev.inputBuffer.getChannelData(0));let q=0;for(const v of d)q+=v*v;q=Math.sqrt(q/d.length);
const ms=d.length/ctx.sampleRate*1000;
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
async function transcribir(data){
const cuerpo=JSON.stringify({contents:[{role:'user',parts:[{inlineData:{mimeType:'audio/wav',data}},
{text:'Transcribe literalmente este audio en español (Perú). El asistente se llama Jarvis. Devuelve solo el texto. Si no hay palabras, devuelve VACIO.'}]}],
generationConfig:{temperature:0,maxOutputTokens:300,thinkingConfig:{thinkingLevel:'minimal'}}});
let fallo='No hay clave de Gemini';
for(const m of CFG.modelos)for(const k of claves()){
const c=new AbortController(),t=setTimeout(()=>c.abort(),CFG.esperaMs);
try{const r=await fetch('https://generativelanguage.googleapis.com/v1beta/models/'+m+':generateContent',{method:'POST',headers:{'x-goog-api-key':k,'content-type':'application/json'},body:cuerpo,signal:c.signal});
const j=await r.json();
if(r.ok)return (((j.candidates||[])[0]||{}).content||{parts:[]}).parts.map(p=>p.text||'').join('').trim();
fallo=r.status==429?'Se agotó la cuota de Gemini':'Gemini respondió '+r.status}
catch(e){fallo='Sin respuesta de Gemini'}finally{clearTimeout(t)}}
throw new Error(fallo)}

// ---------- Palabra "Jarvis" en escucha continua (reconocedor de Windows) ----------
let serie=0;const nativos={};
window.chrome.webview.addEventListener('message',e=>{const m=e.data,r=nativos[m.id];if(!r)return;
if(m.voz=='start')r.onstart&&r.onstart({});else if(m.voz=='result')r._dar(m.texto,m.final);
else if(m.voz=='error')r.onerror&&r.onerror({error:m.texto});else{delete nativos[m.id];r.onend&&r.onend({})}});
const nativo=o=>window.chrome.webview.postMessage(JSON.stringify(o));

// ---------- SpeechRecognition para la interfaz ----------
class Reconocedor{
start(){this._id=++serie;this._vivo=true;
if(this.continuous){nativos[this._id]=this;nativo({voz:'start',id:this._id})}else this._oir()}
_dar(texto,final){if(!this._vivo||(!final&&!this.interimResults))return;
const r=[{transcript:texto,confidence:0}];r.isFinal=final;this.onresult&&this.onresult({resultIndex:0,results:[r]})}
async _oir(){
try{const m=await abrirMic();if(!this._vivo)return reposo();
this._hz=m.ctx.sampleRate;this._trozos=m.pre.slice();this._voz=0;this._silencio=0;this._total=0;this._hablando=false;activo=this;
this.onstart&&this.onstart({})}
catch(e){this.onerror&&this.onerror({error:'audio-capture'});this._fin()}}
_audio(d,q,ms){
this._total+=ms;this._trozos.push(d);
const alto=q>Math.max(mic.ruido*(this._hablando?1.8:2.8),0.005);
if(alto){this._voz+=ms;this._silencio=0;if(this._voz>90)this._hablando=true;if(this._hablando)this._dar('',false)}
else if(this._hablando)this._silencio+=ms;
else{mic.ruido=mic.ruido*0.95+q*0.05;this._voz=0;while(this._trozos.length*ms>CFG.preMs)this._trozos.shift();if(this._total>9000)return this._fin()}
if(this._hablando&&(this._silencio>=CFG.finMs||this._total>=CFG.maxMs)){activo=null;mic.pre=[];this._enviar()}}
async _enviar(){
t0=performance.now();medir('procesando…');
const latido=setInterval(()=>this._dar('',false),150);
try{const x=(await transcribir(wav(this._trozos,this._hz))).replace(/^["“]|["”]$/g,'');
medir('te entendí en '+seg(t0));
if(x&&!/^VAC[IÍ]O\.?$/i.test(x))this._dar(x,true)}
catch(e){medir(e.message);this.onerror&&this.onerror({error:'network'})}
clearInterval(latido);this._fin()}
_fin(){if(!this._vivo)return;this._vivo=false;if(activo===this)activo=null;reposo();this.onend&&this.onend({})}
stop(){if(this.continuous)nativo({voz:'stop',id:this._id||0});else this._fin()}
abort(){if(this.continuous){delete nativos[this._id];this.stop()}this._vivo=false;if(activo===this)activo=null;reposo()}
}
window.SpeechRecognition=window.webkitSpeechRecognition=Reconocedor;
})();
