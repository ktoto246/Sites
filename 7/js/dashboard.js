const adminLogKey='bkhp-admin-log-v1';
function readAdminLog(){
 try{return JSON.parse(localStorage.getItem(adminLogKey))||[]}catch{return []}
}
function logAdminAction(action,subject){
 const user=currentStaff();
 if(user?.role!=='admin')return;
 const entries=readAdminLog();
 entries.push({at:new Date().toISOString(),action,subject,by:user.name});
 localStorage.setItem(adminLogKey,JSON.stringify(entries));
}
function auditEntries(){
 const entries=readAdminLog();
 for(const record of getOperations()){
  const subject='№ '+record.id+' · '+productName(record.product);
  for(const revision of record.revisions||[]){
   entries.push({at:revision.at,action:'Исправление операции',subject,by:revision.by,reason:revision.reason});
  }
  if(record.cancelled)entries.push({at:record.cancelledAt,action:'Отмена операции',subject,by:record.cancelledBy,reason:record.cancelReason});
 }
 return entries.sort((a,b)=>(b.at||'').localeCompare(a.at||''));
}
function auditTable(entries){
 return table(['Дата и время','Действие','Объект','Ответственный','Примечание'],entries.map(e=>[
  escapeHTML(e.at?new Date(e.at).toLocaleString('ru-RU'):'—'),escapeHTML(e.action),escapeHTML(e.subject),escapeHTML(e.by||'—'),escapeHTML(e.reason||'—')
 ]));
}
function dashboardBar(name,value,total,color=''){
 return '<div class="admin-bar-row"><span>'+escapeHTML(name)+'</span><div class="track"><div class="bar '+color+'" style="width:'+Math.round(total?value/total*100:0)+'%"></div></div><strong>'+fmt(value)+'</strong></div>';
}
function renderAdminDashboard(){
 if(!can('staff'))return;
 const staff=getStaff(),operations=getOperations(),entries=auditEntries();
 const blocked=staff.filter(s=>s.blocked).length;
 const cancelled=operations.filter(r=>r.cancelled).length;
 const corrected=operations.filter(r=>r.revisions?.length).length;
 const integrity=validBalances(operations);
 $('content').innerHTML='<div class="admin-welcome"><div><p>Управление доступом и контроль данных</p><h2>Состояние системы</h2><span class="admin-health '+(integrity?'':'unhealthy')+'"><i></i>'+ (integrity?'Складские остатки согласованы':'Обнаружена ошибка в остатках')+'</span></div><button class="admin-quick" data-go="staff">Управление сотрудниками <span>→</span></button></div>'+
 '<div class="cards admin-cards">'+card('Сотрудники',fmt(staff.length),fmt(staff.length-blocked)+' активных · '+fmt(blocked)+' заблокировано')+card('Номенклатура',fmt(products.length),fmt(new Set(products.map(p=>p.stock)).size)+' мест хранения')+card('Операции',fmt(operations.length),fmt(operations.length-cancelled)+' проведено')+card('Изменения записей',fmt(entries.length),fmt(corrected)+' исправлено · '+fmt(cancelled)+' отменено')+'</div>'+
 '<div class="grid admin-grid"><section class="panel"><div class="intro"><h2>Распределение сотрудников</h2><button data-go="staff">Сотрудники</button></div>'+Object.entries(roles).map(([id,name])=>dashboardBar(name,staff.filter(s=>s.role===id).length,staff.length,id==='admin'?'blue':'')).join('')+'<div class="admin-divider"></div>'+dashboardBar('Активные',staff.length-blocked,staff.length,'blue')+dashboardBar('Заблокированные',blocked,staff.length)+'</section>'+
 '<section class="panel"><div class="intro"><h2>Контроль операций</h2><button data-go="history">История</button></div>'+dashboardBar('Проведённые',operations.length-cancelled,operations.length,'blue')+dashboardBar('Исправленные',corrected,operations.length)+dashboardBar('Отменённые',cancelled,operations.length)+'<div class="admin-divider"></div><div class="admin-check"><span>Проверка отрицательных остатков</span><span class="badge '+(integrity?'':'warn')+'">'+(integrity?'Пройдена':'Ошибка')+'</span></div><div class="admin-check"><span>Записей номенклатуры</span><strong>'+fmt(products.length)+'</strong></div></section></div>'+
 '<section class="panel"><div class="intro"><h2>Последние административные действия</h2><button data-go="audit">Журнал изменений</button></div>'+(entries.length?auditTable(entries.slice(0,5)):'<div class="empty admin-empty">Изменений пока нет. Здесь появятся действия администраторов.</div>')+'</section>';
}
function renderAuditDashboard(){
 if(!can('staff'))return;
 const entries=auditEntries();
 $('content').innerHTML='<div class="cards">'+card('Действия',fmt(entries.length),'Всего в журнале')+card('Изменения учётных записей',fmt(entries.filter(e=>e.action.includes('сотрудник')||e.action.includes('учётной записи')).length),'Управление доступом')+card('Изменения операций',fmt(entries.filter(e=>e.action.includes('операции')).length),'Исправления и отмены')+'</div><section class="panel"><div class="intro"><h2>Журнал изменений</h2><button id="auditExport" class="primary">Скачать Excel (.xlsx)</button></div><div class="filters"><input id="auditSearch" placeholder="Поиск объекта, действия или сотрудника"><input type="date" id="auditDate" aria-label="Дата действия"></div><div id="auditTable"></div></section>';
 function selected(){
  const query=$('auditSearch').value.trim().toLowerCase(),date=$('auditDate').value;
  return entries.filter(e=>[e.action,e.subject,e.by,e.reason].join(' ').toLowerCase().includes(query)&&(!date||e.at?.slice(0,10)===date));
 }
 function draw(){$('auditTable').innerHTML=auditTable(selected())}
 $('auditSearch').oninput=draw;$('auditDate').onchange=draw;
 $('auditExport').onclick=()=>{if(can('staff'))exportExcel('Журнал изменений '+dateAgo(0),[['Дата и время','Действие','Объект','Ответственный','Причина'],...selected().map(e=>[e.at||'',e.action,e.subject,e.by||'',e.reason||''])])};
 draw();
}
