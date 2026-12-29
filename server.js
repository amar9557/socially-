const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto');
// .env file ho to uski values padho (Render par Environment tab se aati hain)
const envFile=path.join(__dirname,'.env');
if(fs.existsSync(envFile))for(const line of fs.readFileSync(envFile,'utf8').split(/\r?\n/)){
  const m=line.match(/^\s*([A-Z_][A-Z0-9_]*)\s*=\s*(.*?)\s*$/);
  if(m&&process.env[m[1]]===undefined)process.env[m[1]]=m[2].replace(/^(['"])(.*)\1$/,'$2');
}
const {QUOTE_API_URL,QUOTE_API_KEY='',PORT=3000,ADMIN_EMAIL,ADMIN_PASSWORD,UPI_ID='',DATA_DIR=path.join(__dirname,'data'),NODE_ENV}=process.env;
if(!ADMIN_EMAIL||!ADMIN_PASSWORD||ADMIN_PASSWORD.length<10){console.error('Set ADMIN_EMAIL and ADMIN_PASSWORD (10+ characters).');process.exit(1)}
fs.mkdirSync(DATA_DIR,{recursive:true});
const FILE=path.join(DATA_DIR,'db.json');
const db=fs.existsSync(FILE)?JSON.parse(fs.readFileSync(FILE)):{users:[],funds:[],orders:[]};
const save=()=>{fs.writeFileSync(FILE+'.tmp',JSON.stringify(db));fs.renameSync(FILE+'.tmp',FILE)};
const id=()=>crypto.randomUUID();
const hash=(pw,salt)=>crypto.scryptSync(pw,salt,64).toString('hex');
const makeUser=(name,email,pw,role)=>{const salt=crypto.randomBytes(16).toString('hex');return{id:id(),name,email,salt,hash:hash(pw,salt),role,bal:0}};
const adminEmail=ADMIN_EMAIL.toLowerCase();
let admin=db.users.find(u=>u.email===adminEmail);
const fresh=makeUser('Admin',adminEmail,ADMIN_PASSWORD,'admin');
if(admin)Object.assign(admin,{salt:fresh.salt,hash:fresh.hash,role:'admin'});else db.users.push(fresh);
save();
// Saare plans services.json file mein hain
const plans=JSON.parse(fs.readFileSync(path.join(__dirname,'services.json'),'utf8')).map((x,i)=>({...x,id:i}));
if(new Set(plans.map(x=>x.serviceId)).size!==plans.length){console.error('services.json mein serviceId do baar aaya hai.');process.exit(1)}
const sessions=new Map(),tries=new Map();
const fail=(msg,code=400)=>{throw Object.assign(new Error(msg),{code})};
const text=(v,max)=>typeof v==='string'?v.trim().slice(0,max):'';
function login(res,u){const t=crypto.randomBytes(32).toString('hex');sessions.set(t,{uid:u.id,exp:Date.now()+864e5});
  res.setHeader('Set-Cookie',`sid=${t}; HttpOnly; SameSite=Strict; Path=/; Max-Age=86400${NODE_ENV==='production'?'; Secure':''}`);return{ok:true}}
const sid=req=>(req.headers.cookie||'').match(/(?:^|; )sid=([a-f0-9]+)/)?.[1];
function current(req){const s=sessions.get(sid(req));return s&&s.exp>Date.now()?db.users.find(u=>u.id===s.uid):null}
function api(req,res,url,b){
  if(url==='/api/register'||url==='/api/login'){
    const ip=req.socket.remoteAddress+text(b.email,100),t=tries.get(ip)||{n:0,at:Date.now()};
    if(Date.now()-t.at>9e5){t.n=0;t.at=Date.now()}
    if(++t.n>10)fail('Too many attempts. Try again in 15 minutes.',429);tries.set(ip,t);
    const email=text(b.email,100).toLowerCase(),pw=typeof b.password==='string'?b.password:'';
    if(!/^\S+@\S+\.\S+$/.test(email)||pw.length<8||pw.length>100)fail('Enter a valid email and a password of 8+ characters.');
    let u=db.users.find(x=>x.email===email);
    if(url==='/api/register'){const name=text(b.name,60);if(!name)fail('Enter your name.');if(u)fail('This email is already registered.');u=makeUser(name,email,pw,'user');db.users.push(u);save()}
    else if(!u||!crypto.timingSafeEqual(Buffer.from(u.hash,'hex'),Buffer.from(hash(pw,u.salt),'hex')))fail('Wrong email or password.',401);
    return login(res,u);
  }
  const u=current(req);if(!u)fail('Please log in.',401);
  const isAdmin=u.role==='admin',post=req.method==='POST';
  if(url==='/api/me'){const mine=x=>isAdmin||x.uid===u.id,who=x=>({...x,email:db.users.find(y=>y.id===x.uid)?.email});
    return{user:{name:u.name,role:u.role,bal:u.bal},upi:UPI_ID,plans,funds:db.funds.filter(mine).map(who),orders:db.orders.filter(mine).map(who),customers:isAdmin?db.users.length-1:undefined}}
  if(!post)fail('Not found.',404);
  if(url==='/api/logout'){sessions.delete(sid(req));return{ok:true}}
  if(url==='/api/funds'){const amt=Number(b.amount),utr=text(b.utr,40).toUpperCase();
    if(!Number.isInteger(amt)||amt<100||amt>100000)fail('Amount must be ₹100 to ₹1,00,000.');
    if(!/^[A-Z0-9]{8,40}$/.test(utr))fail('Enter a valid UTR.');
    if(db.funds.some(f=>f.utr===utr&&f.status!=='Rejected'))fail('This UTR was already submitted.');
    db.funds.push({id:id(),uid:u.id,amt,utr,status:'Pending',at:Date.now()})}
  else if(url==='/api/order'){const p=plans[b.plan],k=Number(b.thousands),link=text(b.link,300);
    if(!p||![1,2,5,10].includes(k))fail('Choose a plan and quantity.');
    if(!/^https:\/\/\S+$/.test(link))fail('Enter the https link to your post, video or profile.');
    const total=p.price*k;if(u.bal<total)fail('Not enough wallet balance.');
    u.bal-=total;db.orders.push({id:id(),uid:u.id,serviceId:p.serviceId,name:p.serviceName,qty:k*1000,total,link,status:'Pending',at:Date.now()})}
  else{if(!isAdmin)fail('Admins only.',403);
    if(url==='/api/admin/fund'){const f=db.funds.find(x=>x.id===b.id&&x.status==='Pending');if(!f)fail('Request not found.');
      f.status=b.approve===true?'Approved':'Rejected';if(f.status==='Approved')db.users.find(x=>x.id===f.uid).bal+=f.amt}
    else if(url==='/api/admin/order'){const o=db.orders.find(x=>x.id===b.id&&x.status==='Pending');if(!o)fail('Order not found.');
      o.status=b.complete===true?'Completed':'Refunded';if(o.status==='Refunded')db.users.find(x=>x.id===o.uid).bal+=o.total}
    else fail('Not found.',404)}
  save();return{ok:true};
}
http.createServer((req,res)=>{
  const url=req.url.split('?')[0];
  res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('X-Frame-Options','DENY');
  const send=(code,type,body)=>{res.writeHead(code,{'Content-Type':type});res.end(body)};
  // API example: server dusri website se data laata hai
  if(url==='/api/quote'){
    return fetch(QUOTE_API_URL,{headers:QUOTE_API_KEY?{Authorization:'Bearer '+QUOTE_API_KEY}:{},signal:AbortSignal.timeout(8000)})
      .then(r=>{if(!r.ok)throw new Error();return r.json()})
      .then(d=>send(200,'application/json',JSON.stringify({quote:d.quote,author:d.author})))
      .catch(()=>send(502,'application/json',JSON.stringify({error:'Quote API is not responding.'})));
  }
  if(url.startsWith('/api/')){
    let raw='';req.on('data',c=>{raw+=c;if(raw.length>10000)req.destroy()});
    return req.on('end',()=>{try{
      if(req.method==='POST'&&!req.headers['content-type']?.startsWith('application/json'))fail('Send JSON.',415);
      send(200,'application/json',JSON.stringify(api(req,res,url,JSON.parse(raw||'{}')||{})))
    }catch(e){send(e.code||400,'application/json',JSON.stringify({error:e.message}))}});
  }
  const files={'/':['index.html','text/html; charset=utf-8'],'/qr.png':['qr.png','image/png']};
  const f=files[url],full=f&&path.join(__dirname,'public',f[0]);
  if(full&&fs.existsSync(full))return send(200,f[1],fs.readFileSync(full));
  send(404,'text/plain','Not found');
}).listen(PORT,()=>console.log('Running on port '+PORT));
