(()=>{
 const $=s=>document.querySelector(s),toast=m=>{let t=$('.toast');t.textContent=m;t.classList.add('is-visible');setTimeout(()=>t.classList.remove('is-visible'),2500)};
 async function api(url,opt={}){let r=await fetch(url,{credentials:'include',headers:{'Content-Type':'application/json'},...opt}),d=await r.json().catch(()=>({}));if(!r.ok)throw Error(d.error||'Ошибка');return d}
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 async function load(){try{
 const [p,u,f]=await Promise.all([api('/api/admin/products?sort='+$('#sort').value),api('/api/admin/users'),api('/api/admin/feedback')]);
 $('#products').innerHTML='<table><tr><th>Товар</th><th>Цена</th><th>Категория</th><th>Доступен</th><th></th></tr>'+p.map(x=>`<tr><td>${esc(x.name)}</td><td>${x.price} ₽</td><td>${esc(x.category)}</td><td>${x.available?'Да':'Нет'}</td><td><button data-edit="${x._id}">Изменить</button> <button data-delete="${x._id}">Удалить</button></td></tr>`).join('')+'</table>';
 $('#users').innerHTML='<table><tr><th>Имя</th><th>Email</th><th>Роль</th><th></th></tr>'+u.map(x=>`<tr><td>${esc(x.name)}</td><td>${esc(x.email)}</td><td>${x.role}</td><td><button data-role="${x._id}" data-next="${x.role==='admin'?'user':'admin'}">Сменить роль</button></td></tr>`).join('')+'</table>';
 $('#feedback').innerHTML=f.length?f.map(x=>`<article><b>${esc(x.subject)}</b> · ${esc(x.user_id?.email||'')}<p>${esc(x.message)}</p><select data-status="${x._id}"><option ${x.status==='new'?'selected':''} value="new">Новое</option><option ${x.status==='in_progress'?'selected':''} value="in_progress">В работе</option><option ${x.status==='resolved'?'selected':''} value="resolved">Решено</option></select></article>`).join(''):'Нет обращений';
 }catch(e){toast(e.message);if(e.message.includes('авторизац')||e.message.includes('администратора'))setTimeout(()=>location.href='account.html',1000)}}
 $('#product-form').addEventListener('submit',async e=>{e.preventDefault();try{let data=Object.fromEntries(new FormData(e.currentTarget));data.price=Number(data.price);await api('/api/admin/products',{method:'POST',body:JSON.stringify(data)});e.currentTarget.reset();toast('Товар добавлен');load()}catch(x){toast(x.message)}});
 $('#products').addEventListener('click',async e=>{
  const id=e.target.dataset.delete;
  if(id&&confirm('Удалить товар?'))try{await api('/api/admin/products/'+id,{method:'DELETE'});load()}catch(x){toast(x.message)}
  const edit=e.target.dataset.edit;
  if(edit){try{const list=await api('/api/admin/products');const p=list.find(x=>x._id===edit);if(!p)return;
   const name=prompt('Название товара',p.name);if(name===null)return;
   const price=prompt('Цена',p.price);if(price===null)return;
   await api('/api/admin/products/'+edit,{method:'PUT',body:JSON.stringify({...p,name,price:Number(price)})});toast('Товар обновлён');load();
  }catch(x){toast(x.message)}}
 });
 $('#users').addEventListener('click',async e=>{let id=e.target.dataset.role;if(id)try{await api('/api/admin/users/'+id+'/role',{method:'PATCH',body:JSON.stringify({role:e.target.dataset.next})});load()}catch(x){toast(x.message)}});
 $('#feedback').addEventListener('change',async e=>{let id=e.target.dataset.status;if(id)try{await api('/api/admin/feedback/'+id,{method:'PATCH',body:JSON.stringify({status:e.target.value})});toast('Статус обновлён')}catch(x){toast(x.message)}});
 $('#sort').addEventListener('change',load);load();
})();