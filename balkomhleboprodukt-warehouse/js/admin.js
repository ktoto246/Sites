function editStaff(id){
 if(!can('staff'))return;
 const staff=getStaff(),person=staff.find(s=>s.id===id),form=$('staffForm');form.reset();
 form.elements.id.value=id||'';form.elements.name.value=person?.name||'';form.elements.login.value=person?.login||'';form.elements.role.value=person?.role||'store';form.elements.password.required=!person;form.elements.password.placeholder=person?'Оставьте пустым, чтобы сохранить':'Не менее 4 символов';$('staffError').textContent='';$('staffDialog').showModal();
}
function renderStaff(){
 if(!can('staff'))return;
 $('content').innerHTML='<div class="intro"><p>Управление учётными записями сотрудников</p><button class="primary" id="addStaff">+ Добавить сотрудника</button></div><section class="panel">'+table(['Сотрудник','Логин','Роль','Статус','Действия'],getStaff().map(s=>[escapeHTML(s.name),escapeHTML(s.login),roles[s.role],'<span class="badge '+(s.blocked?'warn':'')+'">'+(s.blocked?'Заблокирован':'Активен')+'</span>','<button data-edit="'+s.id+'">Изменить</button> '+(s.id!==currentStaff().id?'<button data-block="'+s.id+'">'+(s.blocked?'Разблокировать':'Заблокировать')+'</button>':'')]))+'</section>';
 $('addStaff').onclick=()=>editStaff();document.querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>editStaff(b.dataset.edit));document.querySelectorAll('[data-block]').forEach(b=>b.onclick=()=>{if(!can('staff'))return;const staff=getStaff(),s=staff.find(u=>u.id===b.dataset.block);if(!s||s.id===currentStaff().id)return;s.blocked=!s.blocked;saveStaff(staff);logAdminAction(s.blocked?'Блокировка сотрудника':'Разблокировка сотрудника',s.name+' ('+s.login+')');renderStaff();showToast('Статус сотрудника изменён')});
}
$('staffForm').onsubmit=e=>{
 e.preventDefault();if(!can('staff'))return;
 const f=e.currentTarget.elements,staff=getStaff(),id=f.id.value,existing=staff.find(s=>s.id===id),name=f.name.value.trim(),login=f.login.value.trim().toLowerCase(),password=f.password.value;
 if(!name||!/^[a-zа-яё0-9_.-]{3,32}$/i.test(login)||(!existing||password)&&password.length<4||staff.some(s=>s.id!==id&&s.login===login)){ $('staffError').textContent='Проверьте имя, уникальный логин (от 3 символов) и пароль (от 4 символов).';return}
 if(id===currentStaff().id&&f.role.value!=='admin'){$('staffError').textContent='Нельзя изменить собственную роль администратора.';return}
 const person={id:id||crypto.randomUUID(),name,login,password:password||existing.password,role:f.role.value,blocked:existing?.blocked||false};
 saveStaff(existing?staff.map(s=>s.id===id?person:s):[...staff,person]);logAdminAction(existing?'Изменение учётной записи':'Добавление сотрудника',person.name+' ('+person.login+')');$('staffDialog').close();start();showToast('Сотрудник сохранён');
};
function editProduct(id){
 if(!can('catalog'))return;const p=products.find(x=>x.id===id),f=$('productForm');f.reset();f.elements.id.value=id||'';f.elements.name.value=p?.name||'';f.elements.group.value=p?.group||'Зерно';f.elements.group.disabled=!!p&&getOperations().some(r=>r.product===id||r.material===id||r.revisions?.some(v=>v.product===id||v.material===id));f.elements.stock.value=p?.stock||'';f.elements.min.value=p?.min??0;$('productError').textContent='';$('productDialog').showModal();
}
$('productForm').onsubmit=e=>{
 e.preventDefault();if(!can('catalog'))return;const f=e.currentTarget.elements,id=f.id.value,p=products.find(x=>x.id===id),name=f.name.value.trim(),stock=f.stock.value.trim(),min=Number(f.min.value);
 if(!name||!stock||!Number.isSafeInteger(min)||min<0||products.some(x=>x.id!==id&&x.name.toLowerCase()===name.toLowerCase())){$('productError').textContent='Проверьте название, место хранения и минимальный остаток.';return}
 const value={id:id||crypto.randomUUID(),name,stock,min,group:f.group.value};if(p)Object.assign(p,value);else products.push(value);saveCatalog();logAdminAction(p?'Изменение номенклатуры':'Добавление номенклатуры',value.name);$('productDialog').close();render();showToast('Номенклатура сохранена');
};
function cancelOperation(id){
 if(!can('correct'))return;
 const record=getOperations().find(r=>r.id===id&&!r.cancelled);if(!record)return;
 const f=$('cancelForm');f.reset();f.elements.id.value=id;$('cancelError').textContent='';$('cancelDialog').showModal();
}
$('cancelForm').onsubmit=e=>{
 e.preventDefault();if(!can('correct'))return;
 const f=e.currentTarget.elements,id=Number(f.id.value),reason=f.reason.value.trim(),rows=getOperations(),r=rows.find(x=>x.id===id);
 if(!r||r.cancelled||!reason){$('cancelError').textContent='Укажите причину отмены действующей операции.';return}
 const next=rows.map(x=>x.id===id?{...x,cancelled:true,cancelReason:reason,cancelledBy:currentStaff().name,cancelledAt:new Date().toISOString()}:x);
 if(!validBalances(next)){$('cancelError').textContent='Отмена приведёт к отрицательному остатку.';return}
 saveOperations(next);$('cancelDialog').close();render();showToast('Операция отменена, история сохранена');
};
