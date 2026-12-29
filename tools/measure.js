/* 길마다 정점에 오르는 비율을 세 사람으로 잰다. 12판 설계의 표가 이 도구에서 나왔다.
     node tools/measure.js <게임 폴더> [판 수=300] [길 이름]
     예) node tools/measure.js . 500        여섯 길 모두 (3~4분)
         node tools/measure.js . 200 life   한 길만
   늘 같은 계획: 네 칸을 똑같이 채워 65세까지. 가능한 330가지를 짧게 돌려 추리고, 다른 씨앗으로 다시 잰다
   보고 바꿈: 해마다 지금 가장 값진 행동을 한 칸씩 고른다
   서툰 사람: 계획은 보고 바꾸지만 카드는 아무거나 고른다
   engine.js에 actEff(s, 행동, 몇 번째 칸)이 있으면 그 배율을 보고 고른다. 없으면(11판까지) 늘 1로 본다 */
const fs=require('fs');
const dir=process.argv[2]||'.', N=+process.argv[3]||300, only=process.argv[4];
const src=['data','jobs2','era','engine'].map(f=>fs.readFileSync(dir+'/'+f+'.js','utf8')).join('\n');
const api=new Function(src+';return {RULES,PERKS,GOALS,TRAITS_GOOD,TRAITS_BAD,ORIGINS,BOSSES,JOBS,ERAS,FIXED_ERAS,CARDS,PATHS,newRun,beginYear,commitAlloc,choose,nextEvent,advance,actionsOf,cardById,visibleChoices,locked,titleOf,slotsOf,networth,ranksNow,autoAlloc,defaultPlan,choiceChance,matches,skillCap,yearOf,working,previewAlloc,promoReady,promoLack,snap,applyFx,fastForward,actEff:typeof actEff==="function"?actEff:()=>1};')();

/* ---- 카드를 고르고 한 판을 끝까지 하는 사람 ---- */
const W={ // 길마다 수치 하나가 얼마나 값진지
  org:{skill:1.2,rep:1.6,net:1.5,fame:.1,life:.4,burn:-.6,money:.002,assets:.002,perf:1,pp:6,prog:.2},
  craft:{skill:2.5,rep:.3,net:.1,fame:.2,life:.3,burn:-.6,money:.002,assets:.002,perf:.2,pp:1,prog:8},
  biz:{skill:1.2,rep:1.4,net:1.4,fame:.3,life:.3,burn:-.6,money:.006,assets:.003,perf:1,pp:6,prog:.2},
  fame:{skill:.8,rep:.6,net:.4,fame:4,life:.3,burn:-.6,money:.002,assets:.002,perf:.1,pp:.5,prog:.5},
  wealth:{skill:.8,rep:.6,net:.4,fame:.1,life:.3,burn:-.6,money:.01,assets:.01,perf:.8,pp:3,prog:.2},
  life:{skill:.5,rep:.4,net:.2,fame:.1,life:2.5,burn:-1.2,money:.003,assets:.003,perf:.3,pp:1,prog:.1}};
const DO={go_univ:30,go_college:5,go_work:0,join_big:40,join_small:18,apply_fail:-12,go_free:-30,switch_job:-40,peak:300,retire_now:-500,retire_self:-500,quit_move:-60,close_biz:-80,found:-60,
 marry:12,baby:-6,nanny:4,leave:-20,buy_house:8,care_self:-10,divorce:-60,sick_leave:-10,collapse:-80,sabbatical:-25,coin_win:15,coin_lose:-20,move:-10,fri_refuse:0,reboss:0,found_with_rival:-50,rival_leaves:0,found_team:-50,
 fired:-80,severance:-50,honor_retire:-70,cap_up:25,pay_unit:-5,pay_small:-2,take_invest:10,sell:-80,mortgage:-5,loanshark:-20,poached:45,found_family:-40};
