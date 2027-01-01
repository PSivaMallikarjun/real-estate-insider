const enc=new TextEncoder();
const hex=b=>Array.from(new Uint8Array(b),v=>v.toString(16).padStart(2,'0')).join('');
const random=()=>hex(crypto.getRandomValues(new Uint8Array(32)));
const digest=async s=>hex(await crypto.subtle.digest('SHA-256',enc.encode(s)));
async function passwordHash(p,s){
 const k=await crypto.subtle.importKey('raw',enc.encode(p),'PBKDF2',false,['deriveBits']);
 return hex(await crypto.subtle.deriveBits({name:'PBKDF2',salt:enc.encode(s),iterations:100000,hash:'SHA-256'},k,256));
}
function equal(a,b){if(a.length!==b.length)return false;let n=0;for(let i=0;i<a.length;i++)n|=a.charCodeAt(i)^b.charCodeAt(i);return n===0}
const json=(v,status=200,headers={})=>new Response(JSON.stringify(v),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...headers}});
const fail=(m,s=400)=>json({error:m},s);
const now=()=>Math.floor(Date.now()/1000);
const cookie=(v,age)=>'rei_session='+v+'; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age='+age;
async function session(req,db){
 const t=(req.headers.get('Cookie')||'').split(';').map(x=>x.trim()).find(x=>x.startsWith('rei_session='))?.slice(12);
 if(!t||!/^[a-f0-9]{64}$/.test(t))return null;
 return db.prepare('SELECT u.id,u.email,u.widget_id FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>?').bind(await digest(t),now()).first();
}
async function limited(req,db,scope,max){
 const ip=req.headers.get('CF-Connecting-IP')||'local';
 const bucket=await digest(scope+':'+ip+':'+Math.floor(now()/900));
 const row=await db.prepare('INSERT INTO rate_limits(bucket,count,expires_at) VALUES(?,1,?) ON CONFLICT(bucket) DO UPDATE SET count=count+1 RETURNING count').bind(bucket,now()+1800).first();
 return row.count>max;
}
async function startSession(db,user){
 const t=random();await db.prepare('INSERT INTO sessions(token_hash,user_id,expires_at) VALUES(?,?,?)').bind(await digest(t),user.id,now()+604800).run();
 return json({user:{email:user.email,widgetId:user.widget_id}},200,{'Set-Cookie':cookie(t,604800)});
}
async function body(req,max=350000){
 const raw=await req.text();if(raw.length>max)throw Error('Request too large');return JSON.parse(raw);
}
export default {async fetch(req,env){
 const url=new URL(req.url),p=url.pathname,db=env.DB;
 try{
 if(!p.startsWith('/api/')){
  const a=ASSETS[p]||((p==='/')?ASSETS['/index.html']:null);
  if(!a)return new Response('Not found',{status:404});
  return new Response(a.text,{headers:{'Content-Type':a.type,'X-Content-Type-Options':'nosniff','Referrer-Policy':'same-origin','Cache-Control':'no-cache','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self' https://places.googleapis.com; frame-ancestors "+(url.searchParams.has('widget')?'*':"'self'")+"; base-uri 'self'; form-action 'self'"}});
 }
 if(!db)return fail('Database unavailable',503);
 if(!['GET','POST','PUT','DELETE'].includes(req.method))return fail('Method not allowed',405);
 if(req.method!=='GET'){
  if(req.headers.get('Origin')!==url.origin)return fail('Invalid request origin',403);
  if(!req.headers.get('Content-Type')?.includes('application/json'))return fail('JSON required',415);
  if(Number(req.headers.get('Content-Length')||0)>350000)return fail('Request too large',413);
 }
 if(p==='/api/register'&&req.method==='POST'||p==='/api/login'&&req.method==='POST'){
  if(await limited(req,db,'auth',30))return fail('Too many attempts. Try again later.',429);
  const b=await body(req,2048),email=String(b.email||'').trim().toLowerCase(),pw=String(b.password||'');
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254||pw.length<12||pw.length>128)return fail('Use a valid email and a password of 12–128 characters.');
  if(p==='/api/register'){
   const id=random(),salt=random(),widget=random(),hash=await passwordHash(pw,salt);
   try{await db.prepare('INSERT INTO users(id,email,salt,password_hash,widget_id,created_at) VALUES(?,?,?,?,?,?)').bind(id,email,salt,hash,widget,now()).run()}catch{return fail('Unable to create account with that email.',409)}
   return startSession(db,{id,email,widget_id:widget});
  }
  const u=await db.prepare('SELECT * FROM users WHERE email=?').bind(email).first();
  const hash=await passwordHash(pw,u?.salt||'missing-account');
  if(!u||!equal(hash,u.password_hash))return fail('Invalid email or password.',401);
  return startSession(db,u);
 }
 if(p==='/api/widget'&&req.method==='GET'){
  const u=await db.prepare('SELECT workspace FROM users WHERE widget_id=?').bind(url.searchParams.get('id')||'').first();
  if(!u)return fail('Widget not found',404);
  const c=JSON.parse(u.workspace).config||{};
  return json({config:{business:c.business||'Property Advisory',welcome:c.welcome||'Hello! How can I help?',knowledge:c.knowledge||'We can arrange a property consultation.'}});
 }
 if(p==='/api/widget/book'&&req.method==='POST'){
  if(await limited(req,db,'booking',30))return fail('Too many requests',429);
  const b=await body(req,2048),id=String(b.widgetId||''),phone=String(b.phone||''),date=String(b.date||''),time=String(b.time||'');
  if(!/^\+?\d{8,15}$/.test(phone)||!/^\d{4}-\d{2}-\d{2}$/.test(date)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)||isNaN(Date.parse(date))||date<new Date().toISOString().slice(0,10))return fail('Invalid callback details');
  const u=await db.prepare('SELECT id,workspace FROM users WHERE widget_id=?').bind(id).first();if(!u)return fail('Widget not found',404);
  const business=String(JSON.parse(u.workspace).config?.business||'Property Advisory').slice(0,150);
  await db.prepare('INSERT INTO widget_bookings(id,user_id,phone,date,time,business,created) VALUES(?,?,?,?,?,?,?)').bind(random(),u.id,phone,date,time,business,new Date().toISOString()).run();
  return json({ok:true});
 }
 const u=await session(req,db);
 if(p==='/api/session'&&req.method==='GET')return json({user:u?{email:u.email,widgetId:u.widget_id}:null});
 if(!u)return fail('Sign in required',401);
 if(p==='/api/logout'&&req.method==='POST'){
  const t=(req.headers.get('Cookie')||'').split(';').map(x=>x.trim()).find(x=>x.startsWith('rei_session='))?.slice(12);
  if(t)await db.prepare('DELETE FROM sessions WHERE token_hash=?').bind(await digest(t)).run();
  return json({ok:true},200,{'Set-Cookie':cookie('',0)});
 }
 if(p==='/api/workspace'&&req.method==='GET'){
  const row=await db.prepare('SELECT workspace FROM users WHERE id=?').bind(u.id).first();
  const bookings=await db.prepare('SELECT id,phone,date,time,business,created FROM widget_bookings WHERE user_id=? ORDER BY created DESC LIMIT 500').bind(u.id).all();
  return json({data:JSON.parse(row.workspace),widgetBookings:bookings.results});
 }
 if(p==='/api/workspace'&&req.method==='PUT'){
  const b=await body(req);const data={};
  if(Array.isArray(b.leads))data.leads=b.leads.slice(0,1000);
  if(Array.isArray(b.bookings))data.bookings=b.bookings.filter(x=>!x.widgetBookingId).slice(0,500);
  if(b.config&&typeof b.config==='object')data.config=Object.fromEntries(['business','website','welcome','knowledge'].map(k=>[k,String(b.config[k]||'').slice(0,4000)]));
  await db.prepare('UPDATE users SET workspace=? WHERE id=?').bind(JSON.stringify(data),u.id).run();return json({ok:true});
 }
 if(p==='/api/widget/booking/delete'&&req.method==='POST'){
  const b=await body(req,1024);await db.prepare('DELETE FROM widget_bookings WHERE id=? AND user_id=?').bind(String(b.id||''),u.id).run();return json({ok:true});
 }
 if((p==='/api/password'||p==='/api/account/delete')&&req.method==='POST'){
  if(await limited(req,db,'auth',30))return fail('Too many attempts',429);
  const b=await body(req,2048),row=await db.prepare('SELECT salt,password_hash FROM users WHERE id=?').bind(u.id).first();
  const pw=String(b.password||'');if(pw.length>128||!equal(await passwordHash(pw,row.salt),row.password_hash))return fail('Current password is incorrect',403);
  if(p==='/api/account/delete'){
   await db.batch([db.prepare('DELETE FROM sessions WHERE user_id=?').bind(u.id),db.prepare('DELETE FROM widget_bookings WHERE user_id=?').bind(u.id),db.prepare('DELETE FROM users WHERE id=?').bind(u.id)]);
   return json({ok:true},200,{'Set-Cookie':cookie('',0)});
  }
  const next=String(b.newPassword||'');if(next.length<12||next.length>128)return fail('New password must be 12–128 characters.');
  const salt=random(),hash=await passwordHash(next,salt);
  await db.batch([db.prepare('UPDATE users SET salt=?,password_hash=? WHERE id=?').bind(salt,hash,u.id),db.prepare('DELETE FROM sessions WHERE user_id=?').bind(u.id)]);
  return startSession(db,u);
 }
 return fail('Not found',404);
 }catch{return fail('Request could not be completed',500)}
}};
