/* Shared H5 background melody. Audio starts only after a user gesture. */
(function(){
let ctx=null,enabled=false,interval=null,step=0,active=new Set();
const notes=[261.63,329.63,392,0,329.63,293.66,261.63,0,220,261.63,329.63,0,293.66,261.63,196,0];
function getContext(){try{const C=window.AudioContext||window.webkitAudioContext;if(!C)return null;ctx??=new C();if(ctx.state==='suspended')ctx.resume().catch(()=>{});return ctx}catch(e){return null}}
function tick(){if(!enabled||document.hidden)return;const ac=getContext();if(!ac||ac.state!=='running')return;const hz=notes[step++%notes.length];if(!hz)return;try{const t=ac.currentTime+.02,o=ac.createOscillator(),g=ac.createGain();o.type='sine';o.frequency.value=hz;g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.022,t+.04);g.gain.exponentialRampToValueAtTime(.0001,t+.28);o.connect(g).connect(ac.destination);active.add(o);o.onended=()=>{active.delete(o);o.disconnect();g.disconnect()};o.start(t);o.stop(t+.3)}catch(e){}}
function update(){document.querySelectorAll('[data-hall-music]').forEach(b=>{b.textContent=enabled?'🎵 音乐：开':'🎵 音乐：关';b.setAttribute('aria-pressed',String(enabled))})}
function silence(){clearInterval(interval);interval=null;active.forEach(o=>{try{o.stop();o.disconnect()}catch(e){}});active.clear()}
function stop(){enabled=false;silence();update()}
function toggle(){if(enabled){stop();return}enabled=true;getContext();interval=setInterval(tick,360);tick();update()}
document.addEventListener('click',e=>{if(e.target.closest('[data-hall-music]'))toggle()});
document.addEventListener('pointerdown',()=>{if(enabled)getContext()},{passive:true});
window.HallMusic={stop,update,toggle,get enabled(){return enabled}};
document.addEventListener('visibilitychange',()=>{if(document.hidden)silence();else if(enabled){interval=setInterval(tick,360);tick()}});
window.addEventListener('pagehide',stop);
document.addEventListener('DOMContentLoaded',update);
})();
