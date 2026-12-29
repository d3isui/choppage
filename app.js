(()=>{'use strict';
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const SR=44100,HEX='0123456789ABCDEF',NOTES=['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
const rng=a=>()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),mtof=m=>440*Math.pow(2,(m-69)/12),rnd24=()=>Math.floor(Math.random()*0xFFFFFF);
const LIB=window.LIB||{banks:[],S:{}},SM=id=>LIB.S[id];

/* ================= sample library ================= */
const bankP={},smpP={},SMP={},LOOPD={},LOOPS={};let decCtx=null;
function loadBank(i){return bankP[i]||(bankP[i]=fetch('s/'+LIB.banks[i]+'.mp3').then(r=>{if(!r.ok)throw new Error('bank');return r.arrayBuffer()}).catch(e=>{delete bankP[i];throw e}))}
function decodeAB(ab){if(!decCtx){const OC=window.OfflineAudioContext||window.webkitOfflineAudioContext;decCtx=new OC(1,2,SR)}return new Promise((res,rej)=>decCtx.decodeAudioData(ab,res,rej))}
function loadS(id){
  if(smpP[id])return smpP[id];const m=SM(id);if(!m)return Promise.reject(new Error('no sample '+id));
  return smpP[id]=loadBank(m[0]).then(ab=>decodeAB(ab.slice(m[1],m[1]+m[2]))).then(au=>{
    let d=au.getChannelData(0);const want=Math.round(m[5]*SR),extra=d.length-want;
    if(extra>300)d=d.subarray(Math.min(1105,extra));if(d.length>want)d=d.subarray(0,want);
    SMP[id]=Float32Array.from(d);return SMP[id]}).catch(e=>{delete smpP[id];throw e});
}
const need=ids=>Promise.all([...new Set(ids.filter(Boolean))].filter(i=>SM(i)).map(loadS));
function prepLoop(id,atmo){
  if(LOOPD[id]||!SMP[id])return;const d=Float32Array.from(SMP[id]),n=d.length,ls=Math.floor((atmo?.3:.9)*SR),le=n-Math.floor(.33*SR),xf=Math.floor(.22*SR);
  if(le-ls<xf*2+2000)return;
  for(let i=0;i<xf;i++){const w=i/xf*Math.PI/2;d[le-xf+i]=d[le-xf+i]*Math.cos(w)+d[ls-xf+i]*Math.sin(w)}
  LOOPD[id]=d;LOOPS[id]=[ls/SR,le/SR];
}
const INSTZ={};for(const id in LIB.S){const m=LIB.S[id];if(m[7])(INSTZ[m[7]]=INSTZ[m[7]]||[]).push({id,n:m[6]})}
INSTZ.brass=[...(INSTZ.trombone||[]),...(INSTZ.trumpet||[])];
const zone=(inst,midi)=>{const z=INSTZ[inst]||[];let b=z[0];for(const x of z)if(Math.abs(x.n-midi)<Math.abs(b.n-midi))b=x;return b};
const zids=inst=>(INSTZ[inst]||[]).map(z=>z.id);

/* ================= break synthesis ================= */
function biquad(b,type,fc,q,sr){
  const w=2*Math.PI*fc/sr,c=Math.cos(w),al=Math.sin(w)/(2*q),a0=1+al;let b0,b1,b2;
  if(type==='lp'){b0=(1-c)/2;b1=1-c;b2=b0}else if(type==='hp'){b0=(1+c)/2;b1=-(1+c);b2=b0}else{b0=al;b1=0;b2=-al}
  b0/=a0;b1/=a0;b2/=a0;const a1=-2*c/a0,a2=(1-al)/a0;let x1=0,x2=0,y1=0,y2=0;
  for(let i=0;i<b.length;i++){const x=b[i],y=b0*x+b1*x1+b2*x2-a1*y1-a2*y2;x2=x1;x1=x;y2=y1;y1=y;b[i]=y}
  return b;
}
function hitKick(o,r){const n=Math.floor(SR*.3),b=new Float32Array(n);let ph=0;
  for(let i=0;i<n;i++){const t=i/SR,f=o.f+o.sweep*Math.exp(-t/.018)+28*Math.exp(-t/.08);ph+=2*Math.PI*f/SR;b[i]=Math.sin(ph)*Math.exp(-t/o.dec)}
  const cl=Math.floor(SR*.004);for(let i=0;i<cl;i++)b[i]+=(r()*2-1)*o.click*(1-i/cl);for(let i=0;i<n;i++)b[i]=Math.tanh(b[i]*1.8);return b}
function hitSnare(o,r){const n=Math.floor(SR*.34),nz=new Float32Array(n),b=new Float32Array(n);for(let i=0;i<n;i++)nz[i]=r()*2-1;
  biquad(nz,'hp',1300*o.tune,.8,SR);biquad(nz,'lp',9500,.7,SR);let p1=0,p2=0;
  for(let i=0;i<n;i++){const t=i/SR;p1+=2*Math.PI*185*o.tune*(1+.6*Math.exp(-t/.01))/SR;p2+=2*Math.PI*331*o.tune/SR;
    const body=(Math.sin(p1)*Math.exp(-t/.055)+.45*Math.sin(p2)*Math.exp(-t/.03))*o.body;
    b[i]=Math.tanh((body+nz[i]*(Math.exp(-t/o.dec)+.12*Math.exp(-t/.2))*o.snap)*1.6)}return b}
function hitHat(o,r){const n=Math.floor(SR*(o.dec*6+.02)),b=new Float32Array(n),fr=[205.3,304.4,369.6,522.7,540,800].map(f=>f*o.tone*4.1),ph=[0,0,0,0,0,0];
  for(let i=0;i<n;i++){let m=0;for(let k=0;k<6;k++){ph[k]+=fr[k]/SR;m+=(ph[k]%1)<.5?1:-1}b[i]=m/6*o.metal+(r()*2-1)*(1-o.metal)}
  biquad(b,'hp',o.hp||7000,.8,SR);for(let i=0;i<n;i++)b[i]*=Math.exp(-(i/SR)/o.dec);return b}
function hitShake(r){const n=Math.floor(SR*.09),b=new Float32Array(n);for(let i=0;i<n;i++)b[i]=r()*2-1;biquad(b,'bp',6800,1.2,SR);
  for(let i=0;i<n;i++){const t=i/SR;b[i]*=Math.min(1,t/.004)*Math.exp(-t/.022)*2}return b}
function hitPerc(f){const n=Math.floor(SR*.2),b=new Float32Array(n);let ph=0;
  for(let i=0;i<n;i++){const t=i/SR;ph+=2*Math.PI*f*(1+.25*Math.exp(-t/.012))/SR;b[i]=Math.sin(ph)*Math.exp(-t/.06)}return b}
function repitch(b,semi){if(!b||!semi)return b;const k=Math.pow(2,semi/12),n=Math.floor(b.length/k),o=new Float32Array(n);
  for(let i=0;i<n;i++){const x=i*k,j=Math.floor(x),f=x-j;o[i]=b[j]*(1-f)+(b[j+1]||0)*f}return o}
const SYN={
  A:{name:'SYNTH ROLLER',groove:'amen',top:0,tone:'crunch',kick:{f:52,sweep:140,dec:.1,click:.5},snare:{tune:1.12,dec:.085,snap:1,body:.8},hat:{tone:1,metal:.5}},
  B:{name:'SYNTH FUNKY',groove:'think',top:0,tone:'crunch',kick:{f:60,sweep:110,dec:.08,click:.4},snare:{tune:1.32,dec:.07,snap:1.1,body:.6},hat:{tone:1.1,metal:.4}},
  C:{name:'SYNTH STEPPA',groove:'step',top:0,tone:'tight',kick:{f:46,sweep:170,dec:.14,click:.7},snare:{tune:1,dec:.11,snap:1.15,body:1},hat:{tone:1.2,metal:.6}},
  D:{name:'SYNTH BONGO',groove:'bongo',top:0,tone:'roomy',kick:{f:55,sweep:120,dec:.09,click:.45},snare:{tune:1.2,dec:.08,snap:1,body:.7},hat:{tone:.9,metal:.45}}
};
const GROOVES={
  amen:{k:[[0,1],[2,.85],[10,.95],[11,.75]],s:[[4,1],[12,1]],g:[[7,.4],[9,.45],[15,.38]],top:['r-r-r-r-r-r-r-r-','r-r-r-r-r-r-r-o-','x-x-x-x-x-x-x-x-']},
  think:{k:[[0,1],[7,.6],[10,.9]],s:[[4,1],[12,1]],g:[[6,.3],[9,.35],[14,.45],[15,.3]],top:['ssssssssssssssss','xxxxxxxxxxxxxxxx','x-xxx-xxx-xxx-xx']},
  step:{k:[[0,1],[10,1]],s:[[4,1],[12,1]],g:[[7,.2],[15,.25]],top:['xxxxxxoxxxxxxxox','x-x-x-o-x-x-x-o-','r-rrr-rrr-rrr-rr']},
  bongo:{k:[[0,1],[6,.7],[8,.85]],s:[[4,1],[12,1]],g:[[11,.4],[15,.35]],top:['x-x-x-x-x-x-x-x-','r-r-r-r-r-r-r-r-'],perc:1},
  funky:{k:[[0,1],[3,.7],[8,.8],[10,.9]],s:[[4,1],[12,1]],g:[[7,.35],[9,.3],[13,.3],[15,.4]],top:['x-x-x-o-x-x-x-x-','r-r-r-r-r-r-r-r-','xxxxxxxxxxxxxxxx']},
  hot:{k:[[0,1],[2,.7],[7,.8],[10,.9]],s:[[4,1],[12,1]],g:[[9,.35],[14,.4],[15,.3]],top:['xxxxxxxxxxxxxxxx','x-x-x-x-x-x-x-o-']},
  roll:{k:[[0,1],[10,.95]],s:[[4,1],[12,1],[14,.6]],g:[[3,.3],[7,.35],[9,.4],[11,.3],[15,.35]],top:['r-r-r-r-r-r-r-r-','x-x-x-x-x-x-x-x-']},
  skip:{k:[[0,1],[6,.85],[10,.9]],s:[[4,1],[12,1]],g:[[7,.3],[15,.3]],top:['x-xxx-x-x-xxx-xo','xxxxxxxxxxxxxxxx','s-sss-s-s-sss-ss']}
};
const TONES={clean:{drive:1.2,bits:16,room:.25,hiss:.001,hold:1},crunch:{drive:1.7,bits:12,room:.5,hiss:.004,hold:1},sp12:{drive:1.6,bits:11,room:.3,hiss:.005,hold:2},
  roomy:{drive:1.4,bits:14,room:1,hiss:.003,hold:1},tape:{drive:2.2,bits:14,room:.6,hiss:.007,hold:1,lp:9000},tight:{drive:1.5,bits:16,room:.1,hiss:.001,hold:1,hp:55}};
const EK='bd_808 bd_ada bd_boom bd_fat bd_gas bd_haus bd_jazz bd_klub bd_mehackit bd_pure bd_sone bd_tek bd_zome bd_zum elec_hollow_kick elec_soft_kick'.split(' ');
const ES='sn_dolf sn_dub sn_generic sn_zome elec_snare elec_hi_snare elec_lo_snare elec_mid_snare elec_filt_snare vc_clap1 vc_clap2'.split(' ');
const EC='hat_bdu hat_cab hat_gem hat_gnu hat_hier hat_mess hat_raw hat_sci hat_snap hat_star hat_tap hat_yosh hat_zap hat_zild'.split(' ');
const EO='hat_cats hat_gump hat_noiz hat_psych hat_zan elec_cymbal'.split(' ');
const AK=p=>({K:[p+'kick',p+'kick2'],S:[p+'sn',p+'sn2',p+'rim'],G:[p+'sng',p+'xst'],C:[p+'chh',p+'chh2',p+'phh'],O:[p+'ohh',p+'hhh'],D:[p+'ride',p+'bell']});
const KITS={
  vo:{name:'JAZZ KIT',...AK('vo_')},vl:{name:'LO-FI KIT',...AK('vl_')},
  sp:{name:'GARAGE',K:['drum_heavy_kick','drum_bass_hard','drum_bass_soft'],S:['drum_snare_hard'],G:['drum_snare_soft'],C:['drum_cymbal_closed','drum_cymbal_pedal'],O:['drum_cymbal_open'],D:['drum_cymbal_soft']},
  vc:{name:'STUDIO',K:['vc_cajon_b','drum_heavy_kick','vo_kick'],S:['vc_sn','vc_sn2','vc_cajon_s'],G:['vc_sng','vc_stick'],C:['vc_chh','vc_chh2','vc_phh'],O:['vc_ohh','vc_lhh'],D:['ride_tri','ride_via']},
  el:{name:'MACHINE',K:EK,S:ES,G:['elec_hi_snare','perc_snap','perc_snap2','vc_clapsolo','elec_tick'],C:EC,O:EO,D:['ride_tri','ride_via']},
  hy:{name:'HYBRID',K:EK,S:['vo_sn','vo_rim','vc_sn','vl_sn','drum_snare_hard'],G:['vo_sng','vc_sng','vl_sng'],C:EC.concat('vo_chh'),O:EO,D:['vo_ride','ride_tri']}
};
const PERC={latin:'vc_bongo_h vc_bongo_l vc_bongo_m vc_conga vc_quinto vc_tumba vc_conga_m vc_cowbell vc_claves vc_agogo_h vc_agogo_l vc_tamb vc_wood vp_timb vp_timb2 vc_darb_d vc_darb_t vc_darb_k vc_tri vc_cabasa'.split(' '),
  tabla:'tabla_dhec tabla_ghe1 tabla_ghe4 tabla_ke1 tabla_na tabla_na_o tabla_re tabla_tas1 tabla_te1 tabla_tun1'.split(' '),
  elec:'elec_blip elec_blip2 elec_blup elec_bong elec_flip elec_fuzz_tom elec_ping elec_plip elec_pop elec_triangle elec_twang elec_twip elec_wood glitch_perc1 glitch_perc2 glitch_perc3 glitch_perc4 glitch_perc5 hat_metal perc_till'.split(' ')};
const LOOPN={loop_mika:'MIKA',arovane_beat_a:'AROVANE A',arovane_beat_c:'AROVANE C',arovane_beat_d:'AROVANE D'};
function renderBreak(pat,H,tn,seed){
  const r=rng(seed),stepS=60/165/4*SR,N=Math.round(stepS*16),out=new Float32Array(N);
  const put=(h,step,g,late=0)=>{if(!h)return;const st=Math.round(step*stepS+late*SR);for(let i=0;i<h.length;i++)out[(st+i)%N]+=h[i]*g};
  pat.k.forEach(([s,v])=>put(H.K,s,v));pat.s.forEach(([s,v])=>put(H.S,s,v*.95));pat.g.forEach(([s,v])=>put(H.G,s,v,.002+r()*.003));
  [...pat.top].forEach((ch,i)=>{const v=(i%4===0?1:i%2===0?.75:.45)*(.85+r()*.3),late=r()*.003;
    if(ch==='x')put(H.C,i,v*.4,late);else if(ch==='o')put(H.O,i,v*.45,late);else if(ch==='r')put(H.D,i,v*.34,late);else if(ch==='s')put(i%2&&H.SH2?H.SH2:H.SH,i,v*.4,late)});
  (pat.p||[]).forEach(([s,v,k])=>put(H.P[k%H.P.length],s,v*.55,r()*.003));
  const wet=new Float32Array(N);
  for(const [ms,fb] of [[23.1,.55],[31.7,.5],[37.9,.48],[44.3,.45]]){const d=Math.round(ms/1000*SR),c=new Float32Array(N);
    for(let pass=0;pass<2;pass++)for(let i=0;i<N;i++)c[i]=out[i]+fb*c[(i-d+N)%N];for(let i=0;i<N;i++)wet[i]+=c[i]-out[i]}
  biquad(wet,'lp',4200,.7,SR);biquad(wet,'hp',300,.7,SR);
  for(let i=0;i<N;i++)out[i]+=wet[i]*tn.room*.22;
  if(tn.lp)biquad(out,'lp',tn.lp,.7,SR);if(tn.hp)biquad(out,'hp',tn.hp,.7,SR);
  const q=Math.pow(2,tn.bits-1);let pk=0,hv=0;
  for(let i=0;i<N;i++){let x=out[i]+(r()*2-1)*tn.hiss;if(r()<.0003*tn.hiss/.004)x+=(r()-.5)*.12;
    x=Math.tanh(x*tn.drive);x=Math.round(x*q)/q;if(tn.hold>1){if(i%tn.hold)x=hv;else hv=x}out[i]=x;if(Math.abs(x)>pk)pk=Math.abs(x)}
  for(let i=0;i<N;i++)out[i]*=.92/pk;
  const types=Array(16).fill('H');pat.g.forEach(([s])=>types[s]='G');(pat.p||[]).forEach(([s,v])=>{if(v>=.6&&types[s]==='H')types[s]='G'});pat.k.forEach(([s])=>types[s]='K');pat.s.forEach(([s,v])=>{if(v>=.8)types[s]='S';else if(types[s]==='H')types[s]='G'});
  return {mono:out,types};
}
function classify(m,sr){
  const sl=Math.floor(m.length/16),low=biquad(Float32Array.from(m),'lp',120,.7,sr),E=[],Lo=[];
  for(let i=0;i<16;i++){let e=0,l=0;const a=i*sl,b=a+Math.floor(sl*.7);for(let j=a;j<b;j++){e+=m[j]*m[j];l+=low[j]*low[j]}E.push(e);Lo.push(l)}
  const mx=Math.max(...E)||1;
  return E.map((e,i)=>(Lo[i]/(e||1e-9)>.3&&e>.2*mx)?'K':e>.4*mx?'S':e>.1*mx?'G':'H');
}
function pickGroove(r,name,top){
  const g=GROOVES[name],cp=a=>a.map(x=>x.slice()),o={name,k:cp(g.k),s:cp(g.s),g:cp(g.g),top:g.top[top!=null?top:Math.floor(r()*g.top.length)],p:[]};
  if(top!=null)return o;
  const used=s=>o.k.concat(o.s,o.g).some(x=>x[0]===s);
  if(r()<.35&&o.g.length>1)o.g.splice(Math.floor(r()*o.g.length),1);
  if(r()<.45){const s=[1,3,6,9,11,13,14,15][Math.floor(r()*8)];if(!used(s))o.g.push([s,.25+r()*.2])}
  if(r()<.3){const s=[6,7,9,11,14][Math.floor(r()*5)];if(!used(s))o.k.push([s,.6+r()*.25])}
  o.k.forEach(x=>{if(x[0])x[1]=clamp(x[1]*(.9+r()*.2),.5,1)});
  if(g.perc||r()<.3){const n=2+Math.floor(r()*5);for(let i=0;i<n;i++){const s=1+Math.floor(r()*15);if(s%4&&!o.s.some(x=>x[0]===s))o.p.push([s,.4+r()*.4,Math.floor(r()*3)])}}
  return o;
}
function pickKit(r,fam,perc){const k=KITS[fam],pk=a=>a[Math.floor(r()*a.length)],pp=PERC[perc]||PERC.latin;
  return {fam,K:pk(k.K),S:pk(k.S),G:pk(k.G),C:pk(k.C),O:pk(k.O),D:pk(k.D),P:[pk(pp),pk(pp),pk(pp)],kt:Math.round(r()*4-2),stn:Math.round(r()*4-1)}}
function buildSrc(b){
  if(b.k==='user')return SRC_U;
  if(b.k==='loop'){const m=SM(b.id),full=SMP[b.id],bl=Math.floor(full.length/m[8]),ok=[];
    for(let i=0;i<m[8];i++){const t=classify(full.subarray(i*bl,(i+1)*bl),SR);if(t.includes('K')&&t.includes('S'))ok.push(i)}
    const bar=ok.length?ok[b.barPick%ok.length]:b.barPick%m[8],seg=full.subarray(bar*bl,(bar+1)*bl);
    return {name:LOOPN[b.id]+(m[8]>1?' '+(bar+1):''),mono:seg,sr:SR,bpm:240/(bl/SR),types:classify(seg,SR)}}
  let H,name;
  if(b.k==='synth'){const sp=SYN[b.spec],r=rng(b.seed||7);name=sp.name;
    H={K:hitKick(sp.kick,r),S:hitSnare(sp.snare,r),G:hitSnare({...sp.snare,dec:sp.snare.dec*.5,body:sp.snare.body*.6},r),C:hitHat({dec:.022,...sp.hat},r),O:hitHat({...sp.hat,dec:.11},r),
      D:hitHat({dec:.15,tone:sp.hat.tone*1.3,metal:.85,hp:5200},r),SH:hitShake(r),P:[hitPerc(330),hitPerc(410),hitPerc(270)]}}
  else{name=KITS[b.fam].name;H={K:repitch(SMP[b.K],b.kt),S:repitch(SMP[b.S],b.stn),G:repitch(SMP[b.G],b.stn),C:SMP[b.C],O:SMP[b.O],D:SMP[b.D],SH:SMP.vc_shaker_d,SH2:SMP.vc_shaker_u,P:b.P.map(i=>SMP[i])}}
  const o=renderBreak(b.groove,H,TONES[b.tone],b.seed||7);return {name,mono:o.mono,sr:SR,bpm:165,types:o.types};
}
let SRC_U=null,U=null;

/* ================= styles and sounds ================= */
const SCALES={AEO:[0,2,3,5,7,8,10],PHR:[0,1,3,5,7,8,10],DOR:[0,2,3,5,7,9,10]},MODE={AEO:'MIN',PHR:'PHR',DOR:'DOR'};
const BASS={
  sub:{n:'SUB',sub:1,saw:.12,cut:500,q:1,env:300,det:9,drive:2.5,rel:.04},
  boom:{n:'808 BOOM',sub:1,saw:0,cut:400,q:1,det:0,drive:3.2,rel:.14,drop:1},
  reese:{n:'REESE',sub:.8,saw:.9,cut:360,q:5,det:22,drive:3,rel:.05,lfo:.37,lfoD:220},
  wobble:{n:'WOBBLE',sub:.9,saw:.8,cut:280,q:7,det:12,drive:3,rel:.04,sync:[2,3,4,6],lfoD:420},
  hollow:{n:'HOLLOW',sub:1,saw:.3,wave:'square',cut:700,q:2,env:600,det:4,drive:2,rel:.05},
  growl:{n:'GROWL',sub:.8,saw:1,cut:230,q:9,env:1500,det:30,drive:3.6,rel:.04},
  fm:{n:'FM BASS',sub:1,saw:0,cut:400,q:1,det:0,drive:2,rel:.06,fm:[2,2.2]},
  dnb:{n:'DNB HIT',z:'bass_dnb_f',sub:.45,lv:.8},hard:{n:'HARD',z:'bass_hard_c',sub:.3,lv:.75},thick:{n:'THICK',z:'bass_thick_c',sub:.35,lv:.8},trance:{n:'DEEP',z:'bass_trance_c',sub:.2,lv:.9},
  voxy:{n:'VOX BASS',z:'bass_voxy_c',sub:.5,lv:.7},woodsy:{n:'WOOD',z:'bass_woodsy_c',sub:.3,lv:.85},dropb:{n:'DROP',z:'bass_drop_c',sub:.35,lv:.8},glitch:{n:'GLITCH',z:'bass_glitch',sub:.4,lv:.75},
  upright:{n:'UPRIGHT',inst:'upright',sub:.4,lv:.95}
};
BASS.glitch.z='glitch_bass_g';
const PAD={
  saw:{n:'SAW PAD',wave:'sawtooth',cut:1400,level:.045,att:.45,rel:.5,voic:'seventh'},tri:{n:'SOFT PAD',wave:'triangle',cut:2400,level:.085,att:.5,rel:.7,voic:'ninth'},
  dark:{n:'DARK PAD',wave:'triangle',cut:1100,level:.1,att:.6,rel:.6,voic:'dark'},drone:{n:'DRONE',wave:'sawtooth',cut:700,level:.05,att:.7,rel:.6,voic:'dark'},
  strings:{n:'STRINGS',inst:'strings',oct:24,level:.15,att:.25,rel:.45,voic:'seventh'},cello:{n:'CELLOS',inst:'cello',oct:12,level:.17,att:.2,rel:.4,voic:'triad'},
  trem:{n:'TREMOLO',inst:'trem',oct:24,level:.15,att:.15,rel:.4,voic:'dark'},organ:{n:'ORGAN',inst:'organ',oct:24,level:.1,att:.03,rel:.15,voic:'seventh'},horn:{n:'HORNS',inst:'horn',oct:24,level:.16,att:.12,rel:.3,voic:'triad'}
};
const STAB={
  rave:{n:'RAVE STAB',syn:1},rhodes:{n:'E-PIANO',syn:1},hoover:{n:'HOOVER',syn:1},metal:{n:'METAL',syn:1},
  piano:{n:'PIANO',inst:'piano',oct:36,lv:.3,dur:.5,voic:'triad'},fmpiano:{n:'FM PIANO',inst:'fmpiano',oct:36,lv:.24,dur:.9,voic:'seventh'},vibes:{n:'VIBES',inst:'vibes',oct:36,lv:.24,dur:1.2,voic:'seventh'},
  clav:{n:'CLAV',inst:'clav',oct:36,lv:.2,dur:.25,voic:'triad'},harp:{n:'HARP',inst:'harp',oct:36,lv:.26,dur:1.2,voic:'seventh'},spic:{n:'STRING HIT',inst:'spic',oct:36,lv:.3,dur:.5,voic:'triad'},
  brass:{n:'BRASS',inst:'brass',oct:24,lv:.26,dur:.4,voic:'triad'},sax:{n:'SAX',inst:'sax',oct:36,lv:.26,dur:.45,voic:'triad'},tbell:{n:'BELLS',inst:'tbell',oct:36,lv:.26,dur:2.5,voic:'dark'},marimba:{n:'MARIMBA',inst:'marimba',oct:36,lv:.3,dur:.6,voic:'triad'}
};
const RIFF={vibes:{n:'VIBES',oct:48,lv:.3,dur:1.2},fmpiano:{n:'FM PIANO',oct:48,lv:.28,dur:.9},piano:{n:'PIANO',oct:48,lv:.3,dur:.8},harp:{n:'HARP',oct:48,lv:.3,dur:1.2},glock:{n:'GLOCK',oct:60,lv:.18,dur:1},
  marimba:{n:'MARIMBA',oct:48,lv:.32,dur:.6},tbell:{n:'BELLS',oct:36,lv:.28,dur:2.5},sax:{n:'SAX',oct:36,lv:.3,dur:.5},flute:{n:'FLUTE',oct:48,lv:.16,sus:1},clav:{n:'CLAV',oct:36,lv:.2,dur:.3},pizz:{n:'PIZZICATO',oct:48,lv:.34,dur:.8}};
const MASKS=[[1,1,0,0,1,1,0,0],[1,0,1,0,1,0,1,1],[0,1,0,1,0,1,0,1],[1,1,1,1,1,1,1,1],[0,0,1,1,0,0,1,1]];
const STYLES={
  jungle:{bpm:[160,170],chop:.7,tune:[0,0,1,2,3],scales:['AEO','AEO','DOR'],rewind:1,
    src:['loop:loop_mika','kit:vo','kit:vo','kit:vl','kit:vl','kit:sp','kit:sp','kit:vc','kit:hy','kit:el','synth:A','synth:D'],grooves:['amen','amen','think','bongo','funky','hot','roll'],tones:['crunch','sp12','roomy','tape','crunch'],perc:['latin','latin','tabla'],
    progs:[[0,0,0,0,5,5,6,6],[0,0,3,3,0,0,6,6],[0,0,0,0,0,0,2,3],[0,0,5,5,3,3,4,4],[0,0,0,0,3,3,6,6]],
    bass:['sub','sub','boom','dnb','woodsy','thick','hard','reese','upright','fm','dropb'],slide:.35,moves:[0,0,0,7,7,4,6],
    rhy:[[[0,5],[6,2],[10,4]],[[0,3],[3,3],[6,4],[12,3]],[[0,6],[8,2],[11,4]],[[0,10],[12,3]],[[0,2],[3,3],[8,2],[11,4]]],
    pad:['saw','strings','strings','organ','cello',null],stab:['rave','rave','piano','brass','vibes','sax','clav'],riff:['piano','vibes','marimba','harp','flute',null,null],pats:[[3,6],[6,11],[2,5,8,11],[14],[0,3,10]],
    atmo:['guit_em9','ambi_glass_hum','tbd_pad_1','tbd_pad_2','loop_drone_g_97','vinyl_hiss','ambi_sauna','guit_harmonics'],fxs:['vc_siren','vc_siren2','vp_whist','vp_whist2','vinyl_scratch','vp_cuica','vc_vslap','vc_flex','siren'],
    na:['ORIGINAL','DREAD','RAGGA','CONCRETE','TOWER BLOCK','PIRATE','SUNDOWN','BABYLON','LIGHTER','INNER CITY'],nb:['PRESSURE','SOUNDBOY','TRANSMISSION','SCIENCE','FREQUENCY','TING','BIZNESS','WARNING','SELECTION','DUB']},
  dark:{bpm:[156,166],chop:.6,tune:[1,2,3,4],scales:['PHR','PHR','AEO'],
    src:['loop:loop_mika','loop:arovane_beat_a','kit:vl','kit:vl','kit:sp','kit:el','kit:hy','kit:hy','kit:vo','synth:A','synth:B'],grooves:['amen','roll','think','skip','hot'],tones:['tape','sp12','crunch','roomy'],perc:['tabla','latin','elec'],
    progs:[[0,0,0,0,1,1,0,0],[0,0,0,0,0,0,1,1],[0,0,4,4,0,0,1,1],[0,0,0,0,5,5,1,1],[0,0,1,1,0,0,6,6]],
    bass:['sub','boom','growl','hard','voxy','trance','reese','hollow'],slide:.2,moves:[0,0,0,1,7,6],
    rhy:[[[0,8],[8,4],[12,4]],[[0,2],[3,2],[6,4],[10,2],[12,3]],[[0,6],[6,6],[13,3]],[[0,12],[14,2]]],
    pad:['dark','dark','trem','cello','drone',null],stab:['hoover','hoover','tbell','spic','brass','piano'],riff:['tbell','glock','piano','harp','pizz',null],pats:[[0],[0,8],[8],[4,12]],
    atmo:['ambi_choir','ambi_haunted_hum','ambi_piano','ambi_dark_woosh','ambi_drone','tbd_voctone'],fxs:['vc_gong','vc_timp','vc_timp2','misc_crow','perc_bell2','perc_door','elec_chime','vc_anvil'],
    na:['DARK','HAUNTED','TERROR','MIDNIGHT','HOLLOW','PARANOID','COLD','GHOST','SLEEPLESS','BLACK'],nb:['RITUAL','BASEMENT','CORRIDOR','SIGNAL','VISIONS','CODE','DRONE','HOUR','ENTITY','STAIRWELL']},
  tech:{bpm:[170,176],chop:.3,tune:[0,0,-1,1],scales:['PHR','PHR','AEO'],
    src:['kit:el','kit:el','kit:el','kit:hy','kit:hy','kit:vc','kit:sp','loop:arovane_beat_d','loop:arovane_beat_c','synth:C'],grooves:['step','step','skip','roll','hot'],tones:['tight','clean','crunch','tight'],perc:['elec','elec','tabla'],
    progs:[[0,0,0,0,1,1,0,0],[0,0,0,0,0,0,1,1],[0,0,2,2,0,0,1,1],[0,0,0,0,0,0,0,0],[0,0,0,0,6,6,1,1]],
    bass:['reese','reese','wobble','growl','glitch','hard','voxy','trance','dnb','hollow'],slide:.25,moves:[0,0,0,0,1,7,6],
    rhy:[[[0,14]],[[0,6],[6,6],[12,4]],[[0,10],[10,2],[12,4]],[[0,3],[4,3],[8,6]],[[0,2],[2,2],[6,2],[8,6]]],
    pad:['drone','drone','trem','cello',null,null],stab:['metal','metal','clav','hoover','spic',null],riff:['clav','tbell','glock',null,null],pats:[[10],[6,14],[3],[3,11]],
    atmo:['ambi_lunar_land','tbd_fxbed_loop','ambi_sauna','ambi_drone','ambi_dark_woosh','tbd_voctone'],fxs:['mehackit_robot1','mehackit_robot3','mehackit_robot5','mehackit_phone1','mehackit_phone3','glitch_robot1','glitch_robot2','elec_beep'],
    na:['TERMINAL','MACHINE','CARBON','NEURAL','STATIC','SECTOR','TITANIUM','VOID','COLD FUSION','BINARY'],nb:['FUNCTION','SYSTEM','PROTOCOL','SEQUENCE','MECHANISM','FAULT','GRID','REACTOR','DIVISION','LOGIC']},
  liquid:{bpm:[170,176],chop:.3,tune:[0,0,1,-1],scales:['AEO','DOR','DOR'],
    src:['kit:vo','kit:vo','kit:vc','kit:vc','kit:sp','kit:hy','kit:el','loop:loop_mika','synth:B','synth:C'],grooves:['step','think','funky','skip','hot','amen'],tones:['clean','roomy','tight','crunch'],perc:['latin'],
    progs:[[0,0,5,5,2,2,6,6],[0,0,3,3,5,5,6,6],[5,5,6,6,0,0,0,0],[0,0,2,2,3,3,4,4],[3,3,0,0,5,5,6,6]],
    bass:['sub','sub','upright','woodsy','thick','fm','hollow','dropb'],slide:.15,moves:[0,0,4,4,7,2,6],
    rhy:[[[0,3],[3,3],[6,2],[10,3],[13,2]],[[0,4],[6,2],[8,4],[14,2]],[[0,6],[6,4],[11,3]],[[0,3],[4,2],[7,3],[12,3]]],
    pad:['strings','strings','tri','organ','cello','horn'],stab:['rhodes','fmpiano','fmpiano','vibes','piano','harp','sax','marimba'],riff:['vibes','fmpiano','harp','flute','piano','glock','marimba','sax'],pats:[[0,6,11],[0,3,8,11],[2,8],[0,10]],
    atmo:['guit_em9','ambi_glass_hum','ambi_glass_rub','tbd_pad_1','tbd_pad_2','guit_harmonics','guit_e_fifths'],fxs:['vc_chimes_up','vc_chimes_dn','vc_belltree'],
    na:['GOLDEN','SUNDAY','VELVET','DEEP','WARM','BLUE','SLOW','OCEAN','PAPER','LATE'],nb:['HOURS','AVENUE','MOTION','SUNRISE','WATERS','LETTERS','HORIZON','SOUL','SUMMER','BALCONY']}
};
const SYNFALL={jungle:{bass:'sub',pad:'saw',stab:'rave'},dark:{bass:'sub',pad:'dark',stab:'hoover'},tech:{bass:'reese',pad:'drone',stab:'metal'},liquid:{bass:'sub',pad:'tri',stab:'rhodes'}};
const CHS=['brk','bass','pad','fx'],BASE={brk:.75,bass:.6,pad:1,fx:.8};
const P={style:'jungle',mode:'loop',bpm:165,chop:.7,tune:0,grit:.25,filter:0,space:.35,lv:{brk:.85,bass:.78,pad:.7,fx:.62},mute:{},srcSel:'auto'};
let T=null,viewBar=0,viewPat='A',follow=true,sel=-1,curPos=-1,visSlice=-1,startPh=0,gen=0,ready=Promise.resolve();

/* ================= generators ================= */
function genChop(r,ty,c){
  const of=k=>{const a=[];ty.forEach((t,i)=>{if(t===k)a.push(i)});return a};
  let K=of('K'),S=of('S'),Gh=of('G'),H=of('H');if(!K.length)K=[0];if(!S.length)S=[4];if(!Gh.length)Gh=S;if(!H.length)H=[2];
  const pick=a=>a[Math.floor(r()*a.length)],trig=(s,x)=>Object.assign({s:((s%16)+16)%16,p:0,v:1},x),cp=o=>o.map(x=>x?{...x}:null);
  function bar(c){
    const o=Array(16).fill(null);let p=0;
    while(p<16){
      const sS=p%8===4,sK=p%8===0,jump=p>0&&r()<c*(sS||sK?.55:.8);let s=p;
      if(jump){const x=r();
        if(sS)s=x<.8?pick(S):x<.9?pick(K):pick(Gh);
        else if(sK)s=x<.6?pick(K):x<.75?pick(S):x<.9?pick(Gh):p;
        else s=x<.35?pick(K):x<.55?pick(S):x<.85?pick(Gh):pick(H)}
      if(p===0&&ty[s]!=='K')s=K[0];
      if(sS&&ty[s]!=='S'&&r()>c*.2)s=pick(S);
      let L=1+Math.floor(r()*(c>.6?3:c>.3?4:6));if(!jump)L=Math.max(L,2);
      for(let q=p+1;q<p+L&&q<16;q++)if(q%8===4&&ty[(s+q-p)%16]!=='S'){L=q-p;break}
      o[p]=trig(s);p+=Math.min(L,16-p);
    }
    return o;
  }
  const at=(o,q)=>{for(let j=q;j>=0;j--)if(o[j])return o[j].rest?-1:(o[j].s+(o[j].rev?-1:1)*(q-j)+160)%16;return q};
  const solid=(o,q)=>{if(q<16&&o[q]==null){const s=at(o,q);o[q]=s<0?{rest:true}:trig(s)}};
  function stutter(o){
    const q=pick([5,6,8,9,10,13,14]),n=pick([2,2,3,3,4]),sl=pick(r()<.55?S:r()<.6?K:Gh),ramp=r()<.4?pick([-2,-1,1,2]):0;
    solid(o,q+n);for(let i=0;i<n&&q+i<16;i++)o[q+i]=trig(sl,{p:ramp*i,v:.75+.25*i/Math.max(1,n-1)});
  }
  function fill(o,big){
    const s0=pick(S),k0=pick(K),m=Math.floor(r()*6);
    if(big){o[8]=trig(k0);o[9]=trig(s0,{v:.7});o[10]=trig(k0);o[11]=trig(pick(Gh),{v:.85})}else solid(o,12);
    if(m===0)for(let i=0;i<4;i++)o[12+i]=trig(s0,{roll:i<2?0:2,p:-i,v:.7+.1*i});
    else if(m===1)for(let i=0;i<4;i++)o[12+i]=trig(s0,{roll:2,p:i,v:.6+.13*i});
    else if(m===2){o[12]=trig(s0);o[13]=trig(k0,{v:.8});o[14]=trig(s0+1,{rev:true});o[15]=null}
    else if(m===3){o[12]=trig(s0);o[13]=trig(s0,{p:-2,v:.8});o[14]=trig(k0);o[15]=trig(s0,{roll:big?4:3,v:.9})}
    else if(m===4){o[12]=trig(k0);o[13]=trig(k0,{v:.8});o[14]=trig(s0,{roll:2});o[15]=trig(pick(Gh),{roll:3,p:2})}
    else{o[12]=trig(s0);o[13]={rest:true};o[14]=trig(s0,{p:3,v:.85});o[15]=trig(s0,{p:5,roll:2})}
  }
  const A=bar(c),X=bar(Math.min(1,c+.15)),B=cp(A);solid(X,8);for(let i=8;i<16;i++)B[i]=X[i]?{...X[i]}:null;
  const A2=cp(A);if(r()<c)stutter(A2);
  const B2=cp(B);if(r()<.4+c*.5)stutter(B2);
  const F1=cp(B);fill(F1,false);const F2=cp(r()<.5?A:B);fill(F2,true);
  if(r()<.3&&B[15]==null)B[15]={rest:true};
  return [A,B,A2,F1,cp(A),B2,cp(A2),F2];
}
function buildChop(T){const ty=T.src.types;T.pats.A.chop=genChop(rng(T.sChop),ty,P.chop);T.pats.B.chop=genChop(rng(T.sChop^0x55AA33),ty,Math.min(1,P.chop+.12))}
function genRiff(r,scn){
  const pk=a=>a[Math.floor(r()*a.length)],pent=scn==='PHR'?[0,1,3,7,8,12,13]:scn==='DOR'?[0,3,5,7,9,12,15]:[0,3,5,7,10,12,15],m=[];
  let s=pk([0,0,2,3]),d=pk([0,2,3,4]);
  while(s<30&&m.length<7){d=clamp(d+pk([-2,-1,-1,0,1,1,2]),0,6);const gap=pk([2,3,3,4,4,6]);m.push({s,d,len:Math.min(gap,pk([2,2,3,4]))});s+=gap}
  const v=m.map((e,i)=>i>=m.length-2?{...e,d:clamp(e.d+pk([-2,-1,1,2]),0,6)}:e),at={};
  for(let p=0;p<4;p++)(p===3?v:m).forEach(e=>{at[p*32+e.s]={semi:pent[e.d],len:e.len}});
  return at;
}
function buildHarm(T){
  const st=STYLES[T.style],r=rng(T.sBass),pick=a=>a[Math.floor(r()*a.length)],sc=SCALES[T.scale],deg=d=>sc[((d%7)+7)%7]+12*Math.floor(d/7);
  const prog=T.prog=pick(st.progs);
  const mkBass=()=>{const ra=pick(st.rhy),rb=pick(st.rhy),memo=[[],[]],at={};
    for(let b=0;b<8;b++){const tm=b%2?rb:ra;
      tm.forEach(([s,l],i)=>{let m=memo[b%2][i];if(m===undefined)m=memo[b%2][i]=i===0?0:pick(st.moves);
        let d=prog[b]+m;if(i===tm.length-1&&i>0&&b%2===1&&r()<.5)d=prog[(b+1)%8]+(r()<.5?1:-1);
        let semi=deg(d);while(semi>12)semi-=12;while(semi<-5)semi+=12;
        at[b*16+s]={semi,len:l,slide:i>0&&r()<st.slide}})}
    return at};
  const mkStab=()=>{const pa=pick(st.pats),pb=pick(st.pats),mask=pick(MASKS),at={};
    for(let b=0;b<8;b++)if(mask[b])(b%2?pb:pa).forEach(s=>{at[b*16+s]={d:prog[b]}});return at};
  T.pats.A.bassAt=mkBass();T.pats.B.bassAt=mkBass();T.pats.A.stabAt=mkStab();T.pats.B.stabAt=mkStab();
  T.padAt={};for(let b=0;b<8;){let n=1;if(b+1<8&&prog[b+1]===prog[b])n=2;T.padAt[b]={d:prog[b],bars:n};b+=n}
  T.riffAt=genRiff(r,T.scale);
  T.fxAt={};const fx=(k,n)=>{(T.fxAt[k]=T.fxAt[k]||[]).push(n)};
  if(r()<.8)fx(0,'crash');if((T.style==='tech'||T.style==='dark')&&r()<.6)fx(0,'sub');if(r()<.6)fx(64,'riser');if(r()<.6)fx(r()<.5?32:96,'style');
}
function chordPcs(d,kind){
  const sc=SCALES[T.scale],deg=x=>sc[((x%7)+7)%7];
  const ds=kind==='dark'?[d,d+1,d+4]:kind==='triad'?[d,d+2,d+4]:kind==='ninth'?[d,d+2,d+4,d+6,d+8]:[d,d+2,d+4,d+6];
  return ds.map(deg);
}
function rollBars(r,T){
  const S=[];T.src.types.forEach((t,i)=>{if(t==='S')S.push(i)});const s0=S.length?S[Math.floor(r()*S.length)]:4;
  const mk=(every,roll,p0,p1,v0,v1)=>{const o=Array(16).fill(null);for(let i=0;i<16;i+=every){const f=i/16;o[i]={s:s0,p:Math.round(p0+(p1-p0)*f),v:v0+(v1-v0)*f,roll:roll&&i>=8?roll:0}}return o};
  return [null,null,null,null,mk(4,0,0,0,.55,.6),mk(2,0,0,0,.6,.7),mk(1,0,0,2,.65,.8),mk(1,2,2,5,.8,1)];
}
function buildSong(T){
  const r=rng(T.sArr),st=STYLES[T.style],S=[],long=r()<.62,introD=['none','tops','tops','lp'][Math.floor(r()*4)],nD=long?4:2;
  const ph=(sec,o)=>S.push(Object.assign({sec,pat:'A',drums:'full',bass:1,pad:1,stab:1,riff:0,atmo:0,fxIn:[],fxOut:[],gap:0},o));
  if(long)ph('INTRO',{drums:introD==='none'?'none':'tops',bass:0,stab:0,riff:r()<.5?1:0,atmo:1});
  ph('INTRO',{drums:introD==='lp'?'lp':'tops',bass:0,stab:r()<.4?1:0,riff:1,atmo:1});
  ph('BUILD',{drums:'roll',bass:0,stab:0,atmo:1,fxOut:['riser'],gap:4,roll:rollBars(r,T)});
  for(let i=0;i<nD;i++)ph('DROP',{fxIn:i===0?['impact','sub']:i===2?['crash']:[],pad:i===0&&r()<.5?0:1,stab:i>0?1:0,riff:i%2,fxOut:i===nD-1?['rev']:[],bars:i===1&&r()<.6?{6:{drums:'tops',bass:0}}:null,fxMid:i%2});
  const rew=!!st.rewind&&r()<.6;
  if(long)ph('BREAKDOWN',{drums:'none',bass:0,stab:0,riff:1,atmo:1,fxIn:['crash','style']});
  ph('BREAKDOWN',{drums:long?'lp':'none',bass:0,riff:1,atmo:1,fxIn:long?[]:['crash','style'],fxOut:rew?[]:['riser'],gap:rew?32:4,rewind:rew});
  for(let i=0;i<nD;i++)ph('DROP 2',{pat:i===2?'A':'B',fxIn:i===0?['impact','sub']:i===2?['crash']:[],riff:i%2?0:1,fxOut:i===nD-1?['rev']:[],bars:i===nD-1&&r()<.5?{5:{bass:0}}:null,fxMid:i===1});
  ph('OUTRO',{bass:0,stab:0,riff:1,fxIn:['crash']});
  ph('OUTRO',{drums:'tops',bass:0,stab:0,pad:0,atmo:1});
  T.song=S;
}

/* ================= tune planning ================= */
function planTune(seed){
  const st=STYLES[P.style],r=rng(seed),pk=a=>a[Math.floor(r()*a.length)];
  const t={seed,style:P.style,root:28+Math.floor(r()*6),pat:'A',pats:{A:{},B:{}}};
  t.bpm=st.bpm[0]+Math.floor(r()*(st.bpm[1]-st.bpm[0]+1));t.tune=pk(st.tune);t.scale=pk(st.scales);t.name=pk(st.na)+' '+pk(st.nb);
  t.sBrk=seed^0x1F3D5B;t.sChop=seed^0x9E3779;t.sBass=seed^0x51ED27;t.sSnd=seed^0x2C1B3F;t.sArr=seed^0x7A4D11;
  return t;
}
function planBrk(t){
  const st=STYLES[t.style],r=rng(t.sBrk),pk=a=>a[Math.floor(r()*a.length)];let s=P.srcSel;
  if(s==='user'){if(SRC_U){t.brk={k:'user'};return}s='auto'}
  if(s==='auto')s=pk(st.src);
  const [k,v]=s.split(':');
  if(k==='loop')t.brk={k,id:v,barPick:Math.floor(r()*8)};
  else if(k==='synth'){const sp=SYN[v];t.brk={k,spec:v,groove:pickGroove(r,sp.groove,sp.top),tone:sp.tone,seed:11}}
  else t.brk={k:'kit',...pickKit(r,v,pk(st.perc)),groove:pickGroove(r,pk(st.grooves)),tone:pk(st.tones),seed:Math.floor(r()*1e9)};
}
function planSnd(t){
  const st=STYLES[t.style],r=rng(t.sSnd),pk=a=>a[Math.floor(r()*a.length)],shuf=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
  t.inst={bass:pk(st.bass),pad:pk(st.pad),stab:pk(st.stab),riff:pk(st.riff),atmo:pk(st.atmo)};
  t.lfoSync=pk([2,3,4,6]);
  t.fx={crash:pk(['vc_clash','vc_suscym']),impact:pk(['perc_impact1','perc_impact2','bass_hit_c']),riser:pk(['vc_cresc2','vc_cresc4','ambi_swoosh','misc_cineboom','noise']),style:shuf(st.fxs).slice(0,3),rewind:st.rewind?'vinyl_rewind':null};
}
function assetIds(t){
  const b=t.brk,i=t.inst,ids=[];
  if(b.k==='loop')ids.push(b.id);else if(b.k==='kit')ids.push(b.K,b.S,b.G,b.C,b.O,b.D,...b.P,'vc_shaker_d','vc_shaker_u');
  const bd=BASS[i.bass];if(bd.z)ids.push(bd.z);if(bd.inst)ids.push(...zids(bd.inst));
  if(i.pad&&PAD[i.pad].inst)ids.push(...zids(PAD[i.pad].inst));
  if(i.stab&&STAB[i.stab].inst)ids.push(...zids(STAB[i.stab].inst));
  if(i.riff)ids.push(...zids(i.riff));
  ids.push(i.atmo,t.fx.crash,t.fx.impact,t.fx.riser,t.fx.rewind,...t.fx.style);
  return ids.filter(x=>x&&SM(x));
}
function fallback(t){const f=SYNFALL[t.style];if(t.brk.k!=='user'){const v=({jungle:'A',dark:'A',tech:'C',liquid:'B'})[t.style],sp=SYN[v];t.brk={k:'synth',spec:v,groove:pickGroove(null,sp.groove,sp.top),tone:sp.tone,seed:11}}
  t.inst={bass:f.bass,pad:f.pad,stab:f.stab,riff:null,atmo:null};t.fx={crash:null,impact:null,riser:'noise',style:['siren'],rewind:null};t.fellBack=true}
async function loadTune(t){
  try{await need(assetIds(t))}catch(e){fallback(t)}
  const i=t.inst;[i.pad&&PAD[i.pad].inst,i.riff&&RIFF[i.riff].sus&&i.riff].filter(Boolean).forEach(n=>zids(n).forEach(id=>prepLoop(id)));
  if(i.atmo)prepLoop(i.atmo,true);
}
function finish(t,parts){
  if(parts.src)t.src=buildSrc(t.brk);
  if(parts.chop)buildChop(t);
  if(parts.harm)buildHarm(t);
  if(parts.song)buildSong(t);
}
function busy(on,txt){document.body.classList.toggle('busy',on);if(on)$('#tCat').textContent=txt||'LOADING SAMPLES\u2026'}
function commit(t,parts,keepParams){
  const g=++gen;busy(true);
  ready=loadTune(t).then(()=>{
    if(g!==gen)return;
    finish(t,parts);T=t;
    if(!keepParams){P.bpm=t.bpm;P.tune=t.tune}
    sel=-1;if(!playing){viewBar=0;viewPat=T.pat;startPh=0}
    if(G){loadBreak(G);applyParams(G)}
    busy(false);syncAll();
    if(t.fellBack)say('The sample files did not load, so this tune uses the built-in synth sounds. Check your connection and press New Tune.');
    }).catch(e=>{console.error(e);if(g===gen)busy(false)});
  return ready;
}
function newTune(seed){seed=(seed==null?rnd24():seed)>>>0;const t=planTune(seed);planBrk(t);planSnd(t);return commit(t,{src:1,chop:1,harm:1,song:1})}
function redo(what){
  if(!T)return;const t=Object.assign({},T,{pats:{A:{...T.pats.A},B:{...T.pats.B}},fellBack:false});
  if(what==='brk'){t.sBrk=rnd24();planBrk(t);return commit(t,{src:1,chop:1,song:1},true)}
  if(what==='snd'){t.sSnd=rnd24();planSnd(t);return commit(t,{},true)}
  if(what==='chop'){t.sChop=rnd24();finish(t,{chop:1});T=t;sel=-1;renderGrid();return}
  if(what==='harm'){t.sBass=rnd24();finish(t,{harm:1});T=t;renderGrid();return}
  if(what==='arr'){t.sArr=rnd24();finish(t,{song:1});T=t;startPh=0;renderSong();if(playing&&P.mode==='song')restart();return}
}

/* ================= audio graph ================= */
let ctx=null,G=null,playing=false,nextPos=0,nextT=0,timer=null,vq=[],endAt=0;
const tanhCurve=k=>{const n=2048,c=new Float32Array(n);for(let i=0;i<n;i++){const x=i/(n-1)*2-1;c[i]=Math.tanh(x*k)/Math.tanh(k)}return c};
function gritCurve(a){const n=8192,c=new Float32Array(n),dr=1+a*3,lv=a<.02?0:Math.round(3+250*Math.pow(1-a,3));
  for(let i=0;i<n;i++){const x=i/(n-1)*2-1;let y=Math.tanh(x*dr)/Math.tanh(dr);if(lv)y=Math.round(y*lv)/lv;c[i]=y}return c}
function makeIR(c){const sr=c.sampleRate,n=Math.floor(sr*1.8),b=c.createBuffer(2,n,sr),r=rng(77),fi=sr*.004;
  for(let ch=0;ch<2;ch++){const d=b.getChannelData(ch);let lp=0;for(let i=0;i<n;i++){lp+=((r()*2-1)-lp)*.35;d[i]=lp*Math.exp(-(i/sr)/.42)*Math.min(1,i/fi)}}return b}
function makeGraph(c,mode,offline){
  const g={ctx:c,mode,off:!!offline,cur:null,aud:null,last:null,grit:-1,bufs:{},rbufs:{},fxN:0};
  const Gn=v=>{const n=c.createGain();n.gain.value=v;return n};
  const BQ=(t,f,q)=>{const n=c.createBiquadFilter();n.type=t;n.frequency.value=f;n.Q.value=q;return n};
  const SH=cv=>{const n=c.createWaveShaper();n.curve=cv;return n};
  const OS=t=>{const o=c.createOscillator();o.type=t;o.frequency.value=55;return o};
  const PAN=v=>{if(!c.createStereoPanner)return Gn(1);const p=c.createStereoPanner();p.pan.value=v;return p};
  g.SH=SH;g.PAN=PAN;
  g.mix=Gn(1);g.hp=BQ('highpass',20,.7);g.lp=BQ('lowpass',20000,.7);
  g.comp=c.createDynamicsCompressor();g.comp.threshold.value=-12;g.comp.knee.value=10;g.comp.ratio.value=3;g.comp.attack.value=.006;g.comp.release.value=.15;
  g.mk=Gn(.7);g.clip=SH(tanhCurve(1.2));g.out=Gn(.9);
  g.mix.connect(g.hp).connect(g.lp).connect(g.comp).connect(g.mk).connect(g.clip).connect(g.out).connect(c.destination);
  g.dry=Gn(1);g.gapG=Gn(1);g.dry.connect(g.gapG).connect(g.mix);g.thru=Gn(.5);g.thru.connect(g.mix);
  g.rev=c.createConvolver();g.rev.buffer=makeIR(c);g.revIn=Gn(1);g.revOut=Gn(.3);g.revIn.connect(g.rev).connect(g.revOut).connect(g.mix);
  g.dlyIn=Gn(1);g.dlyOut=Gn(.3);g.dL=c.createDelay(1.2);g.dR=c.createDelay(1.2);g.dFb=Gn(.4);g.dLp=BQ('lowpass',2400,.7);
  g.dlyIn.connect(g.dL).connect(g.dLp);g.dLp.connect(PAN(-.7)).connect(g.dlyOut);g.dLp.connect(g.dR);g.dR.connect(PAN(.7)).connect(g.dlyOut);g.dR.connect(g.dFb).connect(g.dL);g.dlyOut.connect(g.mix);
  for(const k of CHS){g[k]=Gn(1);g[k+'Lv']=Gn(0);g[k].connect(g[k+'Lv']).connect(g.dry)}
  const send=(a,b,v)=>a.connect(Gn(v)).connect(b);
  send(g.brkLv,g.revIn,.07);send(g.padLv,g.revIn,.6);send(g.fxLv,g.revIn,.35);send(g.fxLv,g.dlyIn,.4);
  g.brkIn=Gn(.9);g.crush=SH(gritCurve(0));g.bhp=BQ('highpass',20,.7);g.blp=BQ('lowpass',20000,.7);g.brkIn.connect(g.crush).connect(g.bhp).connect(g.blp).connect(g.brk);
  const nb=c.createBuffer(1,c.sampleRate*2,c.sampleRate),nd=nb.getChannelData(0),nr=rng(5);for(let i=0;i<nd.length;i++)nd[i]=nr()*2-1;g.noise=nb;
  const b=g.b={sub:OS('sine'),s1:OS('sawtooth'),s2:OS('sawtooth'),lfo:OS('sine'),mod:OS('sine'),subG:Gn(1),sawG:Gn(.1),filt:BQ('lowpass',400,1),amp:Gn(0),pre:Gn(.8),drv:SH(tanhCurve(3)),post:Gn(.85),lfoG:Gn(0),modG:Gn(0)};
  b.sub.connect(b.subG).connect(b.amp);b.s1.connect(b.sawG);b.s2.connect(b.sawG);b.sawG.connect(b.filt).connect(b.amp);
  b.amp.connect(b.pre).connect(b.drv).connect(b.post).connect(g.bass);b.lfo.connect(b.lfoG).connect(b.filt.frequency);b.mod.connect(b.modG).connect(b.sub.frequency);
  const oscs=[b.sub,b.s1,b.s2,b.lfo,b.mod];oscs.forEach(o=>o.start());
  g.buf=id=>{if(g.bufs[id])return g.bufs[id];const d=LOOPD[id]||SMP[id];if(!d)return null;const bf=c.createBuffer(1,d.length,SR);bf.getChannelData(0).set(d);return g.bufs[id]=bf};
  g.rbuf=id=>{if(g.rbufs[id])return g.rbufs[id];const d=SMP[id];if(!d)return null;const bf=c.createBuffer(1,d.length,SR),z=bf.getChannelData(0),n=d.length;for(let i=0;i<n;i++)z[i]=d[n-1-i];return g.rbufs[id]=bf};
  g.kill=()=>{g.out.gain.setTargetAtTime(0,c.currentTime,.012);setTimeout(()=>{oscs.forEach(o=>{try{o.stop()}catch(e){}});try{g.out.disconnect()}catch(e){}},500)};
  loadBreak(g);applyParams(g);
  return g;
}
function loadBreak(g){
  const s=T.src,n=s.mono.length,buf=g.ctx.createBuffer(1,n,s.sr),rb=g.ctx.createBuffer(1,n,s.sr),a=buf.getChannelData(0),z=rb.getChannelData(0);
  a.set(s.mono);for(let i=0;i<n;i++)z[i]=s.mono[n-1-i];
  g.B={buf,rbuf:rb,sd:n/s.sr/16,bpm:s.bpm};g.last=null;
}
function applyParams(g){
  const t=g.ctx.currentTime,bd=BASS[T.inst.bass],smp=!!(bd.z||bd.inst),b=g.b,set=(p,v)=>{if(g.off)p.value=v;else p.setTargetAtTime(v,t,.02)};
  for(const k of CHS)set(g[k+'Lv'].gain,P.mute[k]?0:Math.pow(P.lv[k],1.6)*BASE[k]);
  set(g.thru.gain,P.mute.fx?0:Math.pow(P.lv.fx,1.6)*.8);
  const x=P.filter,q=Math.abs(x)>.04?2.5:.7;
  set(g.lp.frequency,x<-.04?20000*Math.pow(.006,-x):20000);set(g.hp.frequency,x>.04?20*Math.pow(300,x):20);g.lp.Q.value=q;g.hp.Q.value=q;
  set(g.revOut.gain,P.space*.9);set(g.dlyOut.gain,P.space*.8);const sd=60/P.bpm/4;set(g.dL.delayTime,sd*3);set(g.dR.delayTime,sd*2);
  set(b.subG.gain,bd.sub);set(b.sawG.gain,smp?0:(bd.saw||0)*.5);b.s1.type=b.s2.type=bd.wave||'sawtooth';set(b.filt.frequency,bd.cut||500);b.filt.Q.value=bd.q||1;
  b.s1.detune.value=bd.det||0;b.s2.detune.value=-(bd.det||0);set(b.pre.gain,(bd.drive||2)/3);
  b.lfo.frequency.value=bd.sync?T.lfoSync*P.bpm/240:(bd.lfo||.3);set(b.lfoG.gain,bd.lfoD||0);if(!bd.fm)set(b.modG.gain,0);
  if(g.grit!==P.grit){g.grit=P.grit;const cv=gritCurve(P.grit);
    try{g.crush.curve=cv}catch(e){g.brkIn.disconnect();g.crush.disconnect();g.crush=g.SH(cv);g.brkIn.connect(g.crush).connect(g.bhp)}
    set(g.brkIn.gain,.9/(1+P.grit*.5))}
}

/* ================= voices ================= */
function choke(g,slot,t){const v=g[slot];if(!v)return;try{v.e.gain.cancelScheduledValues(t-.004);v.e.gain.setTargetAtTime(0,t-.004,.0012);v.src.stop(t+.012)}catch(e){}g[slot]=null}
function vBrk(g,t,s,o,slot='cur'){
  const c=g.ctx,B=g.B;choke(g,slot,t);
  const src=c.createBufferSource(),e=c.createGain();src.buffer=o.rev?B.rbuf:B.buf;src.loop=true;src.playbackRate.value=o.rate;
  e.gain.setValueAtTime(0,t);e.gain.linearRampToValueAtTime(o.v,t+.001);src.connect(e).connect(g.brkIn);
  src.start(t,(o.rev?15-s:s)*B.sd);
  const end=t+(o.gate||o.max);e.gain.setTargetAtTime(0,end-.004,.0015);src.stop(end+.02);
  g[slot]={src,e};
}
function vSmp(g,t,id,midi,o){
  const c=g.ctx,bf=o.rev?g.rbuf(id):g.buf(id);if(!bf)return null;
  const m=SM(id),src=c.createBufferSource(),e=c.createGain(),rate=o.rate||(midi!=null&&m[6]?Math.pow(2,(midi-m[6])/12):1),a=o.att||.002,nat=bf.duration/rate;
  src.buffer=bf;src.playbackRate.value=rate;
  const lp=o.loop&&LOOPS[id];if(lp){src.loop=true;src.loopStart=lp[0];src.loopEnd=lp[1]}
  e.gain.setValueAtTime(0,t);e.gain.linearRampToValueAtTime(o.gain,t+a);let end;
  if(o.dur!=null&&(lp||o.dur<nat-.02)){const rl=o.rel||.05;e.gain.setTargetAtTime(0,t+Math.max(a,o.dur),rl);end=t+Math.max(a,o.dur)+rl*6}else end=t+nat+.05;
  src.connect(e);if(o.pan){const p=g.PAN(o.pan);e.connect(p).connect(o.dest)}else e.connect(o.dest);
  src.start(t);src.stop(end);return {src,e};
}
const fitKey=n=>n+((((T.root-n)%12)+18)%12-6);
function vBass(g,t,n,sd){
  const bd=BASS[T.inst.bass],f=mtof(T.root+n.semi),b=g.b,dur=n.len*sd;
  [b.sub,b.s1,b.s2].forEach(o=>{if(n.slide)o.frequency.setTargetAtTime(f,t,.035);else if(bd.drop&&o===b.sub){o.frequency.setValueAtTime(f*2.2,t);o.frequency.exponentialRampToValueAtTime(f,t+.045)}else o.frequency.setValueAtTime(f,t)});
  if(bd.fm){b.mod.frequency.setValueAtTime(f*bd.fm[0],t);b.modG.gain.setValueAtTime(f*bd.fm[1],t);b.modG.gain.setTargetAtTime(f*.3,t,.12)}
  b.amp.gain.setTargetAtTime(1,t,.004);b.amp.gain.setTargetAtTime(0,t+dur-.012,bd.rel||.05);
  if(bd.env){b.filt.frequency.setValueAtTime((bd.cut||500)+bd.env,t);b.filt.frequency.setTargetAtTime(bd.cut||500,t,.09)}
  if(bd.z||bd.inst){let m=T.root+n.semi;const z=bd.z?{id:bd.z,n:SM(bd.z)[6]}:zone(bd.inst,m);if(!bd.inst){while(m-z.n>8)m-=12;while(m-z.n<-10)m+=12}
    vSmp(g,t,z.id,m,{dur:Math.max(.05,dur-.01),gain:bd.lv,att:.002,rel:.05,dest:b.pre})}
}
function vPad(g,t,ev,sd){
  const pd=PAD[T.inst.pad],c=g.ctx,dur=ev.bars*16*sd,pcs=chordPcs(ev.d,pd.voic);
  if(pd.inst){pcs.forEach((pc,i)=>{const m=T.root+pd.oct+pc,z=zone(pd.inst,m);vSmp(g,t,z.id,m,{loop:true,dur:dur-.06,gain:pd.level,att:pd.att,rel:pd.rel,dest:g.pad,pan:pcs.length>1?(i/(pcs.length-1)*2-1)*.5:0})});return}
  const f=c.createBiquadFilter(),e=c.createGain(),end=t+dur+pd.rel*5;f.type='lowpass';f.frequency.value=pd.cut;f.Q.value=.8;
  e.gain.setValueAtTime(0,t);e.gain.setTargetAtTime(pd.level,t,pd.att);e.gain.setTargetAtTime(0,t+dur-.05,pd.rel);
  const L=g.PAN(-.45),R=g.PAN(.45);f.connect(e);e.connect(L).connect(g.pad);e.connect(R).connect(g.pad);
  pcs.forEach((pc,i)=>[-7,7].forEach(dt=>{const o=c.createOscillator();o.type=pd.wave;o.frequency.value=mtof(T.root+24+pc);o.detune.value=dt+i*2;o.connect(f);o.start(t);o.stop(end)}));
}
function vKey(g,t,inst,m,o){const z=zone(inst,m);if(!z)return;vSmp(g,t,z.id,m,{dur:o.dur,gain:o.lv,att:.002,rel:o.rel||.12,dest:g.fx,pan:o.pan,loop:o.loop})}
function vStab(g,t,ev,sd){
  const sdf=STAB[T.inst.stab],c=g.ctx,type=T.inst.stab;
  if(sdf.inst){const pcs=chordPcs(ev.d,sdf.voic);pcs.forEach((pc,i)=>vKey(g,t+i*.004,sdf.inst,T.root+sdf.oct+pc,{dur:sdf.dur,lv:sdf.lv*(i?.8:1),pan:(i-(pcs.length-1)/2)*.25}));return}
  const e=c.createGain(),f=c.createBiquadFilter();f.connect(e).connect(g.fx);
  const osc=(tp,fr,dt,stop,dest)=>{const o=c.createOscillator();o.type=tp;o.frequency.value=fr;o.detune.value=dt||0;o.connect(dest||f);o.start(t);o.stop(stop);return o};
  if(type==='rave'){
    f.type='lowpass';f.Q.value=3;f.frequency.setValueAtTime(5200,t);f.frequency.exponentialRampToValueAtTime(500,t+.16);
    e.gain.setValueAtTime(.085,t);e.gain.setTargetAtTime(0,t+.06,.05);
    chordPcs(ev.d,'triad').forEach(pc=>{osc('sawtooth',mtof(T.root+36+pc),-8,t+.5);osc('sawtooth',mtof(T.root+36+pc),8,t+.5)});
  }else if(type==='rhodes'){
    f.type='lowpass';f.frequency.value=3200;f.Q.value=.5;e.gain.setValueAtTime(.11,t);e.gain.setTargetAtTime(0,t+.02,.3);
    const pcs=chordPcs(ev.d,'seventh');
    [T.root+24+pcs[0],...pcs.slice(1).map(p=>T.root+36+p)].forEach(m=>{osc('sine',mtof(m),3,t+1.8);
      const h=c.createGain();h.gain.setValueAtTime(.4,t);h.gain.setTargetAtTime(0,t,.09);h.connect(f);osc('sine',mtof(m)*2,0,t+1.8,h)});
  }else if(type==='hoover'){
    f.type='lowpass';f.frequency.value=2600;f.Q.value=1.5;const f0=mtof(T.root+36+chordPcs(ev.d,'triad')[0]),hold=3*sd;
    e.gain.setValueAtTime(0,t);e.gain.setTargetAtTime(.075,t,.01);e.gain.setTargetAtTime(0,t+hold,.05);
    [[-28,1],[0,1],[28,1],[0,.5]].forEach(([dt,m])=>{const o=osc('sawtooth',f0*m,dt,t+hold+.5);o.frequency.setValueAtTime(f0*m*.5,t);o.frequency.exponentialRampToValueAtTime(f0*m,t+.1)});
  }else{
    f.type='bandpass';f.frequency.value=2200;f.Q.value=6;const f0=mtof(T.root+48+chordPcs(ev.d,'triad')[0]);
    e.gain.setValueAtTime(.16,t);e.gain.setTargetAtTime(0,t+.01,.07);osc('square',f0,0,t+.6);osc('square',f0*1.414,0,t+.6);
  }
}
function vRiff(g,t,ev,sd){const rf=RIFF[T.inst.riff];vKey(g,t,T.inst.riff,T.root+rf.oct+ev.semi,{dur:rf.sus?ev.len*sd:rf.dur,lv:rf.lv,rel:rf.sus?.12:.15,loop:!!rf.sus,pan:.15})}
function vAtmo(g,t,dur){const id=T.inst.atmo,m=SM(id);if(!id||!m)return;vSmp(g,t,id,m[6]?fitKey(m[6]):null,{loop:true,dur:dur-.4,gain:m[6]?.15:.09,att:1.2,rel:.5,dest:g.pad})}
function vFx(g,t,name,sd,tb){
  const c=g.ctx,F=T.fx,play=(id,o,at)=>id&&SM(id)&&vSmp(g,at==null?t:at,id,o.midi,o);
  const nz=(f,e,stop)=>{const s=c.createBufferSource();s.buffer=g.noise;s.loop=true;s.connect(f);f.connect(e);s.start(t);s.stop(stop)};
  if(name==='crash'||name==='impact'){
    if(name==='impact')play(F.impact,{gain:.55,dest:g.fx});
    if(!play(F.crash,{gain:.26,dest:g.fx})){const e=c.createGain(),f=c.createBiquadFilter();f.type='highpass';f.frequency.value=6000;e.gain.setValueAtTime(.2,t);e.gain.setTargetAtTime(0,t,.45);e.connect(g.fx);nz(f,e,t+2.6)}
  }else if(name==='sub'){const o=c.createOscillator(),e=c.createGain();o.frequency.setValueAtTime(120,t);o.frequency.exponentialRampToValueAtTime(32,t+1.4);
    e.gain.setValueAtTime(0,t);e.gain.setTargetAtTime(.5,t,.01);e.gain.setTargetAtTime(0,t+1,.3);o.connect(e);e.connect(g.bass);o.start(t);o.stop(t+2.8)
  }else if(name==='riser'){const id=F.riser;
    if(id&&SM(id)&&g.buf(id)){const pk=SM(id)[10];play(id,{gain:.3,dest:g.fx},Math.max(t,tb-pk))}
    else{const d=tb-t,e=c.createGain(),f=c.createBiquadFilter();f.type='bandpass';f.Q.value=2;f.frequency.setValueAtTime(300,t);f.frequency.exponentialRampToValueAtTime(7000,t+d);
      e.gain.setValueAtTime(0,t);e.gain.linearRampToValueAtTime(.2,t+d);e.gain.setTargetAtTime(0,t+d,.01);e.connect(g.fx);nz(f,e,t+d+.1)}
  }else if(name==='rev'){const id=F.crash;if(id&&g.rbuf(id)){const d=SM(id)[5];vSmp(g,Math.max(t,tb-d),id,null,{rev:1,gain:.22,att:Math.min(1.5,d*.6),dest:g.fx})}
  }else if(name==='rewind'){play(F.rewind,{gain:.6,dest:g.thru})
  }else if(name==='style'){const id=F.style[(tb||0)%F.style.length];
    if(id==='siren'||!SM(id)){const d=8*sd,o=c.createOscillator(),e=c.createGain(),f=c.createBiquadFilter();o.type='square';f.type='lowpass';f.frequency.value=1800;o.connect(f).connect(e);
      o.frequency.setValueAtTime(620,t);for(let k=1;k<=4;k++)o.frequency.exponentialRampToValueAtTime(k%2?1150:620,t+k*d/4);
      e.gain.setValueAtTime(0,t);e.gain.setTargetAtTime(.05,t,.02);e.gain.setTargetAtTime(0,t+d,.04);e.connect(g.fx);o.start(t);o.stop(t+d+.3)}
    else{const m=SM(id);play(id,{gain:m[4]==='gong'||m[4]==='timp'?.4:.3,dest:g.fx,midi:m[4]==='timp'?fitKey(m[6]):null})}
  }
}
const LOOPCTX={drums:'full',bass:1,pad:1,stab:1,riff:1,atmo:0,gap:0};
function stepCtx(g,pos){
  const bar=(pos>>4)&7,st=pos&15;
  if(g.mode==='loop')return {bar,st,o:LOOPCTX,pat:T.pats[T.pat],ph:null};
  const ph=T.song[pos>>7];if(!ph)return null;
  const o=ph.bars&&ph.bars[bar]?Object.assign({},ph,ph.bars[bar]):ph;
  return {bar,st,o,pat:T.pats[o.pat],ph};
}
function barAuto(g,t,X,sd){
  const d=X.o.drums,hp=g.bhp.frequency,lp=g.blp.frequency,P8=128*sd,first=X.bar===0;
  if(first)g.gapG.gain.setTargetAtTime(1,t,.002);
  if(d==='lp'){if(first){lp.cancelScheduledValues(t);lp.setValueAtTime(260,t);lp.exponentialRampToValueAtTime(16000,t+P8)}hp.setTargetAtTime(20,t,.03)}
  else if(d==='roll'){if(first){hp.cancelScheduledValues(t);hp.setValueAtTime(40,t);hp.exponentialRampToValueAtTime(700,t+P8*.9)}lp.setTargetAtTime(20000,t,.03)}
  else{hp.cancelScheduledValues(t);lp.cancelScheduledValues(t);hp.setTargetAtTime(d==='tops'?1500:20,t,.03);lp.setTargetAtTime(20000,t,.03)}
}
function schedStep(g,pos,t,live){
  const X=stepCtx(g,pos);if(!X)return false;
  const {bar,st,o,pat,ph}=X,sd=60/P.bpm/4,B=g.B,key=bar*16+st;
  if(st===0)barAuto(g,t,X,sd);
  const gapAt=ph&&ph.gap?128-ph.gap:999,inGap=key>=gapAt;
  if(key===gapAt){g.gapG.gain.setTargetAtTime(0,t,.008);g.b.amp.gain.setTargetAtTime(0,t,.01)}
  const cell=o.drums==='none'||inGap?{rest:true}:(o.drums==='roll'&&ph.roll[bar])?ph.roll[bar][st]:pat.chop[bar][st];
  const base=(P.bpm/B.bpm)*Math.pow(2,P.tune/12),pitched=Math.abs(P.tune)>.01;let vis=-1;
  if(cell==null){const L=g.last;
    if(L){L.s=(L.s+(L.rev?15:1))%16;vis=L.s;
      if(pitched){const len=B.sd/base;vBrk(g,t,L.s,{rate:base,v:L.v,rev:L.rev,gate:len<sd?len:0,max:8*sd})}}
  }else if(cell.rest){choke(g,'cur',t);g.last=null;vis=-2}
  else{const rate=base*Math.pow(2,(cell.p||0)/12),n=cell.roll>1?cell.roll:1,len=B.sd/rate;
    for(let k=0;k<n;k++){const gate=n>1?Math.min(sd/n,len):((pitched||cell.p)&&len<sd?len:0);
      vBrk(g,t+k*sd/n,cell.s,{rate,v:(cell.v||1)*(n>1?.7+.3*k/(n-1):1),rev:cell.rev,gate,max:8*sd})}
    g.last={s:cell.s,rev:!!cell.rev,v:cell.v||1};vis=cell.s}
  if(!inGap){
    const bn=pat.bassAt[key];if(bn&&o.bass)vBass(g,t,bn,sd);
    if(st===0&&o.pad&&T.inst.pad&&T.padAt[bar])vPad(g,t,T.padAt[bar],sd);
    if(o.stab&&T.inst.stab&&pat.stabAt[key])vStab(g,t,pat.stabAt[key],sd);
    if(o.riff&&T.inst.riff&&T.riffAt[key])vRiff(g,t,T.riffAt[key],sd);
  }
  if(ph){if(st===0){
      if(bar===0){ph.fxIn.forEach(n=>vFx(g,t,n,sd,pos>>7));if(ph.atmo&&T.inst.atmo)vAtmo(g,t,(128-ph.gap)*sd)}
      if(bar===4){const tb=t+(64-ph.gap)*sd;ph.fxOut.forEach(n=>vFx(g,t,n,sd,tb));if(ph.fxMid)vFx(g,t,'style',sd,(pos>>7)+1)}
      if(bar===6&&ph.rewind)vFx(g,t,'rewind',sd)}}
  else if(T.fxAt[key])T.fxAt[key].forEach(n=>vFx(g,t,n,sd,n==='style'?0:t+64*sd));
  if(live)vq.push({t,pos,s:vis,pat:o.pat||T.pat});
  return true;
}
function ensureCtx(){if(!ctx){const AC=window.AudioContext||window.webkitAudioContext;ctx=new AC({latencyHint:'interactive'})}if(ctx.state!=='running')ctx.resume();return ctx}
function tick(){
  const ahead=document.hidden?1.6:.2;
  while(!endAt&&nextT<ctx.currentTime+ahead){if(!schedStep(G,nextPos,nextT,true)){endAt=nextT+2.2;break}nextT+=60/P.bpm/4;nextPos++}
  if(endAt&&ctx.currentTime>endAt){startPh=0;stop()}
}
async function start(){
  ensureCtx();await ready;if(!T||playing)return;
  if(G)G.kill();G=makeGraph(ctx,P.mode);vq=[];endAt=0;nextPos=P.mode==='song'?startPh*128:0;nextT=ctx.currentTime+.1;playing=true;timer=setInterval(tick,25);tick();requestAnimationFrame(frame);uiPlay();
}
function stop(){playing=false;clearInterval(timer);if(G){G.kill();G=null}vq=[];curPos=-1;visSlice=-1;endAt=0;uiPlay();markStep();drawLCD();renderSong()}
function restart(){if(!playing)return;clearInterval(timer);if(G)G.kill();G=makeGraph(ctx,P.mode);vq=[];endAt=0;nextPos=P.mode==='song'?startPh*128:0;nextT=ctx.currentTime+.1;timer=setInterval(tick,25);tick()}

/* ================= UI ================= */
const say=t=>{$('#bayMsg').textContent=t};
const code=()=>T.style+'-'+T.seed.toString(16)+'-c'+Math.round(P.chop*100);
const fmtT=s=>Math.floor(s/60)+':'+String(Math.round(s%60)).padStart(2,'0');
function syncAll(){
  $('#tName').textContent=T.name;$('#tCat').textContent='CHP-'+T.seed.toString(16).toUpperCase().padStart(6,'0')+' / '+T.style.toUpperCase()+' / SIDE A';
  $('#rKey').textContent=NOTES[T.root%12]+' '+MODE[T.scale];
  const i=T.inst;$('#tSnd').textContent='BASS '+BASS[i.bass].n+(i.pad?' \u00b7 PAD '+PAD[i.pad].n:'')+(i.stab?' \u00b7 KEYS '+STAB[i.stab].n:'')+(i.riff?' \u00b7 LEAD '+RIFF[i.riff].n:'');
  $$('#styles .chip').forEach(b=>{const on=b.dataset.style===P.style;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on)});
  $$('#modes .chip').forEach(b=>{const on=b.dataset.mode===P.mode;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on)});
  $('#songSec').hidden=P.mode!=='song';$('#bounce').textContent=P.mode==='song'?'SAVE THE SONG AS MP3':'SAVE 8 BARS AS MP3';
  $('#outMsg').textContent=P.mode==='song'?'Renders the whole arrangement with the current settings. A full song can take a minute on a phone.':'Renders the eight-bar loop with the current settings.';
  syncFaders();syncSrc();renderBars();renderGrid();renderPads();renderSong();drawLCD();
  try{location.replace('#'+code())}catch(e){}
}
function syncFaders(){
  const set=(id,v,txt)=>{$('#f'+id).value=v;$('#o'+id).textContent=txt};
  set('Tempo',P.bpm,P.bpm);set('Chop',Math.round(P.chop*100),Math.round(P.chop*100));set('Tune',P.tune,(P.tune>0?'+':'')+P.tune);
  set('Grit',Math.round(P.grit*100),Math.round(P.grit*100));const fx=Math.round(P.filter*100);set('Filter',fx,Math.abs(fx)<5?'OFF':fx<0?'LP '+(-fx):'HP '+fx);
  set('Space',Math.round(P.space*100),Math.round(P.space*100));$('#rBpm').textContent=P.bpm;
}
function syncSrc(){$('#rBrk').textContent=T.src.name;const s=$('#srcSel');s.value=P.srcSel;$('#srcNow').textContent=T.src.name+(T.brk.k==='kit'?' \u00b7 '+T.brk.groove.name.toUpperCase()+' GROOVE \u00b7 '+T.brk.tone.toUpperCase():'')}
function renderBars(){
  const el=$('#bars');if(!el.children.length)for(let i=0;i<8;i++){const b=document.createElement('button');b.textContent=i+1;b.setAttribute('aria-label','Show bar '+(i+1));
    b.onclick=()=>{viewBar=i;sel=-1;setFollow(false);renderBars();renderGrid()};el.append(b)}
  const live=curPos<0?-1:(curPos>>4)&7;[...el.children].forEach((b,i)=>{b.classList.toggle('view',i===viewBar);b.classList.toggle('live',i===live)});
  $$('#abSel .mini').forEach(b=>{const on=b.dataset.pat===viewPat;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on)});
}
function setFollow(v){follow=v;const b=$('#follow');b.classList.toggle('on',v);b.setAttribute('aria-pressed',v)}
let cells=[],bcells=[],xcells=[],livePat='A';
function renderGrid(){
  const rc=$('#rowChop'),rb=$('#rowBass'),rx=$('#rowStab'),ty=T.src.types,pat=T.pats[viewPat],bar=pat.chop[viewBar];
  if(!cells.length)for(let i=0;i<16;i++){
    const c=document.createElement('button');c.onclick=()=>{sel=sel===i?-1:i;setFollow(false);renderGrid()};rc.append(c);cells.push(c);
    const b=document.createElement('div');b.className='b';b.append(document.createElement('i'));rb.append(b);bcells.push(b);
    const x=document.createElement('div');x.className='x';rx.append(x);xcells.push(x)}
  let cur=null,left=0;
  for(let j=0;j<viewBar*16;j++){const n=pat.bassAt[j];if(n){cur=n;left=n.len}if(left>0)left--;else cur=null}
  for(let i=0;i<16;i++){const x=bar[i],c=cells[i];
    c.className='c'+(x==null?' hold':x.rest?' rest':' '+ty[x.s]+(x.rev?' rev':'')+(x.roll>1?' roll':''))+(i===sel?' sel':'');
    c.innerHTML='';const sp=document.createElement('span');sp.textContent=x==null?'\u2013':x.rest?'\u00b7':HEX[x.s];c.append(sp);
    c.setAttribute('aria-label','Step '+(i+1)+': '+(x==null?'hold':x.rest?'rest':'slice '+HEX[x.s]+(x.rev?' reversed':'')+(x.roll>1?' roll':'')));
    const key=viewBar*16+i,n=pat.bassAt[key];let on=false;if(n){cur=n;left=n.len;on=true}
    const bi=bcells[i].firstChild;if(cur&&left>0){bi.hidden=false;bi.className=on?'on':'';bi.style.bottom=(4+(cur.semi+5)/17*26)+'px';left--}else{bi.hidden=true;cur=null}
    xcells[i].className='x'+(pat.stabAt[key]&&T.inst.stab?' stab':T.riffAt[key]&&T.inst.riff?' fx':'');
  }
  $('#padHint').textContent=sel<0?'Pads play the sixteen slices of the break. To edit, tap a step in the chops lane, then hit a pad to drop that slice in.':'Step '+(sel+1)+' of bar '+(viewBar+1)+', pattern '+viewPat+' selected. Hit a pad to place a slice, or use Rest, Hold, Roll or Rev.';
  $$('#tools button').forEach(b=>b.disabled=sel<0);
  markStep();
}
function markStep(){const st=curPos<0||((curPos>>4)&7)!==viewBar||livePat!==viewPat?-1:curPos&15;for(let i=0;i<cells.length;i++){const on=i===st;cells[i].classList.toggle('now',on);bcells[i].classList.toggle('now',on);xcells[i].classList.toggle('now',on)}}
let pads=[];
function renderPads(){
  const el=$('#pads'),ty=T.src.types,nm={K:'KICK',S:'SNARE',G:'GHOST',H:'HAT'};
  if(!pads.length)for(let i=0;i<16;i++){const p=document.createElement('button');p.onpointerdown=e=>{e.preventDefault();padHit(i)};p.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();padHit(i)}};el.append(p);pads.push(p)}
  pads.forEach((p,i)=>{p.className='pad '+ty[i];p.innerHTML='';const s=document.createElement('small');s.textContent=nm[ty[i]];p.append(s,HEX[i]);p.setAttribute('aria-label','Slice '+HEX[i]+', '+nm[ty[i]].toLowerCase())});
}
function padHit(i){
  if(!T)return;ensureCtx();if(!G)G=makeGraph(ctx,P.mode);
  const rate=(P.bpm/G.B.bpm)*Math.pow(2,P.tune/12);vBrk(G,ctx.currentTime+.005,i,{rate,v:1,gate:G.B.sd*2/rate,max:1},'aud');flash(i);
  if(sel>=0){T.pats[viewPat].chop[viewBar][sel]={s:i,p:0,v:1};sel=(sel+1)%16;renderGrid()}
}
function flash(i){const p=pads[i];if(!p)return;p.classList.add('hit');clearTimeout(p._t);p._t=setTimeout(()=>p.classList.remove('hit'),90)}
function drawLCD(){
  if(!T)return;const cv=$('#wave'),dpr=Math.min(2,window.devicePixelRatio||1),w=cv.clientWidth||300,h=cv.clientHeight||84;
  if(cv.width!==Math.round(w*dpr)){cv.width=Math.round(w*dpr);cv.height=Math.round(h*dpr)}
  const c=cv.getContext('2d');c.setTransform(dpr,0,0,dpr,0,0);c.clearRect(0,0,w,h);
  const s=T.src,m=s.mono,ty=s.types,px=3,cols=Math.floor(w/px),per=m.length/cols,mid=(h-12)/2,sw=w/16;
  if(visSlice>=0){c.fillStyle='rgba(169,236,247,.25)';c.fillRect(visSlice*sw,0,sw,h-12)}
  for(let x=0;x<cols;x++){let pk=0;const a=Math.floor(x*per),b=Math.floor((x+1)*per);for(let i=a;i<b;i+=3){const v=Math.abs(m[i]);if(v>pk)pk=v}
    const sl=Math.min(15,Math.floor(x*px/sw)),hh=Math.max(1.5,Math.round(pk*(mid-2)/3)*3);
    c.fillStyle=sl===visSlice?'#f2ffff':(ty[sl]==='K'||ty[sl]==='S')?'#a9ecf7':'#62aebd';c.fillRect(x*px,mid-hh,px-1,hh*2)}
  c.font='13px VT323, monospace';c.textBaseline='bottom';
  for(let i=0;i<16;i++){c.fillStyle='rgba(169,236,247,.35)';c.fillRect(Math.round(i*sw),0,1,h);c.fillStyle=i===visSlice?'#f2ffff':'rgba(169,236,247,.8)';c.fillText(HEX[i],i*sw+4,h+1)}
}
let secs=[];
function renderSong(){
  if(!T||!T.song)return;const el=$('#tl');el.innerHTML='';secs=[];
  T.song.forEach((p,i)=>{const l=secs[secs.length-1];if(l&&l.sec===p.sec)l.n++;else secs.push({sec:p.sec,i,n:1})});
  const livePh=playing&&P.mode==='song'&&curPos>=0?curPos>>7:-1;
  secs.forEach(s=>{const b=document.createElement('button'),on=livePh>=s.i&&livePh<s.i+s.n;b.className='sec s-'+s.sec.replace(/\W/g,'').toLowerCase()+(on?' live':'')+(!playing&&startPh===s.i?' cue':'');
    b.style.flex=s.n+' 1 0';b.textContent=({BUILD:'\u25B2',BREAKDOWN:'BREAK'})[s.sec]||s.sec;b.setAttribute('aria-label',s.sec+', '+s.n*8+' bars. Play from here');b.onclick=()=>seek(s.i);el.append(b)});
  const bars=T.song.length*8;$('#songLen').textContent=bars+' BARS \u00b7 '+fmtT(bars*240/P.bpm);
  $('#tlFill').style.width=(livePh<0?startPh/T.song.length*100:Math.min(100,curPos/(T.song.length*128)*100))+'%';
}
function seek(i){startPh=i;if(playing&&P.mode==='song')restart();renderSong()}
function frame(){
  if(!playing)return;const now=ctx.currentTime-(ctx.outputLatency||0);let ch=false,last=curPos;
  while(vq.length&&vq[0].t<=now){const e=vq.shift();curPos=e.pos;livePat=e.pat;if(e.s>=0){visSlice=e.s;flash(e.s)}else if(e.s===-2)visSlice=-1;ch=true}
  if(ch){const bar=(curPos>>4)&7,song=P.mode==='song';
    if(follow&&(bar!==viewBar||livePat!==viewPat)){viewBar=bar;viewPat=livePat;sel=-1;renderGrid()}
    if((curPos&15)===0||follow)renderBars();markStep();drawLCD();
    $('#rBar').textContent=song?((curPos>>4)+1)+'/'+T.song.length*8:(bar+1)+'/8';
    if(song&&((curPos>>4)!==(last>>4)||last<0))renderSong()}
  requestAnimationFrame(frame);
}
function uiPlay(){const b=$('#play');b.classList.toggle('on',playing);b.setAttribute('aria-pressed',playing);b.textContent=playing?'\u25A0 STOP':'\u25B6 PLAY';if(!playing){$('#rBar').textContent=P.mode==='song'?'1/'+(T&&T.song?T.song.length*8:8):'1/8';renderBars()}}

