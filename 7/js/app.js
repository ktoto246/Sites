const $=id=>document.getElementById(id);
const fmt=n=>new Intl.NumberFormat('ru-RU').format(n);
const tons=n=>fmt(Math.round(n/100)/10)+' т';
const escapeHTML=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pages=[{id:'adminDashboard',title:'Управление системой',icon:'▦',admin:true},{id:'audit',title:'Журнал изменений',icon:'◷',admin:true},{id:'dashboard',title:'Обзор склада',icon:'▦'},{id:'stocks',title:'Складские остатки',icon:'▤'},{id:'receipt',title:'Поступление зерна',icon:'↓'},{id:'production',title:'Производство муки',icon:'◇'},{id:'shipment',title:'Отгрузки',icon:'↑'},{id:'history',title:'История операций',icon:'◷'},{id:'reports',title:'Отчёты',icon:'▥'},{id:'staff',title:'Сотрудники',icon:'♙'}];
let role=currentStaff()?.role,page='dashboard';
const editable=()=>can('create');
const productName=id=>products.find(p=>p.id===id)?.name||id;
const card=(label,value,sub)=>'<article class="card"><div class="muted">'+label+'</div><div class="value">'+value+'</div><div class="muted">'+sub+'</div></article>';
const sorted=rows=>[...rows].sort((a,b)=>b.date.localeCompare(a.date)||b.id-a.id);
function table(headers,rows){return '<div class="table-wrap"><table><thead><tr>'+headers.map(h=>'<th>'+h+'</th>').join('')+'</tr></thead><tbody>'+ (rows.length?rows.map(r=>'<tr>'+r.map(c=>'<td>'+c+'</td>').join('')+'</tr>').join(''):'<tr><td colspan="'+headers.length+'" class="empty">Нет данных за выбранный период</td></tr>')+'</tbody></table></div>'}
function operationTable(rows){return table(['Дата','Операция','Продукция','Количество','Контрагент / примечание','Сотрудник','Статус / действия'],sorted(rows).map(r=>[r.date.split('-').reverse().join('.'),'<span class="badge '+(r.type==='shipment'?'out':'')+'">'+labels[r.type]+'</span>',escapeHTML(productName(r.product)),(r.type==='shipment'?'−':'+')+fmt(r.quantity)+' кг'+(r.material?'<br><small>Расход: '+escapeHTML(productName(r.material))+' −'+fmt(r.consumed)+' кг</small>':''),escapeHTML(r.note)+(r.revisions?.length?'<details><summary>История исправлений</summary>'+r.revisions.map(v=>'<p>'+escapeHTML(v.by)+' · '+escapeHTML(v.reason)+'<br>'+escapeHTML(labels[v.type])+' · '+escapeHTML(productName(v.product))+' · '+fmt(v.quantity)+' кг '+(v.material?'(расход '+escapeHTML(productName(v.material))+' '+fmt(v.consumed)+' кг) ':'')+' · '+escapeHTML(v.date)+'<br>'+escapeHTML(v.note)+'</p>').join('')+'</details>':''),escapeHTML(r.author),r.cancelled?'<span class="badge warn">Отменена</span> '+escapeHTML(r.cancelReason||'')+'<br><small>'+escapeHTML(r.cancelledBy||'')+'</small>':can('correct')?'<button data-edit-operation="'+r.id+'">Исправить</button> <button data-cancel="'+r.id+'">Отменить</button>':'<span class="badge">Проведена</span>']))}
function showToast(message){$('toast').textContent=message;$('toast').style.display='block';setTimeout(()=>$('toast').style.display='none',3000)}
function start(){
 role=currentStaff()?.role; if(!roles[role]){role=null;$('login').hidden=false;$('app').hidden=true;return}
 if(page==='dashboard'&&role==='admin')page='adminDashboard';
 if(role!=='admin'&&['adminDashboard','audit','staff'].includes(page))page='dashboard';
 $('login').hidden=true;$('app').hidden=false;$('user').textContent=currentStaff().name+' · '+roles[role];
 $('nav').innerHTML=pages.filter(p=>!p.admin||can('staff')).filter(p=>p.id!=='staff'||can('staff')).filter(p=>p.id!=='reports'||can('reports')).map(p=>'<button data-page="'+p.id+'"><span class="nav-symbol">'+p.icon+'</span>'+p.title+'</button>').join('');
 $('nav').querySelectorAll('button').forEach(b=>b.onclick=()=>{page=b.dataset.page;render()});
 render();
}
function render(){
 if(!currentStaff()){start();return}
 if(['adminDashboard','audit','staff'].includes(page)&&!can('staff'))page='dashboard';
 $('title').textContent=pages.find(p=>p.id===page).title;
 $('nav').querySelectorAll('button').forEach(b=>b.classList.toggle('active',b.dataset.page===page));
 if(page==='adminDashboard'){renderAdminDashboard();return} if(page==='audit'){renderAuditDashboard();return} if(page==='staff'){renderStaff();return} if(page==='reports'&&!can('reports')){page='dashboard';render();return} const allRows=getOperations(),rows=allRows.filter(r=>!r.cancelled),stock=balances(rows);
 if(page==='dashboard'){
  const grain=stock.filter(p=>p.group==='Зерно').reduce((s,p)=>s+p.quantity,0),flour=stock.filter(p=>p.group==='Мука').reduce((s,p)=>s+p.quantity,0);
  const low=stock.filter(p=>p.quantity<p.min),max=Math.max(1,...stock.map(p=>p.quantity));
  $('content').innerHTML='<div class="intro"><p>Состояние складов на '+new Date().toLocaleDateString('ru-RU')+'</p>'+(editable()?'<button class="primary" id="newOperation">+ Новая операция</button>':'')+'</div><div class="cards">'+card('Запасы зерна',tons(grain),'Сырьё на хранении')+card('Готовая продукция',tons(flour),'Мука на складе')+card('Низкие остатки',fmt(low.length),'Позиций ниже нормы')+'</div><div class="grid"><section class="panel"><h2>Запасы по продукции</h2>'+stock.map(p=>'<div class="chart-row"><span>'+escapeHTML(p.name)+'</span><div class="track"><div class="bar '+(p.group==='Мука'?'blue':'')+'" style="width:'+Math.max(0,p.quantity/max*100)+'%"></div></div><strong>'+tons(p.quantity)+'</strong></div>').join('')+'<p class="muted">Пшеничный — зерно · Синий — мука</p></section><section class="panel"><h2>Требуют внимания</h2>'+(low.length?low.map(p=>'<div class="alert"><div>'+escapeHTML(p.name)+'<div class="muted">Минимум '+tons(p.min)+'</div></div><span class="badge warn">'+tons(p.quantity)+'</span></div>').join(''):'<p>Все остатки выше минимального уровня.</p>')+'</section></div><section class="panel"><h2>Последние операции</h2>'+operationTable(sorted(rows).slice(0,5))+'</section>';
 }else if(page==='stocks'){
  $('content').innerHTML='<section class="panel"><div class="intro"><h2>Номенклатура склада</h2>'+ (can('catalog')?'<button id="addProduct" class="primary">+ Добавить продукцию</button>':'')+'</div><div class="filters"><input id="search" placeholder="Поиск продукции"><select id="group"><option value="">Все категории</option><option>Зерно</option><option>Мука</option></select></div><div id="stockTable"></div></section>';
  const draw=()=>{$('stockTable').innerHTML=table(['Продукция','Категория','Место хранения','Остаток','Минимум','Состояние',...(can('catalog')?['Действия']:[])],stock.filter(p=>p.name.toLowerCase().includes($('search').value.toLowerCase())&&(!$('group').value||p.group===$('group').value)).map(p=>[escapeHTML(p.name),p.group,escapeHTML(p.stock),fmt(p.quantity)+' кг',fmt(p.min)+' кг','<span class="badge '+(p.quantity<p.min?'warn':'')+'">'+(p.quantity<p.min?'Низкий остаток':'В норме')+'</span>',...(can('catalog')?['<button data-product="'+p.id+'">Изменить</button>']:[])]))};$('search').oninput=draw;$('group').onchange=draw;draw();if($('addProduct'))$('addProduct').onclick=()=>editProduct();
 }else if(page==='reports'){
  $('content').innerHTML='<section class="panel"><div class="intro"><h2>Отчёт о движении продукции</h2><button id="export" class="primary">Скачать Excel (.xlsx)</button></div><div class="filters"><label>С<input type="date" id="from" value="'+dateAgo(30)+'"></label><label>По<input type="date" id="to" value="'+dateAgo(0)+'"></label></div><div id="report"></div></section>';
  const headers=['Продукция','Остаток на начало, кг','Поступило, кг','Произведено, кг','Отгружено, кг','Израсходовано зерна, кг','Остаток на конец, кг'];
  function reportData(){
   const from=$('from').value,to=$('to').value;
   if(!from||!to||from>to)return null;
   const selected=rows.filter(r=>r.date>=from&&r.date<=to);
   const items=products.map(p=>{
    const before=rows.filter(r=>r.date<from).flatMap(movements).filter(m=>m.product===p.id).reduce((s,m)=>s+m.delta,0);
    const sums=[...Object.keys(labels),'consumption'].map(t=>selected.flatMap(movements).filter(r=>r.product===p.id&&r.type===t).reduce((s,r)=>s+r.quantity,0));
    return [p.name,before,...sums,before+sums[0]+sums[1]-sums[2]-sums[3]];
   });
   return {from,to,selected,items};
  }
  function draw(){
   const report=reportData();$('export').disabled=!report;
   if(!report){$('report').textContent='Укажите корректный период.';return}
   $('report').innerHTML='<div class="cards">'+Object.entries(labels).map(([type,label])=>card(label,tons(report.selected.filter(r=>r.type===type).reduce((s,r)=>s+r.quantity,0)),'За выбранный период')).join('')+'</div><h2>Движение по номенклатуре</h2>'+table(headers,report.items.map(r=>[escapeHTML(r[0]),...r.slice(1).map(fmt)]));
  }
  $('from').onchange=draw;$('to').onchange=draw;
  $('export').onclick=()=>{const report=reportData();if(can('reports')&&report)exportExcel('Складской отчёт '+report.from+' — '+report.to,[['АО «Балкомхлебопродукт»'],['Период',report.from,report.to],headers,...report.items])};draw();
 }else{
  const list=page==='history'?allRows:allRows.filter(r=>r.type===page);
  $('content').innerHTML='<div class="intro"><p>Записей: '+list.length+'</p>'+(editable()?'<button class="primary" id="newOperation">+ Добавить операцию</button>':'')+'</div><section class="panel"><div class="filters"><input id="search" placeholder="Поиск продукции, контрагента, сотрудника"><input type="date" id="filterDate" aria-label="Дата операции"><select id="statusFilter" aria-label="Статус операции"><option value="">Все статусы</option><option value="active">Проведена</option><option value="cancelled">Отменена</option></select>'+ (page==='history'?'<select id="typeFilter" aria-label="Тип операции"><option value="">Все операции</option><option value="receipt">Поступление</option><option value="production">Производство</option><option value="shipment">Отгрузка</option></select>':'')+'</div><div id="list"></div></section>';
  const draw=()=>{$('list').innerHTML=operationTable(list.filter(r=>(productName(r.product)+' '+r.note+' '+r.author).toLowerCase().includes($('search').value.toLowerCase())&&(!$('filterDate').value||r.date===$('filterDate').value)&&(!$('statusFilter').value||($('statusFilter').value==='cancelled'?r.cancelled:!r.cancelled))&&(!$('typeFilter')||!$('typeFilter').value||r.type===$('typeFilter').value)))};$('search').oninput=draw;$('filterDate').onchange=draw;$('statusFilter').onchange=draw;if($('typeFilter'))$('typeFilter').onchange=draw;draw();
 }
 if($('newOperation'))$('newOperation').onclick=()=>openOperation(labels[page]?page:'receipt');
}
let editingOperation=null;
function openOperation(type,record=null){
 if(!editable()&&!can("correct"))return;
 editingOperation=record;const f=$('operationForm');f.reset();f.elements.type.value=type;f.elements.date.value=dateAgo(0);f.elements.date.max=dateAgo(0);$('formError').textContent='';updateProducts();if(record){f.elements.product.value=record.product;f.elements.quantity.value=record.quantity;f.elements.date.value=record.date;f.elements.note.value=record.note;f.elements.material.value=record.material||f.elements.material.value;f.elements.consumed.value=record.consumed||''}$('revisionField').hidden=!record;f.elements.revisionReason.required=!!record;$('operation').querySelector('h2').textContent=record?'Исправление операции':'Новая операция';$('operation').showModal();
}
function updateProducts(){
 const f=$('operationForm'),type=f.elements.type.value;
 $('materialFields').hidden=type!=='production';
 f.elements.material.required=type==='production';f.elements.consumed.required=type==='production';
 f.elements.material.innerHTML=products.filter(p=>p.group==='Зерно').map(p=>'<option value="'+p.id+'">'+escapeHTML(p.name)+'</option>').join('');
 f.elements.product.innerHTML=products.filter(p=>type==='shipment'||(type==='receipt'?p.group==='Зерно':p.group==='Мука')).map(p=>'<option value="'+p.id+'">'+escapeHTML(p.name)+'</option>').join('');
}
$('operationForm').elements.type.onchange=updateProducts;
$('closeDialog').onclick=()=>$('operation').close();
$('operationForm').onsubmit=e=>{
 e.preventDefault();if(!editable()&&!can("correct"))return;
 const f=e.currentTarget,fields=new FormData(f),quantity=Number(fields.get('quantity')),product=fields.get('product'),type=fields.get('type'),date=fields.get('date'),rows=getOperations();
 if(!Number.isSafeInteger(quantity)||quantity<=0||!fields.get('note').trim()||date>dateAgo(0)){ $('formError').textContent='Проверьте количество, дату и примечание.';return }
 const edit=editingOperation&&rows.find(r=>r.id===editingOperation.id&&!r.cancelled);
 if(editingOperation&&(!can('correct')||!edit))return;
 if(!editingOperation&&!can('create'))return;
 const reason=edit?String(fields.get('revisionReason')).trim():null;
 if(edit&&!reason){$('formError').textContent='Укажите причину исправления.';return}
 const record={id:edit?edit.id:Math.max(0,...rows.map(r=>r.id))+1,type,product,quantity,date,note:fields.get('note').trim(),author:edit?edit.author:currentStaff().name,authorId:edit?edit.authorId:currentStaff().id};
 if(type==='production'){
  const material=products.find(p=>p.id===fields.get('material')&&p.group==='Зерно'),consumed=Number(fields.get('consumed'));
  if(!material||!Number.isSafeInteger(consumed)||consumed<quantity){$('formError').textContent='Проверьте расход зерна: он должен быть не меньше выпуска муки.';return}
  record.material=material.id;record.consumed=consumed;
 }
 if(edit)record.revisions=[...(edit.revisions||[]),{type:edit.type,product:edit.product,quantity:edit.quantity,date:edit.date,note:edit.note,material:edit.material,consumed:edit.consumed,reason:reason.trim(),by:currentStaff().name,at:new Date().toISOString()}];
 const next=edit?rows.map(r=>r.id===edit.id?record:r):[...rows,record];
 if(!validBalances(next)){$('formError').textContent='Операция приведёт к отрицательному остатку.';return}
 try{saveOperations(next);$('operation').close();render();showToast('Операция сохранена')}catch{$('formError').textContent='Не удалось сохранить данные.'}
};
function signIn(login,password){const user=getStaff().find(s=>s.login===login.trim().toLowerCase()&&s.password===password&&!s.blocked);if(!user){$('loginError').textContent='Неверный логин, пароль или учётная запись заблокирована';return}sessionStorage.setItem('bkhp-user',user.id);$('password').value='';$('loginError').textContent='';page='dashboard';start()}
$('loginForm').onsubmit=e=>{e.preventDefault();signIn($('loginName').value,$('password').value)};
document.querySelectorAll('[data-quick]').forEach(b=>b.onclick=()=>signIn(b.dataset.quick,'1234'));
$('logout').onclick=()=>{sessionStorage.removeItem('bkhp-user');sessionStorage.removeItem('bkhp-role');role=null;start()};
document.addEventListener('click',e=>{const go=e.target.closest('[data-go]');if(go&&can('staff')&&pages.some(p=>p.id===go.dataset.go)){page=go.dataset.go;render();return}const edit=e.target.closest('[data-edit-operation]');if(edit&&can('correct')){const r=getOperations().find(x=>x.id===Number(edit.dataset.editOperation)&&!x.cancelled);if(r)openOperation(r.type,r)}const b=e.target.closest('[data-cancel]');if(b)cancelOperation(Number(b.dataset.cancel));const p=e.target.closest('[data-product]');if(p)editProduct(p.dataset.product)});
window.addEventListener('storage',()=>{if(!currentStaff()||currentStaff().role!==role){page='dashboard';start()}});
start();
