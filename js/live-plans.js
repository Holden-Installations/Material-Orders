/* Material Orders: update existing planned/draft records only. No create, issue, receipt or delete operations. */
(function(root,factory){const api=factory(typeof module==='object'&&module.exports?require('./live-data.js'):root.MaterialLive);if(typeof module==='object'&&module.exports)module.exports=api;else root.MaterialPlans=api;})(typeof globalThis==='object'?globalThis:this,function(L){
'use strict';
const {B,C}=L;
const UNITS=Object.freeze(['ea','m','m²','m³','kg','t','set','lot','pack','Other']);
const MUTATION='mutation SaveMaterialPlan($boardId:ID!,$itemId:ID!,$values:JSON!){change_multiple_column_values(board_id:$boardId,item_id:$itemId,column_values:$values){id board{id}}}';
const parentFields=Object.freeze([C.o.booking,C.o.supplier,C.o.award,C.o.required,C.o.confirmed,C.o.notes,C.o.value]);
const lineFields=Object.freeze([C.a.quantity,C.a.rate,C.a.unit,C.a.value]);
const str=v=>String(v??'');
const round=v=>Math.round((v+Number.EPSILON)*100)/100;
function plan(o){return !!o&&['Planned','Draft'].includes(o.status)&&o.editable===true;}
function snapshot(o){return JSON.stringify([o.id,o.projectId,o.project,o.status,o.issued,o.ref,o.generationKey,o.bookingIds,o.supplierIds,o.scopeId,o.subscopeId,o.awardId,o.supplierId,o.required,o.confirmed,o.notes,o.document,o.value,o.lines.map(l=>[l.id,l.calloffId,l.material,l.qty,l.rate,l.unit,l.received,l.value,l.required]).sort((a,b)=>a[0].localeCompare(b[0]))]);}
function formFor(o){if(!plan(o))throw Error('This order cannot be edited in live planning.');return {subscopeId:o.subscopeId||'',awardId:o.awardId||'',required:o.required||'',confirmed:o.confirmed||'',notes:o.notes||'',lines:o.lines.map(l=>({id:l.id,qty:str(l.qty),rate:str(l.rate),unit:l.unit||''}))};}
function bookingChoices(data,project){return data.scopes.filter(s=>s.project===project).flatMap(s=>s.children.map(ch=>({...ch,scopeId:s.id,scopeName:s.name})));}
function number(v,label,positive){const t=str(v).trim();if(!t)return null;if(!/^\d+(?:\.\d{1,6})?$/.test(t))throw Error(label+' must be a non-negative number.');const n=Number(t);if(!Number.isFinite(n)||n>1e9||(positive&&n<=0))throw Error('Check '+label+'.');return n;}
function date(v,label){const t=str(v).trim();if(!t)return null;const d=new Date(t+'T00:00:00Z');if(!/^\d{4}-\d{2}-\d{2}$/.test(t)||!Number.isFinite(d.getTime())||d.toISOString().slice(0,10)!==t)throw Error('Enter a valid '+label+'.');return t;}
function validate(data,order,form){
 if(!plan(order))throw Error('Only structurally verified Planned or Draft orders can be edited.');
 if(!form||!Array.isArray(form.lines)||form.lines.length!==order.lines.length)throw Error('Allocation list changed. Refresh first.');
 const sub=form.subscopeId?bookingChoices(data,order.project).find(x=>x.id===str(form.subscopeId)):null;
 if(form.subscopeId&&!sub)throw Error('Select a booking sub-scope belonging to this project.');
 const award=form.awardId?sub?.awards.find(a=>a.id===str(form.awardId)):null;
 if(form.awardId&&!award)throw Error('Select an existing verified supplier award on this booking sub-scope.');
 const known=new Map(order.lines.map(l=>[l.id,l]));const seen=new Set();
 const lines=form.lines.map(f=>{const id=str(f.id),l=known.get(id);if(!l||seen.has(id))throw Error('Allocation ID no longer matches the order.');seen.add(id);const qty=number(f.qty,'quantity',true),rate=number(f.rate,'unit rate',false),unit=str(f.unit);if(unit&&!UNITS.includes(unit))throw Error('Select a valid unit of measure.');const value=qty!=null&&rate!=null?round(qty*rate):null;if(value!=null&&!Number.isSafeInteger(Math.round(value*100)))throw Error('Allocation value is too large.');return {id,qty,rate,unit,value};});
 const value=lines.every(l=>l.value!=null)?round(lines.reduce((n,l)=>n+l.value,0)):null;if(value!=null&&!Number.isSafeInteger(Math.round(value*100)))throw Error('Order value is too large.');
 const notes=str(form.notes).trim();if(notes.length>4000)throw Error('Commercial notes must be 4,000 characters or fewer.');
 return {subscopeId:sub?.id||null,awardId:award?.id||'',supplierId:award?.supplierId||null,required:date(form.required,'required delivery date'),confirmed:date(form.confirmed,'confirmed delivery date'),notes,lines,value};
}
const same=(a,b)=>JSON.stringify(a??null)===JSON.stringify(b??null);
const relation=id=>{if(!id)return null;if(!/^\d+$/.test(str(id))||!Number.isSafeInteger(Number(id))||Number(id)<=0)throw Error("Invalid linked item ID.");return {item_ids:[Number(id)]};};
const dateValue=v=>v?{date:v}:null;
function updates(order,want){
 const out=[];for(const line of want.lines){const old=order.lines.find(l=>l.id===line.id);const values={};if(!same(old.qty,line.qty))values[C.a.quantity]=line.qty;if(!same(old.rate,line.rate))values[C.a.rate]=line.rate;if(str(old.unit)!==line.unit)values[C.a.unit]=line.unit?{ids:[UNITS.indexOf(line.unit)+1]}:null;if(!same(old.value,line.value))values[C.a.value]=line.value;if(Object.keys(values).length)out.push({boardId:B.allocations,itemId:line.id,values});}
 const values={};if(!same(order.subscopeId,want.subscopeId))values[C.o.booking]=relation(want.subscopeId);if(!same(order.supplierId,want.supplierId))values[C.o.supplier]=relation(want.supplierId);if(str(order.awardId)!==want.awardId)values[C.o.award]=want.awardId||null;if(!same(order.required,want.required))values[C.o.required]=dateValue(want.required);if(!same(order.confirmed,want.confirmed))values[C.o.confirmed]=dateValue(want.confirmed);if(str(order.notes)!==want.notes)values[C.o.notes]=want.notes?{text:want.notes}:null;if(!same(order.value,want.value))values[C.o.value]=want.value;
 if(Object.keys(values).length)out.push({boardId:B.orders,itemId:order.id,values});return out;
}
function allowed(update){const {boardId,itemId,values}=update||{};const keys=boardId===B.orders?parentFields:boardId===B.allocations?lineFields:null;return !!keys&&/^\d+$/.test(str(itemId))&&values&&typeof values==='object'&&!Array.isArray(values)&&Object.keys(values).length>0&&Object.keys(values).every(k=>keys.includes(k));}
function variables(update){if(!allowed(update))throw Error('Write rejected: outside configured planning columns.');return {boardId:str(update.boardId),itemId:str(update.itemId),values:JSON.stringify(update.values)};}
function verify(order,want){if(!plan(order)||order.invalid||!same(order.subscopeId,want.subscopeId)||str(order.awardId)!==want.awardId||!same(order.supplierId,want.supplierId)||!same(order.required,want.required)||!same(order.confirmed,want.confirmed)||str(order.notes)!==want.notes||!same(order.value,want.value)||order.lines.length!==want.lines.length)return false;return want.lines.every(f=>{const l=order.lines.find(x=>x.id===f.id);return l&&same(l.qty,f.qty)&&same(l.rate,f.rate)&&str(l.unit)===f.unit&&same(l.value,f.value);});}
async function save(io,baseline,form){
 // Refresh all relevant source and booking data before the first write. The
 // caller may not overwrite a stale snapshot; all writes are explicitly scoped.
 const data=await io.read(),fresh=data.orders.find(o=>o.id===baseline.id);
 if(!fresh||!plan(fresh)||snapshot(fresh)!==snapshot(baseline))throw Error('Order changed since it was opened. Refresh and review the current record.');
 const want=validate(data,fresh,form),ops=updates(fresh,want);let attempted=0;
 try{for(const op of ops){attempted++;await io.write(op);}const after=ops.length?await io.read():data;const checked=after.orders.find(o=>o.id===baseline.id);if(!verify(checked,want))throw Error('Saved values could not be verified.');return {data:after,order:checked,changed:ops.length>0};}
 catch(e){throw Error(attempted?'Save incomplete or not verified. Some fields may have changed; refresh and review before retrying. '+(e.message||e):e.message||e);}
}
return {UNITS,MUTATION,plan,formFor,bookingChoices,validate,updates,allowed,variables,verify,save};
});