const DOP={biz:{found:60,found_team:90,found_with_rival:80,found_family:70,poached:-20},wealth:{coin_win:15,buy_house:25},life:{marry:40,baby:15,found:-60},fame:{go_free:0}};
function val(style,fx){ if(!fx) return 0; let v=0; const w=W[style]; for(const k in fx){ if(k==='do'){ v+=(DOP[style]&&DOP[style][fx.do]!=null)?DOP[style][fx.do]:(DO[fx.do]||0);} else if(k==='flag'){ v+=fx.flag==='hit'?(style==='fame'?200:10):fx.flag==='pet'?(style==='life'?25:5):0; } else if(w[k]!=null) v+=w[k]*fx[k]; } return v; }
function player(api){
  const PREF={org:['politics','mad','night','body','loyal','nerve'],craft:['master','lifelong','body','night','nerve','multi'],biz:['eye','mad','night','body','nerve'],fame:['speaker','body','multi','lifelong','night'],wealth:['compound','frugal','body','night','eye'],life:['family','calm','body','crisis']};
  function pickCard(s,style,R){
    const c=api.cardById(s.current); let v=api.visibleChoices(s,c).filter(x=>!api.locked(s,x.c)); if(!v.length) return null;
    if(style==='random') return v[Math.floor(R()*v.length)].i;
    if(c.id==='perk'){ const p=PREF[style]; v.sort((a,b)=>((p.indexOf(a.c.perkId)+99)%99)-((p.indexOf(b.c.perkId)+99)%99)); return v[0].i; }
    let best=null,bv=-1e9;
    for(const x of v){ const ch=x.c; let e=val(style,ch.effects);
      if(ch.check) e+=val(style,(s.stats[ch.check.stat]>=ch.check.min?ch.success:ch.fail).effects);
      else if(ch.chance!=null){ const p=api.choiceChance(s,ch)/100; e+=p*val(style,ch.success.effects)+(1-p)*val(style,ch.fail.effects); }
      if(e>bv){bv=e;best=x.i;} }
    return best; }
  const SEQ={org:['work','network','work','study','work'],craft:['work','study','craft','study','craft'],biz:['work','work','network','work','study'],fame:['work','fame','fame','study','fame'],wealth:['work','invest','work','invest','study'],life:['work','family','family','study','work']};
  function plan(s,style,R){
    const acts=api.actionsOf(s).map(a=>a[0]),al={}; const add=k=>{k=acts.includes(k)?k:'rest';al[k]=(al[k]||0)+1;}; let n=s.slots; if(!n) return al;
    if(style==='random'){for(let i=0;i<n;i++)add(acts[Math.floor(R()*acts.length)]);return al;}
    if(!acts.includes('work')){ for(let i=0;i<n;i++) add(s.stats.burn>55?'rest':i===0&&style==='life'?'family':'study'); return al; }
    if(s.stats.burn>60){add('rest');n--;} if(n>0&&s.stats.burn>85){add('rest');n--;}
    const q=SEQ[style].slice(); if(style==='org'&&s.stats.net>75)q[1]='study'; if(style==='life'&&s.stats.life>85)q[1]='study'; if(style==='wealth'&&s.age<25){q[1]='study';q[3]='study';} if(style==='biz'&&s.track!=='founder')q[1]='study';
    for(let i=0;i<n;i++)add(q[i%q.length]); return al; }
  // opt: {plan, card, onYear, onEvent, hist, tracks:true면 길에 맞게 사직}
  function run(seed,style,opt={}){
    let r=seed*31+7; const R=()=>{r=(Math.imul(r,1103515245)+12345)&0x7fffffff;return r/0x7fffffff;};
    const s=api.newRun(seed,'',opt.hist||[]); if(opt.job) s.job=opt.job; api.beginYear(s); let g=0;
    while(s.phase!=='ending'&&g++<4000){
      if(s.phase==='alloc'){ 
        if(opt.move!==false&&!s.onLeave&&s.track==='career'){
          const go=(i)=>{s.current='resign';s.phase='event';api.choose(s,i);s.result=null;s.slots=api.slotsOf(s);s.phase='alloc';};
          if(style==='biz'&&s.age>=27&&s.age<50&&s.stats.money>=api.JOBS[s.job].cost+3000&&!s.flags.closed_once) go(1);
          if(style==='fame'&&s.stats.fame>=22&&s.stats.skill>=30) go(2); }
        const al=(opt.plan||plan)(s,style,R); if(opt.onYear) opt.onYear(s,al); s.flashes.length=0; api.commitAlloc(s,al); }
      else if(s.phase==='event'){ const i=(opt.card||pickCard)(s,style,R); if(opt.onEvent) opt.onEvent(s,i); if(i==null) break; api.choose(s,i); }
      else if(s.phase==='result'){ s.flashes.length=0; api.nextEvent(s); } else break; }
    return s; }
  return {run,plan,pickCard,val,SEQ,PREF};
}

