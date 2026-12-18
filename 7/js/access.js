const staffKey='bkhp-staff-v1';
const defaultStaff=[
{id:'admin',name:'Администратор системы',login:'admin',password:'1234',role:'admin',blocked:false},
{id:'store',name:'Кладовщик склада',login:'store',password:'1234',role:'store',blocked:false},
{id:'manager',name:'Руководитель предприятия',login:'manager',password:'1234',role:'manager',blocked:false}
];
function getStaff(){const saved=localStorage.getItem(staffKey);if(saved)return JSON.parse(saved);saveStaff(defaultStaff);return defaultStaff.map(s=>({...s}))}
function saveStaff(rows){localStorage.setItem(staffKey,JSON.stringify(rows))}
function currentStaff(){return getStaff().find(s=>s.id===sessionStorage.getItem('bkhp-user')&&!s.blocked)}
function can(permission){const user=currentStaff();return !!user&&({admin:['staff','catalog','correct','reports'],store:['create'],manager:['reports']}[user.role]||[]).includes(permission)}
function validBalances(rows){
 const amounts={};
 for(const r of [...rows].filter(r=>!r.cancelled).sort((a,b)=>a.date.localeCompare(b.date)||a.id-b.id)){
  for(const m of movements(r)){
   amounts[m.product]=(amounts[m.product]||0)+m.delta;
   if(amounts[m.product]<0)return false;
  }
 }
 return true;
}
const catalogKey='bkhp-catalog-v1';
const savedCatalog=localStorage.getItem(catalogKey);
if(savedCatalog)products.splice(0,products.length,...JSON.parse(savedCatalog));
function saveCatalog(){localStorage.setItem(catalogKey,JSON.stringify(products))}
