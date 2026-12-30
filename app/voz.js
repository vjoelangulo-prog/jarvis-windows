(function(){
if(!window.chrome||!window.chrome.webview)return;
let n=0;const vivos={};
chrome.webview.addEventListener('message',e=>{const m=e.data,r=vivos[m.id];if(!r)return;
if(m.voz=='start'){r.onstart&&r.onstart({})}else if(m.voz=='result'){r._dar(m.texto,m.final)}
else if(m.voz=='error'){r.onerror&&r.onerror({error:m.texto})}else{delete vivos[m.id];r.onend&&r.onend({})}});
function wav(tro,hz){let len=0,max=0;for(const t of tro){len+=t.length;for(const v of t)max=Math.max(max,Math.abs(v))}
const g=Math.min(20,0.9/(max||1)),paso=hz/16000,N=Math.floor(len/paso),all=new Float32Array(len);let o=0;for(const t of tro){all.set(t,o);o+=t.length}
const b=new DataView(new ArrayBuffer(44+N*2)),s=(p,x)=>[...x].forEach((c,i)=>b.setUint8(p+i,c.charCodeAt(0)));
s(0,'RIFF');b.setUint32(4,36+N*2,true);s(8,'WAVEfmt ');b.setUint32(16,16,true);b.setUint16(20,1,true);b.setUint16(22,1,true);b.setUint32(24,16000,true);b.setUint32(28,32000,true);b.setUint16(32,2,true);b.setUint16(34,16,true);s(36,'data');b.setUint32(40,N*2,true);
for(let i=0;i<N;i++)b.setInt16(44+i*2,Math.max(-1,Math.min(1,all[Math.floor(i*paso)]*g))*32767,true);
const u=new Uint8Array(b.buffer);let bin='';for(let i=0;i<u.length;i+=8192)bin+=String.fromCharCode.apply(null,u.subarray(i,i+8192));return btoa(bin)}
class Rec{
start(){this._id=++n;this._vivo=true;
if(this.continuous){vivos[n]=this;chrome.webview.postMessage(JSON.stringify({voz:'start',id:n}))}else this._oir()}
_dar(texto,final){if(!final&&!this.interimResults)return;const x=[{transcript:texto,confidence:0}];x.isFinal=final;this.onresult&&this.onresult({resultIndex:0,results:[x]})}
async _oir(){
try{this._s=await navigator.mediaDevices.getUserMedia({audio:{autoGainControl:true,noiseSuppression:true,echoCancellation:true}});
if(!this._vivo)return this._soltar();
this._c=new AudioContext();const src=this._c.createMediaStreamSource(this._s),p=this._c.createScriptProcessor(2048,1,1),ms=2048/this._c.sampleRate*1000;
let ruido=0.003,hablando=false,silencio=0,voz=0,total=0,tro=[];
p.onaudioprocess=ev=>{if(!this._vivo||!this._c)return;const d=new Float32Array(ev.inputBuffer.getChannelData(0));let q=0;for(const v of d)q+=v*v;q=Math.sqrt(q/d.length);total+=ms;
const alto=q>Math.max(ruido*2.5,0.006);tro.push(d);
if(alto){hablando=true;silencio=0;voz+=ms;this._dar('',false)}
else if(hablando)silencio+=ms;else{ruido=ruido*0.9+q*0.1;if(tro.length>8)tro.shift();if(total>8000)return this._fin()}
if(hablando&&(silencio>700||total>20000)){const hz=this._c.sampleRate,t=tro;this._soltar();if(voz<200)return this._fin();this._escribir(wav(t,hz))}};
src.connect(p);p.connect(this._c.destination);this.onstart&&this.onstart({})}
catch(e){this.onerror&&this.onerror({error:'audio-capture'});this._fin()}}
async _escribir(data){const vivo=setInterval(()=>this._vivo&&this._dar('',false),400);
try{const t=await window.call({contents:[{role:'user',parts:[{inlineData:{mimeType:'audio/wav',data}},{text:'Transcribe en español lo que dice el audio. Solo el texto. Si no hay palabras, responde VACIO.'}]}]});
const x=String(t||'').trim().replace(/^"|"$/g,'');if(this._vivo&&x&&!/^VAC[IÍ]O\.?$/i.test(x))this._dar(x,true)}
catch(e){this.onerror&&this.onerror({error:'network'})}clearInterval(vivo);this._fin()}
_soltar(){try{this._s.getTracks().forEach(t=>t.stop());this._c.close()}catch(e){}this._s=this._c=null}
_fin(){if(!this._vivo)return;this._vivo=false;this._soltar();this.onend&&this.onend({})}
stop(){if(this.continuous)chrome.webview.postMessage(JSON.stringify({voz:'stop',id:this._id||0}));else this._fin()}
abort(){delete vivos[this._id];if(this.continuous)this.stop();else{this._vivo=false;this._soltar()}}
}
window.SpeechRecognition=window.webkitSpeechRecognition=Rec;
})();