/* ---- 해마다 지금 가장 값진 행동을 한 칸씩 고르는 계획 ---- */
function adaptive(api,E){ // E(s,행동,몇 번째 칸): 효과 배율. 11판은 늘 1
  const cl=(x,a,b)=>Math.max(a,Math.min(b,x));
  return function plan(s,style){
    const acts=api.actionsOf(s).map(a=>a[0]),al={},n=s.slots,st=s.stats; if(!n) return al;
    let burn=st.burn,life=st.life,skill=st.skill,net=st.net,fame=st.fame,prog=s.prog,perf=st.rep/10,rep=st.rep; const work=acts.includes('work');
    const old=s.age>=45;
    const cost=b=>b<=35?0:b<=55?(b-35)*0.15:b<=75?3+(b-55)*0.9:21+(b-75)*3; // 피로의 값
    const lifeV=l=>l>=60?60*0.12+(l-60)*(style==='life'?0.6:0.02):l>=40?40*0.12+(l-40)*0.12:l*0.5;
    const nw=api.networth(s);
    const V=()=>{ let v=-cost(cl(burn-(s.age<40?5:s.age<50?3:1)-(life>=60?3:life<40?-7:0),0,130))+lifeV(cl(life-4-(life>35?(life-35)/12:0),0,100));
      if(style==='life'){ const e=life-4-(life-35)/12+1; v+=e>=76?14:(e-76)*0.4; }
      const sk=Math.min(skill,api.skillCap(s));
      if(style==='org'||style==='biz'){ v+=Math.min(perf,42)*0.5+Math.min(sk,60)*0.5+sk*0.1+Math.min(net,74)*0.55; }
      if(style==='craft'){ const need=[1,1,1,2,3][Math.min(4,s.best.craft)]; v+=Math.min(sk,92)*0.8+(s.mp<3?(prog>=4?4+(prog-4)*0.1:prog)*4.5*(sk>=45?1:0.4):0)+Math.min(perf,10)*0.7+perf*0.08+(rep<62?Math.min(perf,32)*0.35+Math.min(net,60)*0.1:0); }
      if(style==='fame'){ v+=fame*(st.fame>=86?1.2:3)+Math.min(sk,s.mp<2?74:55)*0.9+(s.mp<2?Math.min(prog,4)*3.2*(sk>=45?1:0.3):0)+(s.track==='career'?Math.min(perf,10)*0.6:perf*0.05); }
      if(style==='wealth'){ v+=Math.min(perf,42)*0.45+Math.min(sk,65)*0.5+Math.min(net,60)*0.25; }
      if(style==='life'){ v+=Math.min(perf,20)*0.35+Math.min(sk,45)*0.3+Math.min(net,42)*0.2; }
      return v; };
    const app=(k,i)=>{ const e=E(s,k,i);
      if(k==='work'){perf+=10*(0.5+st.skill/100)*e;burn+=8;} else if(k==='study'){skill+=(st.skill<50?4:st.skill<70?3:st.skill<85?2:.7)*e;burn+=3;}
      else if(k==='network'){net+=5*e;rep+=1;} else if(k==='fame'){fame+=(2+st.skill/35+st.rep/80)*(st.fame>=75?.5:st.fame>=50?.75:1)*e;perf-=s.track==='career'?3:0;burn+=3;}
      else if(k==='craft'){prog+=e;skill+=e;burn+=4;} else if(k==='family'){life+=Math.max(1,8*(1-life/120))*e;burn-=6*e;} else if(k==='rest'){burn-=(old?12:15)*e;}
      else if(k==='club'){net+=4;rep+=2;burn+=2;} else if(k==='part'){burn+=5;} };
    for(let c=0;c<n;c++){ let bk='rest',bv=-1e9; const b0=[burn,life,skill,net,fame,prog,perf,rep], base=V();
      for(const k of acts){ const i=al[k]||0; app(k,i); let v=V()-base; [burn,life,skill,net,fame,prog,perf,rep]=b0;
        if(k==='invest'){ v=st.money<500?-9:(style==='wealth'?5.2:style==='biz'?0:0.6)*E(s,k,i)*(s.situ==='market'?1.6:1)*(i?0.8:1)*Math.min(1,st.money/3000+0.3); }
        if(k==='part') v+=st.money<0?4:0;
        if(v>bv){bv=v;bk=k;} }
      app(bk,al[bk]||0); al[bk]=(al[bk]||0)+1; }
    return al; }; }

