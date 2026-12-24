/* الحسابات: كل الأرقام بتتحسب هنا من السجلات الأصلية، ومفيش رصيد بيتخزن */
(function(root){
const TYPES={
 collect:{n:'تحصيل من عميل',p:'C',cash:1},
 pay:{n:'سداد لمورد',p:'S',cash:-1},
 direct:{n:'عميل دفع لمورد على طول',p:'C',p2:'S',cash:0},
 expense:{n:'مصروف',cash:-1},
 draw:{n:'مسحوبات شخصية',cash:-1},
 discC:{n:'خصم لعميل',p:'C',cash:0},
 discS:{n:'خصم من مورد',p:'S',cash:0},
 payout:{n:'صرف لعميل',p:'C',cash:-1},
 receive:{n:'استلام من مورد',p:'S',cash:1},
 transfer:{n:'تحويل بين حساباتي',cash:0,tr:1},
 fund:{n:'إيداع / تمويل مني',cash:1},
 income:{n:'إيراد آخر',cash:1},
 bounce:{n:'شيك ارتد',cash:0},
 adjIn:{n:'زيادة في الجرد',cash:1},
 adjOut:{n:'عجز في الجرد',cash:-1}
};
// d: أثرها على الرصيد، st: أثرها على المخزن، pl: أثرها على المبيعات
const IT={sale:{n:'بيع',f:'فاتورة بيع',d:1,k:'C',st:-1,pl:1},buy:{n:'شرا',f:'فاتورة شرا',d:-1,k:'S',st:1,pl:0},sret:{n:'مرتجع بيع',f:'مرتجع بيع',d:-1,k:'C',st:1,pl:-1},bret:{n:'مرتجع شرا',f:'مرتجع شرا',d:1,k:'S',st:-1,pl:0}};
const CASH='a_cash';
const N=x=>{const v=+x;return isFinite(v)?v:0};
const num=s=>{ // أرقام عربي أو إنجليزي
 if(typeof s==='number')return s;
 s=String(s??'').replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[۰-۹]/g,d=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/٫/g,'.').replace(/[,،٬\s]/g,'');
 return s===''?NaN:+s;
};
const norm=s=>String(s??'').trim().replace(/\s+/g,' ').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/[ًٌٍَُِّْـ]/g,'').toLowerCase();
const hash=s=>{let a=5381,b=52711;for(const c of s){const x=c.codePointAt(0);a=(a*33^x)>>>0;b=(b*31^x)>>>0}return a.toString(36)+b.toString(36)};
const lineTotal=l=>N(l.qty)*N(l.price)-N(l.disc);
const invTotal=i=>i.lines.reduce((s,l)=>s+lineTotal(l),0);
const days=(a,b)=>Math.round((Date.parse(b)-Date.parse(a))/864e5);

