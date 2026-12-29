/* 12판 규칙별 시험. 규칙 하나마다 설계의 숫자가 그대로 나오는지 본다.
     node tools/rules.js [게임 폴더=.]   틀린 것이 있으면 끝에 적고 1로 끝난다 */
const fs=require('fs'), dir=process.argv[2]||'.';
const src=['data','jobs2','era','engine'].map(f=>fs.readFileSync(dir+'/'+f+'.js','utf8')).join('\n');
const G=new Function(src+';return {RULES,SITU,CARDS,newRun,beginYear,commitAlloc,choose,nextEvent,actEff,drawSitu,previewAlloc,ranksNow,yearEnd,doAct,promoLack,cardById,visibleChoices,locked,networth};')();
let bad=0,cnt=0;
const near=(a,b,e)=>Math.abs(a-b)<=(e==null?1e-9:e);
function ok(name,v,info){ cnt++; if(!v){ bad++; console.log('틀림: '+name+(info!=null?' ('+JSON.stringify(info)+')':'')); } }
/* 특성 없는 35세 직장인. 사건이 끼어들지 않게 줄을 비우고 행동 효과만 본다 */
function person(o={}){ const s=G.newRun(1,'시험',[]); Object.assign(s,{age:35,born:1985,origin:'civil',traits:[],perks:[],track:'career',stage:2,job:'office',company:'회사',salary:4000,boss:'',everJoined:true,situ:'none',nextSitu:'none',situN:1,rut:0,mp:3,prog:0,nextPerk:99,slots:4,phase:'alloc',yearPerf:0,queue:[],era:null,fixed:null,lastAlloc:null,lastAllocTrack:null},o);
  s.stats=Object.assign({skill:40,rep:20,net:20,fame:20,life:50,burn:50,money:10000},o.stats); return s; }
/* 해말 계산이 섞이지 않게 행동 직후의 값을 잡는다: 사건 하나를 미리 줄에 넣어 거기서 멈춘다 */
function after(s,al){ s.age=s.nextPerk=35; s.perks=s.perks||[]; G.commitAlloc(s,al); return s; }

/* 1. 사정 */
{ const s=person(), E=(si,k,tr)=>{ s.situ=si; return G.actEff(s,k,0); };
  const want={big:{work:1.6,rest:.6,family:.6},move:{network:2,work:.7},quiet:{study:1.6,craft:2,fame:.5},buzz:{fame:2,craft:.5},market:{work:.8},home:{family:1.6,work:.8},none:{}};
  for(const si in want) for(const k of ['work','study','network','fame','craft','family','rest','invest']) ok('사정 '+si+' '+k,near(E(si,k),want[si][k]||1),E(si,k));
  const n={},r=person(); for(let i=0;i<40000;i++){ const k=G.drawSitu(r); n[k]=(n[k]||0)+1; }
  for(const k in want) ok('확률 '+k,near(n[k]/400,k==='none'?25:12.5,.8),n[k]/400);
  const b=G.newRun(7,'',[]); const seq=[]; for(let i=0;i<8;i++){ const pn=b.nextSitu, fresh=i%2===0; G.beginYear(b); seq.push(b.situ); if(fresh&&i) ok('예고한 사정이 온다',b.situ===pn); }
  for(let i=0;i<8;i+=2) ok('두 해 동안 그대로',seq[i]===seq[i+1],seq); }
/* 투자 운: 같은 씨앗에서 견준다 */
{ let up=0,dn=0; for(let i=0;i<3000;i++){ const a=after(person({seed:i*7919}),{invest:1,rest:3}).stats.money, b=after(person({seed:i*7919,situ:'market'}),{invest:1,rest:3}).stats.money; if(b>a) up++; if(b<a) dn++; }
  ok('장이 서는 때 투자는 나빠지지 않는다',dn===0,dn); ok('장이 서는 때 투자가 좋아진다',up>500,up); }

/* 2. 몰아넣기 */
{ const s=person(), row=k=>[0,1,2,3].map(i=>G.actEff(s,k,i));
  ok('업무 100/70/40/20',String(row('work'))==='1,0.7,0.4,0.2',row('work')); ok('가족 100/90/75/60',String(row('family'))==='1,0.9,0.75,0.6',row('family'));
  ok('업무 4칸 성과',near(after(person(),{work:4}).yearPerf,9*2.3,1e-6)); ok('번아웃은 줄지 않는다',after(person({stats:{burn:0}}),{work:4}).stats.burn===32);
  ok('대표 업적 진행',after(person(),{craft:3,rest:1}).prog===2.1); ok('인맥 2칸',after(person({stats:{net:20}}),{network:2,rest:2}).stats.net===Math.round(20+5*1.7));
  ok('쓰는 돈은 그대로',after(person(),{network:2,rest:2}).stats.money===9800); }

/* 3. 익숙함 */
{ const al={work:2,study:1,rest:1}, s=person(), rut=[],m=[];
  for(let y=0;y<8;y++){ s.phase='alloc'; s.queue=[]; s.onLeave=false; after(s,al); rut.push(s.rut); m.push(+G.actEff(s,'work',0).toFixed(2)); }
  ok('셋째 해부터 15%씩, 60%까지',String(m)==='1,1,0.85,0.7,0.55,0.4,0.4,0.4',m);
  ok('휴식과 가족은 그대로',G.actEff(s,'rest',0)===1&&G.actEff(s,'family',0)===1);
  after(s,{work:1,study:1,rest:2}); ok('한 칸만 바꿔도 처음으로',s.rut===0);
  const b=(last)=>after(person({lastAlloc:last,lastAllocTrack:'career'}),{work:2,rest:2}).stats.burn; ok('이어 가는 해 번아웃 -2',b({rest:2,work:2})===b({work:3,rest:1})-2);
  ok('처지가 바뀌면 새 계획',after(person({lastAlloc:al,lastAllocTrack:'founder',rut:3}),al).rut===0);
  let g=0,l=0; for(let i=0;i<300;i++){ const q={invest:1,rest:3}, f=r=>after(person({seed:i*7919,lastAlloc:q,lastAllocTrack:'career',rut:r}),q).stats.money-10000, a=f(0), z=f(4); if(a>0){ if(!near(z,a*.4,1)) g++; } else if(z!==a) l++; }
  ok('투자 이익은 줄고 손실은 그대로',g===0&&l===0,[g,l]); }

