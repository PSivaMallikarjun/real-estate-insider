const request=async(path,method='GET',data)=>{
 const r=await fetch(path,{method,credentials:'same-origin',headers:method==='GET'?{}:{'Content-Type':'application/json'},body:method==='GET'?undefined:JSON.stringify(data||{})});
 const v=await r.json();if(!r.ok)throw Error(v.error||'Request failed');return v;
};
const make=(tag,text)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e};
let pending=Promise.resolve(),dirty=false,saveTimer;
window.queueWorkspaceSave=()=>{
 if(window.isWidget)return;
 dirty=true;clearTimeout(saveTimer);saveTimer=setTimeout(()=>flush(),300);
};
function flush(){
 if(!dirty)return pending;
 dirty=false;const snapshot=JSON.parse(JSON.stringify(window.workspaceData));
 pending=pending.catch(()=>{}).then(()=>request('/api/workspace','PUT',snapshot)).catch(e=>{dirty=true;alert('Workspace could not be saved: '+e.message)});
 return pending;
}
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=''}});
function loadApp(){return new Promise((resolve,reject)=>{const s=make('script');s.src='/app.js';s.onload=resolve;s.onerror=reject;document.body.append(s)})}
function authScreen(){
 document.body.classList.add('locked');
 let box=make('section');box.className='auth-screen';document.body.append(box);
 let create=false;
 function draw(){
  box.replaceChildren(make('h2',create?'Create your account':'Sign in to Real Estate Insider'),make('p',create?'Create a private workspace for your prospects and appointments.':'Access your private prospect workspace.'));
  const form=make('form');form.className='account-form';
  const field=(label,type,autocomplete)=>{const l=make('label',label),i=make('input');i.type=type;i.required=true;i.autocomplete=autocomplete;if(type==='password'){i.minLength=12;i.maxLength=128}l.append(i);form.append(l);return i};
  const email=field('Email','email','email'),pw=field('Password (12–128 characters)','password',create?'new-password':'current-password');
  const submit=make('button',create?'Create account':'Sign in');submit.className='primary';const error=make('p');error.className='auth-error';
  form.append(submit,error);form.onsubmit=async e=>{e.preventDefault();submit.disabled=true;try{await request(create?'/api/register':'/api/login','POST',{email:email.value,password:pw.value});location.reload()}catch(err){error.textContent=err.message;submit.disabled=false}};
  const toggle=make('button',create?'Use an existing account':'Create an account');toggle.className='secondary';toggle.onclick=()=>{create=!create;draw()};box.append(form,toggle);
 }draw();
}
function accountPanel(){
 const modal=document.getElementById('modal'),b=document.getElementById('modalBody');b.replaceChildren(make('h2','Account settings'),make('p',window.accountInfo.email));modal.showModal();
 const form=make('form');form.className='account-form';
 const field=(label,auto)=>{let l=make('label',label),i=make('input');i.type='password';i.required=true;i.autocomplete=auto;i.minLength=12;i.maxLength=128;l.append(i);form.append(l);return i};
 const old=field('Current password','current-password'),next=field('New password','new-password'),change=make('button','Change password');change.className='secondary';change.type='submit';const err=make('p');err.className='auth-error';form.append(change,err);
 form.onsubmit=async e=>{e.preventDefault();try{await flush();await request('/api/password','POST',{password:old.value,newPassword:next.value});modal.close();alert('Password changed. Other sessions were signed out.')}catch(x){err.textContent=x.message}};
 b.append(form);
 const logout=make('button','Sign out');logout.className='primary';logout.onclick=async()=>{await flush();try{await request('/api/logout','POST');location.reload()}catch(e){err.textContent=e.message}};b.append(logout);
 const del=make('button','Delete account');del.className='secondary';del.onclick=async()=>{if(!old.value){err.textContent='Enter your current password above to delete your account.';return}if(!confirm('Permanently delete your account, workspace and appointments?'))return;try{clearTimeout(saveTimer);await pending;await request('/api/account/delete','POST',{password:old.value});location.reload()}catch(e){err.textContent=e.message}};b.append(del);
}
(async()=>{
 try{
  const widgetId=new URLSearchParams(location.search).get('widget');
  if(widgetId){
   const v=await request('/api/widget?id='+encodeURIComponent(widgetId));
   window.isWidget=true;window.widgetId=widgetId;window.workspaceData={config:v.config};await loadApp();return;
  }
  const {user}=await request('/api/session');if(!user){authScreen();return}
  window.accountInfo=user;
  const ws=await request('/api/workspace');window.workspaceData=ws.data;
  if(ws.widgetBookings?.length){window.workspaceData.bookings=[...ws.widgetBookings.map(x=>({...x,widgetBookingId:x.id})),...(ws.data.bookings||[])]}
  await loadApp();document.getElementById('accountBtn').onclick=accountPanel;
 }catch(e){document.body.classList.add('locked');let b=make('section','Unable to load workspace: '+e.message);b.className='auth-screen';document.body.append(b)}
})();