/* ================= wiring ================= */
$('#play').onclick=()=>playing?stop():start();
$('#newTune').onclick=()=>newTune();
$('#reChop').onclick=()=>redo('chop');
$('#reBass').onclick=()=>redo('harm');
$('#reSnd').onclick=()=>redo('snd');
$('#reArr').onclick=()=>redo('arr');
$('#srcNext').onclick=()=>redo('brk');
$('#srcSel').onchange=e=>{P.srcSel=e.target.value;if(P.srcSel==='user'&&!SRC_U){P.srcSel='auto';e.target.value='auto';say('Load a break of your own first, with the button below.');return}redo('brk')};
$('#follow').onclick=()=>{setFollow(!follow);if(follow){sel=-1;renderGrid()}};
$$('#styles .chip').forEach(b=>b.onclick=()=>{P.style=b.dataset.style;P.chop=STYLES[P.style].chop;newTune()});
$$('#modes .chip').forEach(b=>b.onclick=()=>{if(P.mode===b.dataset.mode)return;const was=playing;if(was)stop();P.mode=b.dataset.mode;syncAll();uiPlay();if(was)start()});
$$('#abSel .mini').forEach(b=>b.onclick=()=>{T.pat=viewPat=b.dataset.pat;sel=-1;setFollow(P.mode==='loop');renderBars();renderGrid()});
const live=()=>{if(G)applyParams(G)};
$('#fTempo').oninput=e=>{P.bpm=+e.target.value;syncFaders();live();if(T&&T.song)$('#songLen').textContent=T.song.length*8+' BARS \u00b7 '+fmtT(T.song.length*8*240/P.bpm)};
$('#fTune').oninput=e=>{P.tune=+e.target.value;syncFaders()};
$('#fGrit').oninput=e=>{P.grit=e.target.value/100;syncFaders();live()};
$('#fFilter').oninput=e=>{P.filter=e.target.value/100;syncFaders();live()};
$('#fSpace').oninput=e=>{P.space=e.target.value/100;syncFaders();live()};
$('#fChop').oninput=e=>{P.chop=e.target.value/100;syncFaders()};
$('#fChop').onchange=()=>{if(!T)return;buildChop(T);sel=-1;renderGrid();try{location.replace('#'+code())}catch(e){}};
$$('#mixer input').forEach(i=>i.oninput=()=>{P.lv[i.dataset.ch]=i.value/100;live()});
$$('#mixer .mute').forEach(b=>b.onclick=()=>{const k=b.dataset.ch;P.mute[k]=!P.mute[k];b.setAttribute('aria-pressed',!!P.mute[k]);b.textContent=P.mute[k]?'OFF':'ON';live()});
$$('#tools button').forEach(b=>b.onclick=()=>{
  if(sel<0)return;const bar=T.pats[viewPat].chop[viewBar],x=bar[sel],t=b.dataset.tool;
  if(t==='rest')bar[sel]={rest:true};else if(t==='hold')bar[sel]=null;
  else if(x&&!x.rest){if(t==='roll')x.roll=x.roll>1?(x.roll>=4?0:x.roll+1):2;else x.rev=!x.rev}
  renderGrid()});
