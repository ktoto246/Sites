const products = [
 {id:'wheat',name:'Пшеница мягкая',group:'Зерно',stock:'Зернохранилище № 1',min:30000},
 {id:'durum',name:'Пшеница твёрдая',group:'Зерно',stock:'Зернохранилище № 2',min:20000},
 {id:'rye',name:'Рожь',group:'Зерно',stock:'Зернохранилище № 2',min:10000},
 {id:'flour',name:'Мука пшеничная высшего сорта',group:'Мука',stock:'Склад готовой продукции',min:15000},
 {id:'first',name:'Мука пшеничная первого сорта',group:'Мука',stock:'Склад готовой продукции',min:8000},
 {id:'pasta',name:'Мука макаронная',group:'Мука',stock:'Склад готовой продукции',min:8000},
 {id:'ryeflour',name:'Мука ржаная обдирная',group:'Мука',stock:'Склад готовой продукции',min:5000}
];
const labels={receipt:'Поступление',production:'Производство',shipment:'Отгрузка'};
const roles={admin:'Администратор',store:'Кладовщик',manager:'Руководитель'};
function dateAgo(days){const d=new Date();d.setDate(d.getDate()-days);return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')}
function seed(){
 const rows=[['receipt','wheat',180000,12,'Начальные запасы'],['receipt','durum',120000,12,'Начальные запасы'],['receipt','rye',42000,12,'Начальные запасы'],['production','flour',63000,10,'Мельзавод № 6'],['production','first',21000,9,'Мельзавод № 6'],['production','pasta',42000,8,'Мельзавод № 5'],['production','ryeflour',12000,7,'Мельзавод № 6'],['receipt','wheat',35000,4,'ООО «Агро»'],['shipment','flour',18000,3,'ООО «Хлеб»'],['receipt','durum',27000,2,'ООО «Колос»'],['shipment','pasta',10000,1,'ООО «Пищепром»'],['shipment','ryeflour',8000,0,'ООО «Хлеб»']];
 const sources={flour:'wheat',first:'wheat',pasta:'durum',ryeflour:'rye'};
 return rows.map((r,i)=>({id:i+1,type:r[0],product:r[1],quantity:r[2],date:dateAgo(r[3]),note:r[4],author:'Кладовщик',...(r[0]==='production'?{material:sources[r[1]],consumed:Math.ceil(r[2]/0.75)}:{})}));
}
const key='bkhp-operations-v1';
function getOperations(){try{const data=JSON.parse(localStorage.getItem(key));if(Array.isArray(data))return data}catch{}const data=seed();saveOperations(data);return data}
function saveOperations(data){localStorage.setItem(key,JSON.stringify(data))}
function movements(row){
 if(row.cancelled)return [];
 const result=[{product:row.product,type:row.type,quantity:row.quantity,delta:row.type==='shipment'?-row.quantity:row.quantity}];
 if(row.type==='production'&&row.material&&row.consumed>0)result.push({product:row.material,type:'consumption',quantity:row.consumed,delta:-row.consumed});
 return result;
}
function balances(rows=getOperations()){const entries=rows.flatMap(movements);return products.map(p=>({...p,quantity:entries.filter(r=>r.product===p.id).reduce((sum,r)=>sum+r.delta,0)}))}