function compute(recs,openDate,today){
 const all=Object.values(recs).filter(r=>!r.del);
 const parties={},accounts={},inv=[],mov=[],rem=[],qty=[],rec=[];
 for(const r of all){
  if(r.k==='party')parties[r.id]={...r,rows:[],net:(r.kind==='S'?-1:1)*N(r.open),lastPay:null};
  else if(r.k==='acct')accounts[r.id]={...r,bal:N(r.open)};
  else if(r.k==='inv')inv.push(r);
  else if(r.k==='mov')mov.push(r);
  else if(r.k==='rem')rem.push(r);
  else if(r.k==='qty')qty.push(r);
  else if(r.k==='rec')rec.push(r);
 }
 if(!accounts[CASH])accounts[CASH]={id:CASH,k:'acct',name:'الخزينة',open:0,bal:0,ord:0};
 const byDate=(a,b)=>(a.date||'9999').localeCompare(b.date||'9999')||(a.no||0)-(b.no||0);
 inv.sort(byDate);mov.sort(byDate);
 // الأصناف ومتوسط التكلفة
 const items={};
 const it=n=>items[norm(n)]||(items[norm(n)]={name:n,bq:0,bv:0,sq:0,sv:0,lastBuy:null});
 for(const i of inv)for(const l of i.lines){const x=it(l.item);
  const q=N(l.qty)+N(l.bonus),v=lineTotal(l),t=IT[i.type];
  if(t.pl){x.sq+=t.pl*q;x.sv+=t.pl*v}else{x.bq+=t.st*q;x.bv+=t.st*v;if(i.type==='buy'){x.gq=(x.gq||0)+q;x.gv=(x.gv||0)+v;if(N(l.qty))x.lastBuy={price:v/N(l.qty),date:i.date,party:i.party}}}}
 for(const x of Object.values(items)){x.avg=x.bq>0?x.bv/x.bq:x.gq?x.gv/x.gq:0;x.cost=x.sq*x.avg;x.profit=x.sv-x.cost;x.stock=x.bq-x.sq;x.stockVal=x.stock*x.avg}
 const months={};
 const m=d=>{const k=(d||'').slice(0,7)||'—';return months[k]||(months[k]={sales:0,cost:0,discC:0,discS:0,exp:0,inc:0,draw:0,fund:0})};
 const push=(pid,row)=>{const p=parties[pid];if(!p)return;p.net+=row.d;p.rows.push(row)};
 for(const i of inv){
  i.total=invTotal(i);
  const t=IT[i.type];i.cost=0;if(t.pl){i.cost=i.lines.reduce((s,l)=>s+(N(l.qty)+N(l.bonus))*it(l.item).avg,0);const x=m(i.date);x.sales+=t.pl*i.total;x.cost+=t.pl*i.cost}
  push(i.party,{date:i.date,d:t.d*i.total,ref:i,o:0});
 }
 for(const v of mov){const a=N(v.amount),t=v.type,x=m(v.date);
  const ac=accounts[v.acct]||accounts[CASH];
  if(t==='transfer'){if(accounts[v.acct])accounts[v.acct].bal-=a;if(accounts[v.acct2])accounts[v.acct2].bal+=a;continue}
  if(t==='bounce'){push(v.party,{date:v.date,d:a,ref:v,o:1});if(v.party2)push(v.party2,{date:v.date,d:-a,ref:v,o:1});else ac.bal-=a;continue}
  ac.bal+=TYPES[t].cash*a;
  if(t==='expense'||t==='adjOut')x.exp+=a;if(t==='draw')x.draw+=a;if(t==='fund')x.fund+=a;if(t==='income'||t==='adjIn')x.inc+=a;if(t==='discC')x.discC+=a;if(t==='discS')x.discS+=a;
  if(t==='direct'){push(v.party,{date:v.date,d:-a,ref:v,o:1});push(v.party2,{date:v.date,d:a,ref:v,o:1})}
  else if(TYPES[t].p){const s={collect:-1,discC:-1,payout:1,pay:1,discS:1,receive:-1}[t];push(v.party,{date:v.date,d:s*a,ref:v,o:1})}
 }
 for(const x of Object.values(months)){x.gross=x.sales-x.cost;x.net=x.gross-x.discC+x.discS-x.exp+x.inc}
 let owedMe=0,iOwe=0;
 for(const p of Object.values(parties)){
  p.rows.sort((a,b)=>(a.date||'9999').localeCompare(b.date||'9999')||a.o-b.o||(a.ref.no||0)-(b.ref.no||0));
  let b=(p.kind==='S'?-1:1)*N(p.open);for(const r of p.rows){b+=r.d;r.bal=b}
  if(p.net>.5)owedMe+=p.net;else if(p.net<-.5)iOwe-=p.net;
  // الأقدم بيتسدد الأول: الباقي بيتوزع على أحدث الفواتير
  const sgn=p.net>=0?1:-1;let left=Math.abs(p.net);p.openInv=[];
  for(const r of [...p.rows].reverse()){if(left<=.5)break;if(r.ref.k!=='inv'||r.d*sgn<=0)continue;const u=Math.min(left,Math.abs(r.d));p.openInv.unshift({inv:r.ref,rest:u,age:days(r.ref.date,today)});left-=u}
  p.openRest=left>.5?left:0;
  let w=p.openRest*days(openDate,today),tot=p.openRest;for(const o of p.openInv){w+=o.rest*o.age;tot+=o.rest}
  p.age=tot>.5?Math.round(w/tot):null;
  for(const r of p.rows)if(r.ref.k==='mov'&&r.date&&['collect','direct','pay'].includes(r.ref.type)&&(p.kind==='S'?r.d>0:r.d<0))if(!p.lastPay||r.date>p.lastPay)p.lastPay=r.date;
 }
 const total={sales:0,cost:0,gross:0,discC:0,discS:0,exp:0,inc:0,net:0,draw:0,fund:0};
 for(const x of Object.values(months))for(const k in total)total[k]+=x[k];
 const cash=Object.values(accounts).reduce((s,a)=>s+a.bal,0),stock=Object.values(items).reduce((s,x)=>s+x.stockVal,0);
 rem.sort((a,b)=>(a.date||'').localeCompare(b.date||''));
 return{rem,qty,rec,parties,accounts,inv,mov,items,months,total,owedMe,iOwe,cash,stock,net:owedMe-iOwe+cash+stock};
}