/* 계획 미리보기가 실제 계산과 맞는지. 사건과 해말 운이 없는 값만 본다 */
{ let n=0,miss=[]; const plans=[{work:4},{work:2,study:1,rest:1},{work:1,family:2,rest:1},{network:2,fame:1,rest:1},{work:1,craft:2,family:1}];
  for(const si in G.SITU) for(const al of plans) for(const r of [null,0,3]){ const o={situ:si,rut:r||0,rival:null,stats:{burn:60,life:62,money:10000}}; if(r!=null){ o.lastAlloc=al; o.lastAllocTrack='career'; }
    const s=person(o), pv=G.previewAlloc(s,al), cards=G.CARDS.splice(0); s.nextPerk=99; G.commitAlloc(s,al); G.CARDS.push(...cards); n++;
    if(!s.summary||s.summary.grade!==pv.grade||Math.abs(s.stats.burn-pv.burnEnd)>1||Math.abs(s.stats.life-pv.lifeEnd)>1) miss.push([si,al,r,pv.grade,s.summary&&s.summary.grade,pv.burnEnd,s.stats.burn,pv.lifeEnd,s.stats.life]); }
  ok('미리보기와 실제가 같다 '+n+'가지',!miss.length,miss.slice(0,3)); }

/* 4. 정점의 두 기둥 */
{ const top=(p,o)=>G.ranksNow(person(o))[p];
  const c=(rep,mp)=>top('craft',{mp:mp,stats:{skill:90,rep:rep}}); ok('장인 평판 55',c(55,3)===5&&c(54,3)===4,[c(55,3),c(54,3)]);
  const f=(mp,fame)=>top('fame',{mp:mp,flags:{hit:true},stats:{fame:fame}}); ok('명성 대표 업적 1',f(1,88)===5&&f(0,88)===4&&f(0,75)===4,[f(1,88),f(0,88)]);
  const l=(nw,net)=>top('life',{lifeYears:33,stats:{life:80,money:nw,net:net}}); ok('삶 순자산과 인맥',l(15000,30)===5&&l(14999,30)===4&&l(15000,29)===4); }

/* 5. 회사 돈과 내 돈 */
{ const firm=(o={})=>person(Object.assign({track:'founder',stage:2,firm:{status:'open',top:2},firmCash:0,rival:null},o));
  let win=0,lose=0; for(let i=0;i<60;i++){ const s=firm({seed:i*7919,yearPerf:40}); G.yearEnd(s); const p=s.stats.money-10000+s.firmCash; if(near(s.stats.money-10000,p*.15,1)&&s.firmCash>0) win++; }
  ok('흑자의 15%만 내 돈',win===60,win);
  const a=firm({yearPerf:0,firmCash:50000}); G.yearEnd(a); ok('적자는 금고에서 먼저',a.stats.money===10000&&a.firmCash<50000,[a.stats.money,a.firmCash]);
  const b=firm({yearPerf:0,firmCash:100}), b2=firm({yearPerf:0,firmCash:0}); G.yearEnd(b); G.yearEnd(b2); ok('금고가 비면 내 돈에서',b.firmCash===0&&b.stats.money===b2.stats.money+100,[b.stats.money,b2.stats.money]);
  const need=G.RULES.profitUnit[2]*.5, lack=(m,v)=>G.promoLack(firm({firmCash:v,stats:{money:m,net:99,rep:99,skill:99}})).length;
  ok('현금 조건은 합쳐서',lack(need/2,need/2)===0&&lack(need/2,need/2-1)===1);
  const g=firm({pp:7,yearPerf:40,firmCash:90000,stats:{net:80,rep:80,money:10000}}); G.yearEnd(g); ok('크는 돈은 금고에서',g.stage===3&&g.stats.money>=10000,[g.stage,g.stats.money]);
  const s=firm({firmCash:40000}); G.doAct(s,'sell'); ok('팔면 금고의 절반',s.stats.money===10000+G.RULES.profitUnit[2]*3+20000&&s.firmCash===0,s.stats.money);
  const c=firm({firmCash:40000}); G.doAct(c,'close_biz'); ok('접어도 금고의 절반',c.stats.money===30000&&c.firmCash===0,c.stats.money);
  const iv=firm(); G.doAct(iv,'take_invest'); ok('투자금은 금고로',iv.stats.money===10000&&iv.firmCash===G.RULES.profitUnit[2]*2,[iv.stats.money,iv.firmCash]);
  const debt=v=>{ const x=firm({yearPerf:40,firmCash:v,stats:{money:-30000}}); G.yearEnd(x); return x; };
  ok('폐업은 내 돈과 금고를 합쳐서',debt(60000).track==='founder'&&debt(0).track==='rest'&&debt(0).firmCash===0); }

console.log(bad?`${cnt}개 중 ${bad}개 틀림`:`${cnt}개 모두 맞음`); process.exit(bad?1:0);
