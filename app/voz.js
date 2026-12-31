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
setTimeout(()=>{medir('voz v14 en vivo: di «Jarvis» o toca el micrófono');const b=document.createElement('button');b.textContent='▶ lo que oí';b.style.cssText='position:fixed;left:50%;transform:translateX(-50%);top:4px;z-index:99;font:11px monospace;background:#0a1626;color:#8ec5ff;border:1px solid #1d3550;padding:3px 6px';b.onclick=escuchar;document.body.appendChild(b)},4000);
function medir(t){if(!marca){marca=document.createElement('div');marca.style.cssText='position:fixed;left:50%;transform:translateX(-50%);top:30px;white-space:nowrap;z-index:99;font:11px monospace;color:#5b7a99;pointer-events:none';document.body.appendChild(marca)}marca.textContent=t}
const seg=a=>((performance.now()-a)/1000).toFixed(1)+' s';
setTimeout(()=>{const hablar=window.speak;if(!hablar)return;window.speak=function(t){if(t0){medir('respuesta: '+seg(t0));t0=0}return hablar.apply(this,arguments)}},7000);

// ---------- Microfono siempre listo ----------
let mic=null,activo=null,apagar=0,permiso=0;
for(const ev of ['pointerdown','click'])document.addEventListener(ev,e=>{if(e.isTrusted&&e.target.closest&&e.target.closest('#mic,#cmic,#core,#orb'))permiso=Date.now()},true);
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
start(){this._vivo=true;this._oir()}
_dar(texto,final){if(!this._vivo||(!final&&!this.interimResults))return;
const r=[{transcript:texto,confidence:0}];r.isFinal=final;this.onresult&&this.onresult({resultIndex:0,results:[r]})}
async _oir(){
if(sesion)return;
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
charlaHasta=/desactiv|ap[aá]gate|deja de escuchar/i.test(x)?0:Date.now()+CFG.charlaMs;permiso=Date.now();if(charlaHasta&&hayVivo())return conversar(x);t0=a;medir('te entendí en '+seg(a));this._dar(x,true)}catch(e){medir(e.message)}}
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
// ---------- Conversacion en vivo (Gemini Live) ----------
const VIVO={modelo:'models/gemini-3.8-live',silencioMs:120000};
let sesion=null,caidoHasta=0;
const PC=['abrir','cerrar','cambiar','volumen','subir','bajar','silencio','play','next','prev','buscar','tab','archivo'];
const b64=u=>{let s='';for(let i=0;i<u.length;i+=8192)s+=String.fromCharCode.apply(null,u.subarray(i,i+8192));return btoa(s)};
const estado=(c,t)=>{try{S(c,t)}catch(e){}};
const anotar=(q,t)=>{try{add(q,t)}catch(e){}};
async function herramienta(n,a){try{
if(n=='control_pc'){if(!PC.includes(a.accion))return 'accion no permitida';
const r=await fetch('http://localhost:8765/?a='+a.accion+'&n='+encodeURIComponent(a.valor||''),{headers:{'X-Token':localStorage.getItem('jpckey')||''}});
return r.ok?((await r.text())||'hecho'):'no se pudo ('+r.status+')'}
const hablar=window.speak;window.speak=()=>{};
try{await window.send(String(a.orden||''))}finally{window.speak=hablar}
const l=document.getElementById('log');return l&&l.lastElementChild?l.lastElementChild.textContent.slice(-600):'hecho'}
catch(e){return 'error: '+e.message}}
class Vivo{
constructor(primero){this.continuous=true;this.primero=primero;this.listo=false;this.cerrado=false;this.cola=[];this.fuentes=[];this.fin=0;this.yo='';this.el='';this.eco=0.6;this.niveles=[];this.previo=[];this.fuerte=0;this.mudo=false;this.corte=0;this.desde=0;this.simple=false;this.ultimo=Date.now()}
async abrir(){
const k=claves()[0];if(!k)return this.fallar('falta la clave de Gemini');
estado('thinking','CONECTANDO');medir('conectando en vivo…');
try{const m=await abrirMic();if(activo&&activo!==this)activo._fin();activo=this;this.hz=m.ctx.sampleRate;this.salida=new AudioContext({sampleRate:24000})}catch(e){return this.fallar('no pude abrir el micrófono')}
const ws=this.ws=new WebSocket('wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key='+k);
this.plazo=setTimeout(()=>this.fallar('no conectó'),6000);
ws.onopen=()=>ws.send(JSON.stringify({setup:{model:VIVO.modelo,generationConfig:{responseModalities:['AUDIO']},
inputAudioTranscription:{},outputAudioTranscription:{},
...(this.simple?{}:{realtimeInputConfig:{automaticActivityDetection:{startOfSpeechSensitivity:'START_SENSITIVITY_HIGH',endOfSpeechSensitivity:'END_SENSITIVITY_HIGH',prefixPaddingMs:60,silenceDurationMs:350}}}),
systemInstruction:{parts:[{text:'Eres JARVIS, mayordomo leal con humor seco. Habla siempre en español de Perú, llama señor al usuario y responde breve y natural. Usa las herramientas solo cuando el usuario lo pida claramente; ante ruido o dudas, no hagas nada. control_pc maneja su computadora (tab: nueva, cerrar, siguiente, anterior, recuperar). Para recordatorios, memoria, agenda, WhatsApp u otras funciones usa funcion_jarvis. No afirmes que hiciste algo si la herramienta no lo confirmó.'}]},
tools:[{functionDeclarations:[
{name:'control_pc',description:'Controla la computadora Windows',parameters:{type:'OBJECT',properties:{accion:{type:'STRING',enum:PC},valor:{type:'STRING'}},required:['accion']}},
{name:'funcion_jarvis',description:'Ejecuta una funcion de Jarvis a partir de la orden en español',parameters:{type:'OBJECT',properties:{orden:{type:'STRING'}},required:['orden']}}]}]}}));
ws.onmessage=async e=>this.recibir(JSON.parse(typeof e.data=='string'?e.data:await e.data.text()));
ws.onerror=()=>{};
ws.onclose=ev=>{if(this.ws!==ws)return;if(!this.cerrado){if(!this.listo&&!this.simple){this.simple=true;clearTimeout(this.plazo);clearInterval(this.reloj);try{this.salida.close()}catch(e){}return this.abrir()}if(!this.listo)this.fallar(ev.reason||'conexión rechazada');else this.cerrar(ev.reason||'sesión terminada')}};
this.reloj=setInterval(()=>{if(this.listo&&Date.now()-this.ultimo>VIVO.silencioMs&&!this.fuentes.length)this.cerrar('en reposo: di «Jarvis»')},3000)}
_reiniciar(){}
_fin(){this.cerrar()}
_audio(d,q){if(!this.listo||this.cerrado||this.ws.readyState!==1)return;
const t=this.salida.currentTime,suena=this.fuentes.length&&t<this.fin+0.15;
if(suena&&t>this.corte){
const fuera=this.niveles.reduce((m,x)=>t>=x.i-0.05&&t<=x.f+0.25?Math.max(m,x.n):m,0.02),razon=q/fuera;
const aprende=t-this.desde<0.35,umbral=Math.max(0.012,fuera*this.eco*1.8);
if(aprende)this.eco=Math.min(2,Math.max(this.eco*0.9,razon));
this.fuerte=!aprende&&q>umbral?this.fuerte+1:0;
if(!aprende&&q<=umbral)this.eco=Math.max(0.02,this.eco*0.97+razon*0.03);
this.previo.push(d);if(this.previo.length>8)this.previo.shift();
if(this.fuerte<3)return this.enviarAudio(new Float32Array(d.length));
this.callar();this.mudo=true;this.corte=t+1.5;medir('te escucho');
const antes=this.previo;this.previo=[];for(const x of antes)this.enviarAudio(x);return}
this.fuerte=0;this.previo=[];this.enviarAudio(d)}
enviarAudio(d){
const todo=d;
const paso=this.hz/16000,n=Math.floor(todo.length/paso),v=new DataView(new ArrayBuffer(n*2));
for(let i=0;i<n;i++){const a=Math.floor(i*paso),z=Math.max(a+1,Math.floor((i+1)*paso));let s=0;for(let j=a;j<z;j++)s+=todo[j];v.setInt16(i*2,Math.max(-1,Math.min(1,s/(z-a)))*32767,true)}
this.ws.send(JSON.stringify({realtimeInput:{audio:{data:b64(new Uint8Array(v.buffer)),mimeType:'audio/pcm;rate=16000'}}}))}
recibir(m){
if(m.setupComplete){clearTimeout(this.plazo);this.listo=true;this.ultimo=Date.now();estado('listening','EN VIVO');medir('en vivo: habla');
if(this.primero)this.ws.send(JSON.stringify({realtimeInput:{text:this.primero}}));return}
if(m.toolCall){for(const f of m.toolCall.functionCalls||[])herramienta(f.name,f.args||{}).then(res=>{if(!this.cerrado)this.ws.send(JSON.stringify({toolResponse:{functionResponses:[{id:f.id,name:f.name,response:{result:res}}]}}))});return}
const c=m.serverContent;if(!c)return;
if(c.interrupted){this.callar();this.mudo=false}
if(c.inputTranscription){this.yo+=c.inputTranscription.text||'';this.ultimo=Date.now();if(/desactiv|ap[aá]gate|deja de escuchar/i.test(this.yo)){anotar('u',this.yo);this.yo='';return this.cerrar('manos libres en pausa')}}
if(c.outputTranscription){this.el+=c.outputTranscription.text||''}
for(const p of (c.modelTurn&&c.modelTurn.parts)||[])if(p.inlineData&&!this.mudo)this.sonar(p.inlineData.data);
if(c.turnComplete){this.mudo=false;if(this.yo.trim())anotar('u',this.yo.trim());if(this.el.trim())anotar('j',this.el.trim());this.yo=this.el='';this.ultimo=Date.now()}}
sonar(data){const s=atob(data),n=s.length>>1,buf=this.salida.createBuffer(1,n,24000),c=buf.getChannelData(0);
for(let i=0;i<n;i++){let v=s.charCodeAt(i*2)|(s.charCodeAt(i*2+1)<<8);c[i]=(v>32767?v-65536:v)/32768}
const f=this.salida.createBufferSource();f.buffer=buf;f.connect(this.salida.destination);
if(!this.fuentes.length){this.desde=this.salida.currentTime;this.niveles=[]}
this.fin=Math.max(this.fin,this.salida.currentTime+0.02);f.start(this.fin);
let e=0;for(let i=0;i<n;i++)e+=c[i]*c[i];this.niveles.push({i:this.fin,f:this.fin+buf.duration,n:Math.sqrt(e/(n||1))});if(this.niveles.length>200)this.niveles.shift();
this.fin+=buf.duration;
this.fuentes.push(f);f.onended=()=>{this.fuentes=this.fuentes.filter(x=>x!==f);this.ultimo=Date.now()}}
callar(){for(const f of this.fuentes)try{f.stop()}catch(e){}this.fuentes=[];this.fin=0}
cerrar(motivo){if(this.cerrado)return;this.cerrado=true;clearTimeout(this.plazo);clearInterval(this.reloj);this.callar();
try{this.ws&&this.ws.close()}catch(e){}try{this.salida&&this.salida.close()}catch(e){}
if(activo===this)activo=null;if(sesion===this)sesion=null;reposo();estado('','TOCA PARA HABLAR');if(motivo)medir(motivo)}
fallar(motivo){caidoHasta=Date.now()+300000;const p=this.primero;this.cerrar('en vivo no disponible: '+motivo);
if(p){charlaHasta=Date.now()+CFG.charlaMs;permiso=Date.now();try{window.send(p)}catch(e){}}}
}
const hayVivo=()=>Date.now()>caidoHasta&&claves().length>0;
function enganchar(){const antes=window.listen;if(!antes||antes.vivo)return;const f=function(){if(sesion)return;if(hayVivo())return conversar();return antes.apply(this,arguments)};f.vivo=true;window.listen=f}
setTimeout(enganchar,3500);setTimeout(enganchar,8000);
function conversar(primero){if(sesion)return;sesion=new Vivo(primero);sesion.abrir()}
// mismo microfono de siempre
document.addEventListener('click',e=>{if(!e.isTrusted||!e.target.closest||!e.target.closest('#mic,#cmic,#core,#orb'))return;
if(!sesion&&!hayVivo())return;e.stopImmediatePropagation();e.preventDefault();
if(sesion)sesion.cerrar('conversación cerrada');else conversar()},true);
window.SpeechRecognition=window.webkitSpeechRecognition=Reconocedor;
})();