window.addEventListener('resize',drawLCD);
document.addEventListener('keydown',e=>{if(e.code==='Space'&&!/^(INPUT|BUTTON|SELECT|TEXTAREA|SUMMARY)$/.test(e.target.tagName)){e.preventDefault();playing?stop():start()}});
if(document.fonts&&document.fonts.ready)document.fonts.ready.then(drawLCD);

/* your own break */
function setUser(){
  const bl=Math.floor(U.full.length/U.bars),seg=U.full.subarray(U.pick*bl,(U.pick+1)*bl);
  SRC_U={name:'YOURS',mono:seg,sr:U.sr,bpm:240/(bl/U.sr),types:classify(seg,U.sr)};P.srcSel='user';
  $('#srcSel [value=user]').disabled=false;$('#uopt').hidden=false;
  const mk=(el,vals,cur,fn)=>{el.innerHTML='';vals.forEach(v=>{const b=document.createElement('button');b.className='mini'+(v===cur?' on':'');b.textContent=v;b.setAttribute('aria-pressed',v===cur);b.onclick=()=>fn(v);el.append(b,' ')})};
  mk($('#uBars'),[1,2,4],U.bars,v=>{U.bars=v;U.pick=0;setUser()});
  mk($('#uPick'),Array.from({length:U.bars},(_,i)=>i+1),U.pick+1,v=>{U.pick=v-1;setUser()});
  say(U.name+' loaded at about '+Math.round(SRC_U.bpm)+' BPM. If the chops sound out of time, change the loop length above.');
  redo('brk');
}
$('#file').onchange=async e=>{
  const f=e.target.files[0];if(!f)return;say('Reading '+f.name+'\u2026');
  try{const ab=await f.arrayBuffer(),au=await decodeAB(ab);
    if(au.duration<.4||au.duration>40)throw new Error('length');
    const n=au.length,m=new Float32Array(n);for(let ch=0;ch<au.numberOfChannels;ch++){const d=au.getChannelData(ch);for(let i=0;i<n;i++)m[i]+=d[i]/au.numberOfChannels}
    let pk=1e-6;for(let i=0;i<n;i++)pk=Math.max(pk,Math.abs(m[i]));for(let i=0;i<n;i++)m[i]*=.92/pk;
    const x=au.duration*165/240;U={full:m,sr:au.sampleRate,name:f.name,bars:x<1.5?1:x<3?2:4,pick:0};setUser();
  }catch(err){say('That file would not load. Use a WAV or MP3 loop between half a second and 40 seconds long.')}
  e.target.value='';
};