/* حساب الكميات: اللي أخدته منه − اللي ادّيتهوله − اللي اتسدد فلوس */
function qtyOf(S,pid){const o={},g=n=>o[norm(n)]||(o[norm(n)]={n,open:0,got:0,gave:0,paid:0,note:''});
 for(const r of S.parties[pid]?.rows||[])if(r.ref.k==='inv')for(const l of r.ref.lines){const q=N(l.qty)+N(l.bonus),t=IT[r.ref.type],x=g(l.item);if(t.pl)x.gave+=t.pl*q;else x.got+=t.st*q}
 for(const r of S.qty)if(r.party===pid&&r.item){const x=g(r.item);x.open=N(r.open);x.paid=N(r.paid);x.note=r.note||'';x.id=r.id}
 for(const x of Object.values(o))x.rest=x.open+x.got-x.gave-x.paid;
 return Object.values(o).sort((a,b)=>Math.abs(b.rest)-Math.abs(a.rest))}
/* مين يتكلم النهارده */
function todo(S,today,openDate){const call=[],wait=[],done=[];
 for(const p of Object.values(S.parties)){if(p.net<=.5)continue;
  const pr=S.rem.filter(r=>r.st==='open'&&r.type==='promise'&&r.party===p.id).sort((a,b)=>a.date.localeCompare(b.date))[0];
  const first=p.open>0?openDate:p.rows.find(r=>r.d>0&&r.date)?.date||openDate,since=days(p.lastPay||first,today);
  const x={p,since,pr,over:p.limit&&p.net>p.limit?p.net-p.limit:0};
  if(p.ct&&days(p.ct,today)<3){done.push(x);continue}
  if(pr&&pr.date>today){wait.push(x);continue}
  if(pr||x.over||since>=14)call.push(x)}
 const w=x=>(x.pr?1e12:0)+x.p.net*Math.max(1,Math.min(x.since,60));
 call.sort((a,b)=>w(b)-w(a));wait.sort((a,b)=>a.pr.date.localeCompare(b.pr.date));return{call,wait,done}}
/* المصروف الشهري اللي لسه ما اتسجلش */
function recDue(S,today){const k=today.slice(0,7);return S.rec.filter(r=>k>=(r.from||'')&&r.day<=+today.slice(8)&&!S.mov.some(v=>v.rc===r.id&&(v.date||'').slice(0,7)===k))}
/* رسالة الصبح: أسماء من غير مبالغ */
function morning(recs,today){const st=recs.s_main||{},S=compute(recs,st.openDate||today,today),l=[],nm=r=>S.parties[r.party]?.name||r.pname||'';
 const D=d=>{const n=days(today,d);return n<0?`متأخر ${-n} يوم`:n===0?'النهارده':n===1?'بكرة':`بعد ${n} يوم`};
 for(const r of S.rem)if(r.st==='open'&&r.type==='cheque'&&days(today,r.date)<=2)l.push(`شيك ${nm(r)}: ${D(r.date)}`);
 for(const r of S.rem)if(r.st==='open'&&r.type==='promise'&&r.date<=today)l.push(`وعد ${nm(r)}: ${D(r.date)}`);
 for(const r of recDue(S,today))l.push(`مصروف الشهر: ${r.cat||r.note||''}`);
 const c=todo(S,today,st.openDate||today).call.filter(x=>!x.pr).slice(0,3);if(c.length)l.push('كلّم: '+c.map(x=>x.p.name).join('، '));
 return l}