/* ---- 재기 ---- */
const P=player(api), adapt=adaptive(api,api.actEff);
const PATH={org:'조직',craft:'장인',biz:'창업',fame:'명성',wealth:'자산',life:'삶'}, paths=Object.keys(PATH);
const ACT=['work','study','network','fame','craft','invest','family','rest'];
const NAME={work:'업무',study:'자기계발',network:'인맥',fame:'대외 활동',craft:'대표 업적',invest:'투자',family:'가족',rest:'휴식'};
const sets=[]; (function rec(i,left,o){ if(i===ACT.length-1){ sets.push([...o,...Array(left).fill(ACT[i])]); return; } for(let k=0;k<=left;k++) rec(i+1,left-k,[...o,...Array(k).fill(ACT[i])]); })(0,4,[]);
const same=q=>s=>{ // 번아웃이 60을 넘으면 한 칸, 85를 넘으면 두 칸은 쉰다
  const acts=api.actionsOf(s).map(a=>a[0]), al={}; let n=s.slots; if(!n) return al;
  const add=k=>{ k=acts.includes(k)?k:'rest'; al[k]=(al[k]||0)+1; };
  if(!acts.includes('work')){ for(let i=0;i<n;i++) add(s.stats.burn>55?'rest':'study'); return al; }
  if(s.stats.burn>60){ add('rest'); n--; } if(n>0&&s.stats.burn>85){ add('rest'); n--; }
  const o=q.filter(x=>x!=='rest').concat(q.filter(x=>x==='rest')); for(let i=0;i<n;i++) add(o[i%4]); return al; };
const anyCard=(s,_,R)=>P.pickCard(s,'random',R);
function go(st,plan,n,seed,card){ // 좇은 길의 정점, 둘 이상, 자산 정점, 첫 층에 못 닿은 비율(%)
  let own=0,two=0,rich=0,low=0;
  for(let i=1;i<=n;i++){ const s=P.run((i+seed)*7919,st,{plan,card}); if(s.peakAt[st]) own++; if(s.peaks.length>1) two++; if(s.peakAt.wealth) rich++; if(!s.best[st]) low++; }
  const p=x=>Math.round(x/n*100); return {own:p(own),two:p(two),rich:p(rich),low:p(low)}; }
const rows=[];
for(const st of only?[only]:paths){
  const short=sets.map(q=>[q,go(st,same(q),40,0).own]).sort((a,b)=>b[1]-a[1]).slice(0,12);
  const best=short.map(([q])=>[q,go(st,same(q),200,5000).own]).sort((a,b)=>b[1]-a[1])[0][0];
  const f=go(st,same(best),N,50000), a=go(st,adapt,N,50000), r=go(st,adapt,N,50000,anyCard);
  rows.push(`| ${PATH[st]} | ${f.own}% | ${a.own}% | ${a.own-f.own>0?'+':''}${a.own-f.own}%p | ${r.own}% | ${r.low}% | ${a.two}% | ${a.rich}% | ${best.map(k=>NAME[k]).join(', ')} |`);
  if(process.stderr.isTTY) process.stderr.write(PATH[st]+' ');
}
console.log(`길마다 ${N}판, 오차 ±${Math.round(98/Math.sqrt(N))}%p\n\n| 길 | 늘 같은 계획 | 보고 바꿈 | 바꾸는 이득 | 서툰 사람 | 서툰 사람이 1층에 못 닿음 | 정점 둘 이상 | 자산 정점 | 가장 좋은 같은 계획 |\n|---|---|---|---|---|---|---|---|---|\n`+rows.join('\n'));