/* bounce to MP3 */
// Inside a Claude artifact, saving goes through the host. Anywhere else it is an ordinary browser download.
const browserSave={save:async({filename,data})=>{const u=URL.createObjectURL(data),l=document.createElement('a');l.href=u;l.download=filename;document.body.append(l);l.click();l.remove();setTimeout(()=>URL.revokeObjectURL(u),60000)}};
let dl=null;
(async()=>{try{dl=window.claude&&window.claude.use?await window.claude.use('downloads'):browserSave}catch(e){dl=null}if(dl)$('#outSec').hidden=false})();
const loadLame=()=>window.lamejs?Promise.resolve():new Promise((res,rej)=>{const s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/lamejs@1.2.1/lame.min.js';s.onload=res;s.onerror=()=>rej(new Error('encoder'));document.head.append(s)});
// A song is rendered one eight-bar phrase at a time and overlap-added: scheduling a whole song into one offline graph leaves thousands of idle nodes for every render block to walk.
async function renderMix(mode,prog){
  const sd=60/P.bpm/4,tail=2.4,OC=window.OfflineAudioContext||window.webkitOfflineAudioContext;
  const one=async p0=>{const off=new OC(2,Math.ceil((128*sd+tail)*SR),SR),g=makeGraph(off,mode,true);for(let a=0;a<128;a++)schedStep(g,p0+a,.02+a*sd,false);return off.startRendering()};
  if(mode!=='song'){const b=await one(0);return [b.getChannelData(0),b.getChannelData(1)]}
  const n=T.song.length,phS=Math.round(128*sd*SR),total=n*phS+Math.ceil(tail*SR)+64,L=new Float32Array(total),R=new Float32Array(total);
  for(let i=0;i<n;i++){const b=await one(i*128),l=b.getChannelData(0),r=b.getChannelData(1),o=i*phS,m=Math.min(l.length,total-o);for(let k=0;k<m;k++){L[o+k]+=l[k];R[o+k]+=r[k]}if(prog)prog(i+1,n)}
  return [L,R];
}
$('#bounce').onclick=async()=>{
  const b=$('#bounce'),msg=t=>{$('#outMsg').textContent=t};if(b.disabled||!T)return;b.disabled=true;const mode=P.mode;msg(mode==='song'?'Rendering the whole song\u2026':'Rendering eight bars\u2026');
  try{
    await ready;const [L,R]=await renderMix(mode,(i,n)=>msg('Rendering the song\u2026 section '+i+' of '+n));await loadLame();
    const n=L.length,li=new Int16Array(1152),ri=new Int16Array(1152),enc=new lamejs.Mp3Encoder(2,SR,mode==='song'?160:192),out=[];
    for(let i=0,k=0;i<n;i+=1152,k++){const m=Math.min(1152,n-i);for(let j=0;j<m;j++){li[j]=clamp(L[i+j],-1,1)*32767;ri[j]=clamp(R[i+j],-1,1)*32767}
      const d=enc.encodeBuffer(m<1152?li.subarray(0,m):li,m<1152?ri.subarray(0,m):ri);if(d.length)out.push(new Uint8Array(d));
      if(k%150===149){msg('Encoding MP3\u2026 '+Math.round(i/n*100)+'%');await new Promise(r=>setTimeout(r))}}
    const e=enc.flush();if(e.length)out.push(new Uint8Array(e));
    const name='choppage-'+T.name.toLowerCase().replace(/[^a-z0-9]+/g,'-')+'-'+P.bpm+'bpm'+(mode==='song'?'-song':'')+'.mp3';
    await dl.save({filename:name,data:new Blob(out,{type:'audio/mpeg'})});msg('Saved '+name+'.');
  }catch(err){const c=err&&err.code;msg(c==='declined'?'Save cancelled. Nothing was written.':c==='host_unavailable'?'This app cannot save files. Open the page in a browser to save the MP3.':c==='rate_limited'?'Too many saves in a row. Wait a moment and try again.':'The bounce did not finish. Try the eight-bar loop, or open the page in a desktop browser.')}
  b.disabled=false;
};

/* boot */
function boot(d){
  let seed=null;const h=(d&&d.h)||location.hash.slice(1),m=/^([a-z]+)-([0-9a-f]{1,6})(?:-c(\d{1,3}))?$/.exec(h||'');
  if(m&&STYLES[m[1]]){P.style=m[1];seed=parseInt(m[2],16);P.chop=m[3]?clamp(+m[3]/100,0,1):STYLES[P.style].chop}
  else P.chop=STYLES[P.style].chop;
  if(d&&d.mode)P.mode=d.mode;
  newTune(seed);
}
const hot=window.claude&&window.claude.hot;
if(hot&&hot.snapshot)hot.snapshot(()=>({h:T?code():'',mode:P.mode}));
if(hot&&hot.ready)hot.ready(boot);else boot((hot&&hot.data)||{});
})();
