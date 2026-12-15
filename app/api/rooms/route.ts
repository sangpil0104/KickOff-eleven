import { database } from '@/lib/db';
import { CLUBS } from '@/lib/clubs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
type Row = Record<string,unknown> & {id:string;host_token:string;guest_token:string|null;status:string;host_seen:number;guest_seen:number|null;host_club:string|null;guest_club:string|null;host_ready:number;guest_ready:number};
const clean=(r:Row,privateView=false)=>{const {host_token,guest_token,state,input,offer,answer,...safe}=r;void host_token;void guest_token;void state;void input;return privateView?{...safe,offer,answer}:safe;};
const json=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
export async function GET(req:Request) {
 try {
  const db=await database(), now=Date.now(), url=new URL(req.url), id=url.searchParams.get('id');
  if (!id) {
   const list=await db.prepare('SELECT * FROM rooms WHERE updated_at > ? AND host_seen > ? ORDER BY created_at DESC LIMIT 40').bind(now-90000,now-90000).all<Row>();
   return json({rooms:list.results.map(r=>clean(r))});
  }
  const token=req.headers.get('Authorization')?.replace('Bearer ','');
  const r=await db.prepare('SELECT * FROM rooms WHERE id = ?').bind(id).first<Row>();
  if(!r) return json({error:'방이 종료되었습니다.'},404);
  if(!token || (token!==r.host_token && token!==r.guest_token)) return json({error:'참가자만 접근할 수 있습니다.'},403);
  return json({room:{...clean(r,true),role:token===r.host_token?0:1},...(url.searchParams.get('recover')==='1'?{snapshot:r.state?JSON.parse(String(r.state)):null,lastInput:r.input?JSON.parse(String(r.input)):null}:{})});
 }catch(error){console.error('rooms GET',error);return json({error:'방 목록을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.'},503);}
}
export async function POST(req:Request) {
 try {
  // Next may construct req.url using its internal hostname behind a proxy.
  // The browser's Host and the platform's forwarded protocol identify this origin.
  const requestUrl=new URL(req.url), origin=req.headers.get('origin');
  const protocol=req.headers.get('x-forwarded-proto')?.split(',')[0].trim() || requestUrl.protocol.slice(0,-1);
  const expectedOrigin=new URL(`${protocol}://${req.headers.get('host') || requestUrl.host}`).origin;
  if(origin && origin!==expectedOrigin) return json({error:'허용되지 않은 요청입니다.'},403);
  if(Number(req.headers.get('content-length')||0)>160000) return json({error:'요청이 너무 큽니다.'},413);
  const body=await req.json() as Record<string,unknown>, db=await database(), now=Date.now();
  const action=body.action, id=String(body.id||''), token=req.headers.get('Authorization')?.replace('Bearer ','');
  const name=String(body.name||'').trim().slice(0,16);
  if(action==='create') {
   if(!name) return json({error:'감독 이름을 입력해 주세요.'},400);
   const roomId=crypto.randomUUID().slice(0,8).toUpperCase(), key=crypto.randomUUID();
   await db.prepare('DELETE FROM rooms WHERE updated_at < ?').bind(now-3600000).run();
   await db.prepare('INSERT INTO rooms (id,title,host_token,host_name,host_seen,created_at,updated_at) VALUES (?,?,?,?,?,?,?)').bind(roomId,String(body.title||`${name}의 경기`).trim().slice(0,32),key,name,now,now,now).run();
   return json({session:{id:roomId,token:key,role:0}});
  }
  if(action==='join') {
   if(!name) return json({error:'감독 이름을 입력해 주세요.'},400);
   const key=crypto.randomUUID();
   const result=await db.prepare("UPDATE rooms SET guest_token=?,guest_name=?,guest_seen=?,updated_at=?,status='selecting' WHERE id=? AND guest_token IS NULL AND status='waiting' AND host_seen>?").bind(key,name,now,now,id,now-90000).run();
   if(!result.meta.changes) return json({error:'입장할 수 없는 방입니다. 이미 2명이 있거나 종료된 방입니다.'},409);
   return json({session:{id,token:key,role:1}});
  }
  const r=await db.prepare('SELECT * FROM rooms WHERE id=?').bind(id).first<Row>();
  if(!r) return json({error:'방이 종료되었습니다.'},404);
  if(!token || (r.host_token!==token && r.guest_token!==token)) return json({error:'방 참가 정보가 올바르지 않습니다.'},403);
  const host=r.host_token===token, side=host?'host':'guest';
  if(action==='leave') {
   if(host) await db.prepare('DELETE FROM rooms WHERE id=? AND host_token=?').bind(id,token).run();
   else await db.prepare("UPDATE rooms SET guest_token=NULL,guest_name=NULL,guest_club=NULL,guest_ready=0,host_ready=0,guest_seen=NULL,status='waiting',offer=NULL,answer=NULL,state=NULL,input=NULL,updated_at=? WHERE id=? AND guest_token=?").bind(now,id,token).run();
   return json({ok:true});
  }
  if(action==='heartbeat') {
   await db.prepare(`UPDATE rooms SET ${side}_seen=?,updated_at=? WHERE id=? AND ${side}_token=?`).bind(now,now,id,token).run();
   if(host && r.guest_seen && now-r.guest_seen>90000) await db.prepare("UPDATE rooms SET guest_token=NULL,guest_name=NULL,guest_club=NULL,guest_ready=0,host_ready=0,guest_seen=NULL,status='waiting',offer=NULL,answer=NULL,state=NULL,input=NULL WHERE id=? AND guest_seen<? AND host_token=?").bind(id,now-90000,token).run();
  } else if(action==='club') {
   if(r.status==='playing') return json({error:'경기 중에는 팀을 변경할 수 없습니다.'},409);
   if(!CLUBS.some(c=>c.id===body.club)) return json({error:'팀을 선택해 주세요.'},400);
   await db.prepare(`UPDATE rooms SET ${side}_club=?,${side}_ready=0,updated_at=? WHERE id=? AND status!='playing' AND ${side}_token=?`).bind(String(body.club),now,id,token).run();
  } else if(action==='ready') {
   if(!r[`${side}_club`] || !r.guest_token) return json({error:'두 명이 모인 후 클럽을 선택해 주세요.'},409);
   await db.batch([
    db.prepare(`UPDATE rooms SET ${side}_ready=1,updated_at=? WHERE id=? AND status='selecting' AND ${side}_token=? AND ${side}_club IS NOT NULL AND guest_token IS NOT NULL`).bind(now,id,token),
    db.prepare(`UPDATE rooms SET status='playing',offer=NULL,answer=NULL,state=NULL,input=NULL WHERE id=? AND status='selecting' AND host_ready=1 AND guest_ready=1 AND host_club IS NOT NULL AND guest_club IS NOT NULL AND guest_token IS NOT NULL AND ${side}_token=?`).bind(id,token),
   ]);
  } else if(action==='signal') {
   const value=body[host?'offer':'answer'];
   if(typeof value!=='string' || value.length>24000) return json({error:'잘못된 연결 정보입니다.'},400);
   await db.prepare(`UPDATE rooms SET ${host?'offer':'answer'}=? WHERE id=? AND ${side}_token=?`).bind(value,id,token).run();
  } else if(action==='sync') {
   const payload=body[host?'state':'input'];
   if(payload!==undefined) {
    const serialized=JSON.stringify(payload);
    if(serialized.length>(host?120000:1500)) return json({error:'잘못된 경기 정보입니다.'},400);
    await db.prepare(`UPDATE rooms SET ${host?'state':'input'}=?,${side}_seen=?,updated_at=? WHERE id=? AND status='playing' AND ${side}_token=?`).bind(serialized,now,now,id,token).run();
   }
   const other=await db.prepare(`SELECT ${host?'input':'state'},status FROM rooms WHERE id=? AND ${side}_token=?`).bind(id,token).first<{input?:string;state?:string;status:string}>();
   if(!other) return json({error:'방 참가 정보가 올바르지 않습니다.'},403);
   return json({payload:other?.[host?'input':'state']?JSON.parse(other[host?'input':'state']!):null,status:other?.status});
  } else if(action==='finish') {
   if(!host) return json({error:'방장만 경기를 종료할 수 있습니다.'},403);
   const final=body.state as {ended?:boolean;players?:unknown[]};
   if(!final?.ended||final.players?.length!==22||JSON.stringify(final).length>120000)return json({error:'최종 경기 정보가 필요합니다.'},400);
   await db.prepare("UPDATE rooms SET status='ended',state=?,updated_at=? WHERE id=? AND status='playing' AND host_token=?").bind(JSON.stringify(final),now,id,token).run();
  } else if(action==='rematch') {
   if(!host) return json({error:'방장이 다음 경기를 준비합니다.'},403);
   await db.prepare("UPDATE rooms SET status='selecting',host_ready=0,guest_ready=0,state=NULL,input=NULL,offer=NULL,answer=NULL,updated_at=? WHERE id=? AND status='ended' AND host_token=?").bind(now,id,token).run();
  } else return json({error:'알 수 없는 요청입니다.'},400);
  return json({ok:true});
 }catch(error){console.error('rooms POST',error);return json({error:'연결에 문제가 생겼습니다. 다시 시도해 주세요.'},503);}
}