/* قراية شيت الحسابات */
const SHEETS=['اللي ليا','الموردين','الخزينة','البنوك','بيانات الفواتير','الملخص','قائمة الدخل'];
function fromWorkbook(XLSX,wb,now){
 const miss=SHEETS.slice(0,5).filter(s=>!wb.Sheets[s]);
 if(miss.length)throw new Error('الشيت ده ناقصه: '+miss.join('، '));
 const val=(s,c,r)=>{const x=wb.Sheets[s][c+r];return x&&x.t!=='e'?x.v:undefined};
 const last=s=>XLSX.utils.decode_range(wb.Sheets[s]['!ref']).e.r+1;
 const iso=v=>{if(v===undefined||v===''||v===null)return null;
  if(typeof v==='number'){if(v<1)return null;const d=XLSX.SSF.parse_date_code(v);return d.y+'-'+String(d.m).padStart(2,'0')+'-'+String(d.d).padStart(2,'0')}
  const m=String(v).trim().match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})$/);return m?m[3]+'-'+m[2].padStart(2,'0')+'-'+m[1].padStart(2,'0'):null};
 const recs={},put=r=>{r.t=now;recs[r.id]=r;return r};
 const exp={party:{},acct:{}},pid={},aid={'الخزينة':CASH};
 const party=(name,kind,open,note,cls)=>{name=String(name).trim();const id='p_'+hash(norm(name));if(!recs[id])put({id,k:'party',name,kind,open:N(open),note:note||'',cls:cls||''});pid[norm(name)]=id;return id};
 for(let r=5;r<=last('اللي ليا');r++){const n=val('اللي ليا','B',r);if(!n)continue;const id=party(n,'C',val('اللي ليا','C',r),val('اللي ليا','J',r),val('اللي ليا','I',r));exp.party[id]=N(val('اللي ليا','F',r))}
 for(let r=5;r<=last('الموردين');r++){const n=val('الموردين','B',r);if(!n)continue;const id=party(n,'S',val('الموردين','C',r),val('الموردين','H',r));exp.party[id]=(exp.party[id]||0)-N(val('الموردين','F',r))}
 put({id:CASH,k:'acct',name:'الخزينة',open:N(val('الخزينة','C',3)),ord:0});exp.acct[CASH]=N(val('الخزينة','I',3));
 for(let r=6;r<=15;r++){const n=val('البنوك','B',r);if(!n)continue;const id='a_'+hash(norm(n));put({id,k:'acct',name:String(n).trim(),open:N(val('البنوك','C',r)),ord:r});aid[String(n).trim()]=id;exp.acct[id]=N(val('البنوك','G',r))}
 const who=(n,kind)=>n?pid[norm(n)]||party(n,kind,0):undefined;
 const inv={};
 for(let r=5;r<=last('بيانات الفواتير');r++){const S='بيانات الفواتير',t=val(S,'A',r);if(!t)continue;
  const type=t==='مشتريات'?'buy':'sale',no=N(val(S,'B',r)),id='i_'+type+'_'+no;
  const i=inv[id]||(inv[id]=put({id,k:'inv',type,no,date:iso(val(S,'C',r)),party:who(val(S,'D',r),type==='buy'?'S':'C'),lines:[],note:val(S,'K',r)||''}));
  i.lines.push({item:String(val(S,'E',r)).trim(),qty:N(val(S,'F',r)),bonus:N(val(S,'G',r)),price:N(val(S,'H',r)),disc:N(val(S,'I',r))})}
 const tk={};for(const k in TYPES)tk[TYPES[k].n]=k;
 const bad=[];
 for(let r=7;r<=last('الخزينة');r++){const S='الخزينة',a=val(S,'F',r),tn=val(S,'C',r);if(a===undefined||a===''||!tn)continue;
  const no=r-6,date=iso(val(S,'U',r))||iso(val(S,'B',r)),d=val(S,'D',r),e=val(S,'E',r),g=val(S,'G',r),v=val(S,'V',r);
  const b={id:'m_'+no,k:'mov',no,date,amount:N(a),note:g===undefined?'':String(g)};
  const ac=aid[String(v||'').trim()]||CASH;
  if(tn==='تحويل من الخزينة لبنك'||tn==='تحويل من بنك للخزينة'){const bank=aid[String(d||'').trim()];if(!bank){bad.push(no);continue}
   const out=tn==='تحويل من الخزينة لبنك';put({...b,type:'transfer',acct:out?CASH:bank,acct2:out?bank:CASH});continue}
  const type=tk[tn];if(!type){bad.push(no);continue}
  const x={...b,type,acct:ac},T=TYPES[type];if(T.p)x.party=who(d,T.p);else if(d)x.note=[d,x.note].filter(Boolean).join(' — ');if(T.p2)x.party2=who(e,T.p2);
  put(x)}
 // شيتات رصيد الأصناف بالكمية
 for(const S of wb.SheetNames.filter(n=>/^رصيد أصناف/.test(n)&&wb.Sheets[n])){const nm=val(S,'B',3);if(!nm)continue;const pd=who(nm,'S');recs[pd].qty=true;exp.qty=exp.qty||{};let sec=0;
  for(let r=4;r<=last(S);r++){const a=String(val(S,'A',r)??''),h=a.match(/^جدول (\d)/);if(h){sec=+h[1];continue}const it=val(S,'B',r);if(!it||typeof val(S,'A',r)!=='number')continue;
   const id='q_'+hash(pd+norm(it)),x=recs[id]||{id,k:'qty',party:pd,item:String(it).trim(),open:0,paid:0,note:''};
   if(sec===1)x.open+=N(val(S,'C',r));if(sec===2)x.open-=N(val(S,'C',r));if(sec===3){x.paid=N(val(S,'E',r));x.note=String(val(S,'G',r)??'');exp.qty[pd+'|'+norm(it)]=N(val(S,'F',r))}put(x)}}
 // ربح الشغل في الشيت من غير أرصدة بداية المدة
 if(wb.Sheets['قائمة الدخل']){const S='قائمة الدخل',o=recs?Object.values(recs).filter(x=>x.k==='party').reduce((s,p)=>s+(p.kind==='S'?-1:1)*p.open,0):0;const f=val(S,'J',20);if(f!==undefined)exp.profit=N(f)-o}
 const od=wb.Sheets['الملخص']&&iso(val('الملخص','C',4));
 put({id:'s_main',k:'set',openDate:od||'2026-10-31'});
 return{recs,exp,bad};
}
function compare(c,exp){
 const rows=[];const add=(n,a,b)=>rows.push({n,app:a||0,sheet:b||0,ok:Math.abs((a||0)-(b||0))<.5});
 for(const id of new Set([...Object.keys(exp.party),...Object.keys(c.parties)]))add(c.parties[id]?.name||'اسم مش موجود في الأبلكيشن',c.parties[id]?.net,exp.party[id]);
 for(const id in exp.acct)add(c.accounts[id]?.name||'حساب',c.accounts[id]?.bal,exp.acct[id]);
 if(exp.profit!==undefined)add('ربح الشغل من البداية',c.total.net,exp.profit);
 for(const k in exp.qty||{}){const[pd,it]=k.split('|'),x=qtyOf(c,pd).find(x=>norm(x.n)===it);add('كمية '+(x?.n||it)+' مع '+(c.parties[pd]?.name||''),x?.rest,exp.qty[k])}
 return rows;
}
root.Core={IT,qtyOf,todo,recDue,morning,TYPES,CASH,N,num,norm,hash,lineTotal,invTotal,days,compute,fromWorkbook,compare,SHEETS};
})(typeof window!=='undefined'?window:globalThis);
if(typeof module!=='undefined')module.exports=globalThis.Core;
