(function(){
if(!window.chrome||!window.chrome.webview)return;
let n=0;const vivos={};
class Rec{
start(){this._id=++n;vivos[n]=this;chrome.webview.postMessage(JSON.stringify({voz:'start',id:n}))}
stop(){chrome.webview.postMessage(JSON.stringify({voz:'stop',id:this._id||0}))}
abort(){delete vivos[this._id];this.stop()}
}
chrome.webview.addEventListener('message',e=>{const m=e.data,r=vivos[m.id];if(!r)return;
if(m.voz=='start'){r.onstart&&r.onstart({})}
else if(m.voz=='result'){if(!m.final&&!r.interimResults)return;const x=[{transcript:m.texto,confidence:0}];x.isFinal=m.final;r.onresult&&r.onresult({resultIndex:0,results:[x]});if(m.final&&!r.continuous)r.stop()}
else if(m.voz=='error'){r.onerror&&r.onerror({error:m.texto})}
else{delete vivos[m.id];r.onend&&r.onend({})}});
window.SpeechRecognition=window.webkitSpeechRecognition=Rec;
})();
