import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
const Core=createRequire(import.meta.url)('./core.cjs');
export const cairo=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Cairo'}).format(new Date());
export async function send(topic,lines,f=fetch){
  const r=await f('https://ntfy.sh/',{method:'POST',body:JSON.stringify({topic,title:'حساباتي: محتاج منك النهارده',message:lines.join('\n'),tags:['bell']})});
  if(!r.ok)throw new Error('ntfy '+r.status);
}
export function build(docs,today){const recs=Object.fromEntries(docs.map(r=>[r.id,r])),t=recs.s_main?.ntfy;return t?{topic:t,lines:Core.morning(recs,today)}:null}
if(import.meta.url===pathToFileURL(process.argv[1]||'').href){
  if(!process.env.FIREBASE_SA){console.log('FIREBASE_SA is not set');process.exit(0)}
  const {initializeApp,cert}=await import('firebase-admin/app');const {getFirestore}=await import('firebase-admin/firestore');
  initializeApp({credential:cert(JSON.parse(process.env.FIREBASE_SA))});
  let sent=0;
  for(const u of await getFirestore().collection('users').listDocuments()){
    const m=build((await u.collection('rec').get()).docs.map(d=>d.data()),cairo());
    if(m?.lines.length){await send(m.topic,m.lines);sent++}
  }
  console.log('sent',sent); // من غير أسماء ولا أرقام، لأن السجل ده عام
}
