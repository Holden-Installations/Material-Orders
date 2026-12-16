/* Material Orders v1: authenticated, read-only data adapter. */
(function(root,factory){const api=factory();if(typeof module==="object"&&module.exports)module.exports=api;else root.MaterialLive=api;})(typeof globalThis==="object"?globalThis:this,function(){
"use strict";
const B=Object.freeze({projects:5100469221,packages:5100466592,deliverables:5100466841,calloffs:5100466561,bookings:5109239190,bookingChildren:5109239328,suppliers:5100466671,orders:5109882295,allocations:5110333569});
const C=Object.freeze({
 p:{project:"board_relation_mm5a2qa2",site:"date_mm5af4y1",calloffs:"board_relation_mm5xr73n"},
 c:{project:"board_relation_mm6xcpxy",sourceDeliverable:"board_relation_mm9gqbee",package:"board_relation_mm5a6htf",packageName:"text_mm5f3m6y",planned:"date_mm5aq6g1",actual:"date_mm6ydb86",issued:"date_mm5a7acv",required:"date_mm5arx27",quantity:"numeric_mm5a3mga",status:"color_mm5fdh5f",doc:"file_mm5fbwx9"},
 b:{budget:"numeric_mm9phjd7"},
 bc:{budget:"numeric_mma2avet",value:"numeric_mm9p27k2",supplier:"board_relation_mm9pdewb",quotes:"long_text_mm9pagq4"},
 o:{project:"board_relation_mma3zjs",generationKey:"text_mma3dx5y",booking:"board_relation_mma383pe",supplier:"board_relation_mma311j1",award:"text_mma3v38k",value:"numeric_mma3b9sm",status:"status",issued:"date_mma3ttg5",required:"date4",confirmed:"date_mma3vvp0",document:"file_mma3me27",notes:"long_text_mma3eryy"},
 a:{calloff:"board_relation_mma3jxsm",quantity:"numeric_mma3cczx",unit:"dropdown_mma3r0qf",rate:"numeric_mma3j9jc",value:"numeric_mma3kn62",received:"numeric_mma39x4g",required:"date0",status:"status"}
});
const json=JSON.stringify, sid=x=>String(x??"");
const col=(item,id)=>(item.column_values||[]).find(c=>c.id===id)||{};
const text=(item,id)=>String(col(item,id).text??"").trim();
const parse=v=>{if(typeof v==="object")return v;try{return JSON.parse(v)}catch{return null}};
const val=(item,id)=>parse(col(item,id).value);
const num=(item,id)=>{let v=val(item,id);if(v==null||v==="")v=text(item,id);if(v===""||v==null||!/^\d+(?:\.\d+)?$/.test(String(v)))return null;const n=Number(v);return Number.isFinite(n)?n:null};
const date=(item,id)=>{let v=val(item,id)?.date||text(item,id);if(!/^\d{4}-\d{2}-\d{2}$/.test(v))return null;const d=new Date(v+"T00:00:00Z");return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===v?v:null};
const ids=(item,id)=>Array.isArray(col(item,id).linked_item_ids)?col(item,id).linked_item_ids.map(sid):[];
const links=(item,id,board)=>{const a=col(item,id).linked_items;return Array.isArray(a)?a.filter(x=>sid(x.board?.id)===sid(board)).map(x=>({id:sid(x.id),name:sid(x.name)})):[]};
const files=(item,id)=>(col(item,id).files||[]).map(f=>String(f.name||"")).filter(Boolean);
const norm=s=>String(s??"").trim().toLowerCase();
const round=n=>Math.round((n+Number.EPSILON)*100)/100;
const fields="id name board{id} group{id title}";
const columnFields="id text value ... on BoardRelationValue {linked_item_ids linked_items{id name board{id}}} ... on FileValue {files{__typename ... on FileAssetValue{name}}}";
// Source deliverables are subitems. Read their parent item only on call-off queries.
const cols=(m,includeParent=false)=>`column_values(ids:${json(Object.values(m))}) { ${includeParent?columnFields.replace("linked_items{id name board{id}}","linked_items{id name board{id} parent_item{id name board{id}}}"):columnFields} }`;
const rules=[
 [B.packages,`${fields} ${cols(C.p)}`],
 [B.calloffs,`${fields} ${cols(C.c,true)}`],
 [B.bookings,`${fields} ${cols(C.b)} subitems{id name board{id} parent_item{id} ${cols(C.bc)}}`],
 [B.orders,`${fields} ${cols(C.o)} subitems{id name board{id} parent_item{id} ${cols(C.a)}}`]
];
function rejectInvalid(item,board){if(!item||!item.id||sid(item.board?.id)!==sid(board))throw Error("Unexpected item on board "+board);}
function children(item,board){if(!Array.isArray(item.subitems))throw Error("Missing subitems on item "+item.id);return item.subitems.map(c=>{rejectInvalid(c,board);if(sid(c.parent_item?.id)!==sid(item.id))throw Error("Unexpected subitem parent.");return c})}
async function pages(api,board,fragment){let result=await api(`query { boards(ids:[${board}]) { id items_page(limit:100) { cursor items { ${fragment} } } } }`);let p=result.boards?.find(b=>sid(b.id)===sid(board))?.items_page;if(!Array.isArray(p?.items))throw Error("Could not read board "+board+". Check permissions.");const out=[],seen=new Set(),cursors=new Set();while(true){for(const i of p.items){rejectInvalid(i,board);if(seen.has(sid(i.id)))throw Error("Duplicate item returned on board "+board);seen.add(sid(i.id));out.push(i)}if(!p.cursor)break;if(cursors.has(p.cursor))throw Error("Repeated page cursor.");cursors.add(p.cursor);p=(await api(`query { next_items_page(limit:100,cursor:${json(p.cursor)}) { cursor items { ${fragment} } } }`)).next_items_page;if(!Array.isArray(p?.items))throw Error("Incomplete board "+board+" results.")}return out}
function awards(item){
 const raw=text(item,C.bc.quotes),linked=ids(item,C.bc.supplier).sort(),agreed=num(item,C.bc.value);let a=[];
 if(!raw){return {awards:[],issue:linked.length||agreed!=null?"Award metadata missing":""}}
 try{
 const d=JSON.parse(raw);if(!Array.isArray(d.quotations))throw Error();
 if(d.version===2)a=d.quotations.filter(q=>q.agreedValue!=null);
 else if(d.version===1&&d.selectedQuoteId!=null)a=d.quotations.filter(q=>sid(q.id)===sid(d.selectedQuoteId)).map(q=>({...q,agreedValue:agreed??q.quotedValue}));
 else if(d.version!==1)throw Error();
 if(a.some(q=>!q.id||!q.supplierId||q.agreedValue==null||!/^\d+(?:\.\d{1,2})?$/.test(String(q.agreedValue))))throw Error();
 const keys=a.map(q=>sid(q.supplierId)).sort();if(new Set(keys).size!==keys.length||JSON.stringify(keys)!==JSON.stringify(linked))throw Error();
 if(round(a.reduce((n,q)=>n+Number(q.agreedValue),0))!==round(agreed??0))throw Error();
 return {awards:a.map(q=>({id:sid(q.id),supplierId:sid(q.supplierId),supplier:sid(q.supplierName),agreed:Number(q.agreedValue)})),issue:""};
 }catch{return {awards:[],issue:"Award metadata and supplier links require reconciliation"}}
}
// A design deliverable is the authoritative origin of a call-off. Resolve its
// actual parent package by ID, never by its descriptive name. The older direct
// and reverse relations can corroborate the source, but must not contradict it.
function resolveCalloffPackage(item,projectId,packages){
 const result={packageIds:[],possiblePackageId:null,sourceDeliverableId:null,packageLinkSource:null,linkConflict:false};
 const conflict=()=>({...result,linkConflict:true});
 const source=col(item,C.c.sourceDeliverable);
 const sourceIds=source.linked_item_ids, sourceItems=source.linked_items;
 const direct=[...new Set([...ids(item,C.c.package),...packages.filter(p=>p.calloffIds.includes(sid(item.id))).map(p=>p.id)])];
 const inProject=id=>packages.some(p=>p.id===id&&p.projectId===projectId);
 if(direct.length>1||direct.some(id=>!inProject(id)))return conflict();
 // Incomplete or unauthorised relation payloads are not treated as empty.
 if(!Array.isArray(sourceIds)||!Array.isArray(sourceItems))return conflict();
 if(sourceIds.length||sourceItems.length){
  if(sourceIds.length!==1||sourceItems.length!==1)return conflict();
  const d=sourceItems[0],deliverableId=sid(sourceIds[0]),parentId=sid(d?.parent_item?.id);
  if(!deliverableId||deliverableId!==sid(d?.id)||sid(d?.board?.id)!==sid(B.deliverables)||!parentId||sid(d?.parent_item?.board?.id)!==sid(B.packages)||!inProject(parentId))return conflict();
  result.sourceDeliverableId=deliverableId;
  if(direct.length&&direct[0]!==parentId)return conflict();
  return {...result,packageIds:[parentId],packageLinkSource:"source-deliverable"};
 }
 // An explicitly empty source can still have a verified legacy relationship.
 if(direct.length===1)return {...result,packageIds:direct,packageLinkSource:"direct"};
 // Text is a review candidate only, never a verified relationship.
 const recorded=norm(text(item,C.c.packageName));
 const candidates=recorded?packages.filter(p=>p.projectId===projectId&&norm(p.name)===recorded):[];
 if(candidates.length===1)result.possiblePackageId=candidates[0].id;
 return result;
}
function normalize(packageRows,callRows,bookingRows,orderRows){
 const projectMap=new Map(),diag={unassignedPackages:0,unassignedCalloffs:0,unassignedOrders:0,awardIssues:0,orderIssues:0};
 function getProject(item,id){const p=links(item,id,B.projects);if(p.length!==1||ids(item,id).length!==1)return null;projectMap.set(p[0].id,p[0].name);return p[0]}
 const packages=[];for(const x of packageRows){rejectInvalid(x,B.packages);let p=getProject(x,C.p.project);if(!p){diag.unassignedPackages++;continue}packages.push({id:sid(x.id),name:x.name,project:p.name,projectId:p.id,site:date(x,C.p.site),calloffIds:ids(x,C.p.calloffs),scopeId:null})}
 const calloffs=[];
 for(const x of callRows){
  rejectInvalid(x,B.calloffs);
  const p=getProject(x,C.c.project);
  if(!p){diag.unassignedCalloffs++;continue}
  const link=resolveCalloffPackage(x,p.id,packages);
  calloffs.push({id:sid(x.id),ref:x.name,project:p.name,projectId:p.id,packageIds:link.packageIds,possiblePackageId:link.possiblePackageId,sourcePackage:text(x,C.c.packageName),sourceDeliverableId:link.sourceDeliverableId,packageLinkSource:link.packageLinkSource,planned:date(x,C.c.planned),issued:date(x,C.c.actual)||date(x,C.c.issued),required:date(x,C.c.required),qty:num(x,C.c.quantity),status:text(x,C.c.status),hasDocument:files(x,C.c.doc).length>0,linkConflict:link.linkConflict});
 }
 const projectNames=new Set(projectMap.values());
 const scopes=[];for(const x of bookingRows){rejectInvalid(x,B.bookings);let p=sid(x.group?.title),name=sid(x.name),chs=children(x,B.bookingChildren).map(y=>{const parsed=awards(y);if(parsed.issue)diag.awardIssues++;return {id:sid(y.id),name:y.name,budget:num(y,C.bc.budget),...parsed}});if(!projectNames.has(p))continue;scopes.push({id:sid(x.id),project:p,name:name.startsWith(p+" - ")?name.slice(p.length+3):name,budget:num(x,C.b.budget),children:chs})}
 const orders=[];
 for(const x of orderRows){
  rejectInvalid(x,B.orders);
  const p=getProject(x,C.o.project),project=p?.name||sid(x.group?.title),status=text(x,C.o.status)||"Unspecified";
  if(!projectNames.has(project)){diag.unassignedOrders++;continue}
  const isPlan=["Planned","Draft"].includes(status),issued=date(x,C.o.issued),required=date(x,C.o.required);
  const bookingIds=ids(x,C.o.booking),bookingLinks=links(x,C.o.booking,B.bookingChildren),supplierIds=ids(x,C.o.supplier),supplierLinks=links(x,C.o.supplier,B.suppliers),awardId=text(x,C.o.award);
  const scope=scopes.find(s=>s.project===project&&s.children.some(c=>bookingIds.includes(c.id))),sub=scope?.children.find(c=>bookingIds.includes(c.id));
  const award=sub?.awards.find(a=>a.id===awardId&&supplierIds.includes(a.supplierId));
  const structural=[],issues=[],requirements=[];
  if(!p)structural.push("Project link missing");
  if(bookingIds.length===0&&isPlan)requirements.push("Booking sub-scope required before issue");
  else if(bookingIds.length!==1||bookingLinks.length!==1||bookingLinks[0].id!==bookingIds[0]||!sub)structural.push("Booking sub-scope link missing or invalid");
  if(supplierIds.length===0&&!awardId&&isPlan)requirements.push("Supplier award required before issue");
  else if(supplierIds.length!==1||supplierLinks.length!==1||!award)structural.push("Supplier award not verified");
  if(!["Planned","Draft","Issued","Partially Delivered","Delivered","Blocked","Cancelled"].includes(status))structural.push("Order status not set");
  if(["Issued","Partially Delivered","Delivered"].includes(status)&&!issued)issues.push("Actual issue date missing");
  if(isPlan&&(issued||text(x,C.o.issued)||val(x,C.o.issued)!=null))structural.push("Unissued order has an issue date");
  if(isPlan&&!required)requirements.push("Required delivery date not set");
  const nonempty=(row,id)=>text(row,id)!==""||(val(row,id)!=null&&val(row,id)!=="");
  const lines=children(x,B.allocations).map(y=>{
   const cc=ids(y,C.a.calloff),cl=links(y,C.a.calloff,B.calloffs),c=cc.length===1&&cl.length===1&&cl[0].id===cc[0]?calloffs.find(c=>c.id===cc[0]&&c.projectId===p?.id):null,q=num(y,C.a.quantity),rate=num(y,C.a.rate),received=num(y,C.a.received),amount=num(y,C.a.value),unit=text(y,C.a.unit);
   if(!c||!c.packageIds.length)structural.push("Allocation call-off link not verified");
   if(isPlan){
    if(q==null||rate==null||!unit)requirements.push("Complete allocation quantities, rates and units before issue");
    if((q==null&&nonempty(y,C.a.quantity))||(rate==null&&nonempty(y,C.a.rate)))issues.push("Invalid allocation quantity or rate");
    if(received!=null&&received!==0||received==null&&nonempty(y,C.a.received))structural.push("Unissued order has receipts or an invalid receipt value");
   }else if(q==null||rate==null)issues.push("Allocation quantity, rate or receipt invalid");
   if(q!=null&&q<=0||received!=null&&received>(q??0))issues.push("Allocation quantity, rate or receipt invalid");
   if(q!=null&&rate!=null&&(amount==null||round(q*rate)!==round(amount)))issues.push("Allocation value mismatch");
   if(isPlan&&(q==null||rate==null)&&amount!=null)issues.push("Unpriced allocation has a recorded value");
   return {id:sid(y.id),calloffId:c?.id||null,material:sid(y.name),unit,qty:q,rate,received:received??0,value:amount,required:date(y,C.a.required)};
  });
  if(!lines.length)structural.push("No order allocations");
  if(new Set(lines.map(l=>l.id)).size!==lines.length)structural.push("Duplicate allocation IDs");
  const value=num(x,C.o.value),calc=lines.length&&lines.every(l=>l.qty!=null&&l.rate!=null)?round(lines.reduce((n,l)=>n+round(l.qty*l.rate),0)):null;
  if(isPlan&&calc==null){if(value!=null||nonempty(x,C.o.value))issues.push("Unpriced order has a recorded value");}
  else if(value==null||calc==null||round(value)!==calc)issues.push("Order total not reconciled");
  const allIssues=[...new Set([...structural,...issues])];if(allIssues.length)diag.orderIssues++;
  orders.push({id:sid(x.id),ref:x.name,project,projectId:p?.id||null,generationKey:text(x,C.o.generationKey),scopeId:scope?.id||null,subscopeId:sub?.id||null,bookingIds,supplierIds,awardId,supplierId:supplierLinks[0]?.id||null,supplier:supplierLinks[0]?.name||"",status,issued,required,confirmed:date(x,C.o.confirmed),notes:text(x,C.o.notes),document:files(x,C.o.document).join(", "),lines,value,invalid:allIssues.length>0,issues:allIssues,requirements:[...new Set(requirements)],editable:isPlan&&structural.length===0});
 }
 return {projects:[...new Set([...projectNames,...orders.map(o=>o.project)])].sort(),packages,calloffs,scopes,orders,diagnostics:diag,loadedAt:new Date().toISOString()};
}
async function load(api){const result=await Promise.all(rules.map(([board,fragment])=>pages(api,board,fragment)));return normalize(...result)}
return {B,C,load,pages,normalize,rules};
});
