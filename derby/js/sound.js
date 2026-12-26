// Crowd and bat, made in the browser
let ac=null,noise,cheer;
export const sound={
  muted:false,
  start(){if(this.muted||ac)return;try{ac=new AudioContext();const n=ac.sampleRate*2;noise=ac.createBuffer(1,n,ac.sampleRate);const d=noise.getChannelData(0);let l=0;for(let i=0;i<n;i++){l=.97*l+.03*(Math.random()*2-1);d[i]=l*4+(Math.random()*2-1)*.15}
    const s=ac.createBufferSource(),f=ac.createBiquadFilter();s.buffer=noise;s.loop=true;f.type='bandpass';f.frequency.value=900;f.Q.value=.5;cheer=ac.createGain();cheer.gain.value=.03;s.connect(f).connect(cheer).connect(ac.destination);s.start()}catch{ac=null}},
  stop(){ac?.close();ac=null},
  pause(p){if(ac)p?ac.suspend():ac.resume()},
  roar(v){if(!ac)return;const t=ac.currentTime,q=cheer.gain;q.cancelScheduledValues(t);q.setTargetAtTime(.03+v*.3,t,.12);q.setTargetAtTime(.03,t+.5+v*1.6,.6)},
  burst(gain,time,high,after=0){if(!ac)return;const t=ac.currentTime+after,s=ac.createBufferSource(),f=ac.createBiquadFilter(),q=ac.createGain();s.buffer=noise;f.type=high?'highpass':'lowpass';f.frequency.value=high?1200:220;q.gain.setValueAtTime(gain,t);q.gain.exponentialRampToValueAtTime(.001,t+time);s.connect(f).connect(q).connect(ac.destination);s.start(t);s.stop(t+time+.02)},
  crack(ev){if(!ac)return;const t=ac.currentTime,o=ac.createOscillator(),h=ac.createGain(),v=Math.min(1,Math.max(.2,(ev-60)/50));this.burst(v,.09,true);o.frequency.setValueAtTime(900,t);o.frequency.exponentialRampToValueAtTime(260,t+.06);h.gain.setValueAtTime(v*.5,t);h.gain.exponentialRampToValueAtTime(.001,t+.1);o.connect(h).connect(ac.destination);o.start(t);o.stop(t+.11)},
};
