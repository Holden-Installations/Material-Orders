const test=require("node:test");
const assert=require("node:assert/strict");
const {B,C,normalize,pages,rules}=require("../../js/live-data.js");
const P={id:"100",name:"Sample Project",board:{id:String(B.projects)}};
const pkg=(id,name,co=[])=>({id,name,board:{id:String(B.packages)},column_values:[relation(C.p.project,[P]),relation(C.p.calloffs,co.map(id=>({id,name:id,board:{id:String(B.calloffs)}}))),field(C.p.site,"2027-01-01",JSON.stringify({date:"2027-01-01"}))]});
const field=(id,text,value=null)=>({id,text,value});const relation=(id,records)=>({...field(id,null),linked_item_ids:records.map(x=>x.id),linked_items:records});
const call=(id,pack=[],candidate="")=>({id,name:"Example "+id,board:{id:String(B.calloffs)},column_values:[relation(C.c.project,[P]),relation(C.c.sourceDeliverable,[]),relation(C.c.package,pack.map(p=>({id:p.id,name:p.name,board:{id:String(B.packages)}}))),field(C.c.packageName,candidate),field(C.c.actual,"2026-12-15",JSON.stringify({date:"2026-12-15"})),field(C.c.quantity,"10",JSON.stringify("10"))]});
const sup={id:"900",name:"Sample Supplier",board:{id:String(B.suppliers)}};
const child={id:"301",name:"Sample Subscope",board:{id:String(B.bookingChildren)},parent_item:{id:"300"},column_values:[field(C.bc.value,"100",'"100"'),relation(C.bc.supplier,[sup]),field(C.bc.quotes,JSON.stringify({version:2,quotations:[{id:"a1",supplierId:"900",supplierName:"Sample Supplier",agreedValue:100}]}))]};
const booking={id:"300",name:"Sample Project - Sample Scope",board:{id:String(B.bookings)},group:{title:P.name},subitems:[child],column_values:[]};
function order(c){return {id:"400",name:"Order 001",group:{title:P.name},board:{id:String(B.orders)},column_values:[relation(C.o.project,[P]),relation(C.o.booking,[{id:"301",name:"Subscope",board:{id:String(B.bookingChildren)}}]),relation(C.o.supplier,[sup]),field(C.o.award,"a1"),field(C.o.status,"Issued"),field(C.o.issued,"2026-12-16",JSON.stringify({date:"2026-12-16"})),field(C.o.value,"15",'"15"')],subitems:[{id:"401",name:"Sample allocation",board:{id:String(B.allocations)},parent_item:{id:"400"},column_values:[relation(C.a.calloff,[{id:c.id,name:c.name,board:{id:String(B.calloffs)}}]),field(C.a.quantity,"3",'"3"'),field(C.a.rate,"5",'"5"'),field(C.a.value,"15",'"15"'),field(C.a.received,"0",'"0"')]}]}}
test("verified link vs candidate vs unresolved",()=>{const p=pkg("200","Package A"),q=pkg("201","Package B"),a=call("1",[p]),b=call("2",[],"Package B"),c=call("3",[],"Missing");const d=normalize([p,q],[a,b,c],[booking],[]);assert.deepEqual(d.calloffs.map(c=>[c.packageIds,c.possiblePackageId]),[[["200"],null],[[],"201"],[[],null]]);assert.equal(d.scopes[0].children[0].awards.length,1);assert.equal(d.packages[0].scopeId,null);assert.equal(d.calloffs[0].qty,10)});
test("ambiguous multi-package source cannot duplicate a call-off",()=>{const p=pkg("200","Package A"),q=pkg("201","Package B"),d=normalize([p,q],[call("1",[p,q],"Package A")],[],[]);assert.deepEqual(d.calloffs[0].packageIds,[]);assert.equal(d.calloffs[0].possiblePackageId,null);assert.equal(d.calloffs[0].linkConflict,true)});
test("valid issued material order and allocation are read from the configured boards",()=>{const p=pkg("200","Package A"),c=call("1",[p]),d=normalize([p],[c],[booking],[order(c)]);assert.equal(d.orders[0].invalid,false);assert.equal(d.orders[0].scopeId,"300");assert.equal(d.orders[0].value,15);assert.equal(d.orders[0].lines[0].calloffId,"1")});
test("order total mismatch excludes record from verified commitments",()=>{const p=pkg("200","Package A"),c=call("1",[p]),o=order(c);o.column_values.find(f=>f.id===C.o.value).value='"14"';const d=normalize([p],[c],[booking],[o]);assert.equal(d.orders[0].invalid,true);assert.ok(d.orders[0].issues.includes("Order total not reconciled"));assert.equal(d.diagnostics.orderIssues,1)});
test("unassigned and incorrect subitem records are not silently accepted",()=>{const p=pkg("200","Package A");p.column_values=[];assert.equal(normalize([p],[],[],[]).diagnostics.unassignedPackages,1);assert.throws(()=>normalize([],[],[{...booking,subitems:[{...child,parent_item:{id:"wrong"}}]}],[]),/Unexpected subitem parent/)});
test("API pagination visits all pages and rejects duplicates",async()=>{const p=pkg("200","Package A"),q=pkg("201","Package B");let calls=0;const api=async query=>{assert.match(query,/^query/);calls++;return calls===1?{boards:[{id:String(B.packages),items_page:{cursor:"next",items:[p]}}]}:{next_items_page:{cursor:null,items:[q]}}};assert.equal((await pages(api,B.packages,"id name board{id}")).length,2);assert.equal(calls,2);await assert.rejects(pages(async()=>({boards:[{id:String(B.packages),items_page:{cursor:null,items:[p,p]}}]}),B.packages,"id"),/Duplicate item/)});

const source=(c,p,options={})=>{
 const deliverable={id:"d-"+c.id,name:c.name,board:{id:String(B.deliverables)},parent_item:{id:p.id,name:p.name,board:{id:String(B.packages)}},...options};
 const values=c.column_values.filter(v=>v.id!==C.c.sourceDeliverable);
 return {...c,column_values:[...values,relation(C.c.sourceDeliverable,[deliverable])]};
};
test("source deliverable verifies parent package even when legacy package text is stale",()=>{
 const p=pkg("200","Correct Package"),q=pkg("201","Old Package"),c=source(call("1",[],q.name),p);
 const d=normalize([p,q],[c],[],[]).calloffs[0];
 assert.deepEqual(d.packageIds,[p.id]);assert.equal(d.possiblePackageId,null);assert.equal(d.packageLinkSource,"source-deliverable");assert.equal(d.sourceDeliverableId,"d-1");assert.equal(d.linkConflict,false);
});
test("verified source deliverable and corroborating legacy links do not duplicate call-off",()=>{
 const p=pkg("200","Package",["1"]),c=source(call("1",[p]),p);
 assert.deepEqual(normalize([p],[c],[],[]).calloffs[0].packageIds,[p.id]);
});
test("conflicting direct or reverse relationship is quarantined",()=>{
 const p=pkg("200","Package A"),q=pkg("201","Package B",["2"]);
 for(const c of [source(call("1",[q],p.name),p),source(call("2",[],p.name),p)]){
  const r=normalize([p,q],[c],[],[]).calloffs[0];assert.deepEqual(r.packageIds,[]);assert.equal(r.possiblePackageId,null);assert.equal(r.linkConflict,true);
 }
});
test("wrong source board, wrong parent board, wrong project, or missing relation cannot verify a call-off",()=>{
 const p=pkg("200","Package A"),q=pkg("201","Package B");
 q.column_values[0]=relation(C.p.project,[{...P,id:"999",name:"Other Project"}]);
 const valid=source(call("1",[],p.name),p),missing={...valid,column_values:valid.column_values.filter(v=>v.id!==C.c.sourceDeliverable)};
 const invalid=[source(call("1",[],p.name),p,{board:{id:"wrong"}}),source(call("1",[],p.name),p,{parent_item:{id:p.id,board:{id:"wrong"}}}),source(call("1",[],p.name),q),missing];
 for(const c of invalid){const r=normalize([p,q],[c],[],[]).calloffs[0];assert.deepEqual(r.packageIds,[]);assert.equal(r.possiblePackageId,null);assert.equal(r.linkConflict,true);}
});
test("multiple source deliverables and incomplete source metadata are rejected",()=>{
 const p=pkg("200","Package A"),c=source(call("1",[],p.name),p),v=c.column_values.find(v=>v.id===C.c.sourceDeliverable);
 v.linked_item_ids.push("another");v.linked_items.push({...v.linked_items[0],id:"another"});
 assert.equal(normalize([p],[c],[],[]).calloffs[0].linkConflict,true);
 v.linked_item_ids=["absent"];v.linked_items=[];
 assert.equal(normalize([p],[c],[],[]).calloffs[0].linkConflict,true);
});
test("orders allocate to call-offs verified through their source deliverable",()=>{
 const p=pkg("200","Package A"),c=source(call("1",[],"old text"),p),d=normalize([p],[c],[booking],[order(c)]);
 assert.equal(d.orders[0].invalid,false);assert.equal(d.orders[0].lines[0].calloffId,"1");
});
test("call-off query explicitly fetches source deliverable and parent board and ID",()=>{
 const fragment=rules.find(([board])=>board===B.calloffs)[1];
 assert.ok(fragment.includes(C.c.sourceDeliverable));assert.match(fragment,/linked_items\{id name board\{id\} parent_item\{id name board\{id\}\}\}/);
 for(const [board,f] of rules.filter(([b])=>b===B.packages))assert.doesNotMatch(f,/parent_item/);
});

function blankPlan(c){
 const o=order(c);o.column_values=o.column_values.filter(f=>![C.o.booking,C.o.supplier,C.o.award,C.o.issued,C.o.value,C.o.status].includes(f.id));
 o.column_values.push(field(C.o.status,"Planned"),field(C.o.generationKey,"calloff:"+c.id));
 o.subitems[0].column_values=o.subitems[0].column_values.filter(f=>![C.a.quantity,C.a.rate,C.a.value].includes(f.id));return o;
}
test("a planned order may exist before booking, award, quantity, pricing or dates",()=>{
 const p=pkg("200","Package A"),c=call("1",[p]),o=normalize([p],[c],[booking],[blankPlan(c)]).orders[0];
 assert.equal(o.status,"Planned");assert.equal(o.generationKey,"calloff:1");assert.equal(o.invalid,false);assert.equal(o.editable,true);assert.equal(o.value,null);assert.equal(o.lines[0].qty,null);assert.equal(o.requirements.length,4);
});
test("a planned order with actual issue, receipts or unrelated call-off cannot be edited",()=>{
 const p=pkg("200","Package A"),c=call("1",[p]);for(const change of [o=>o.column_values.push(field(C.o.issued,"2026-12-16",JSON.stringify({date:"2026-12-16"}))),o=>o.subitems[0].column_values.find(f=>f.id===C.a.received).value='"1"',o=>o.subitems[0].column_values.find(f=>f.id===C.a.calloff).linked_item_ids=["999"]]){
 const o=blankPlan(c);change(o);const n=normalize([p],[c],[booking],[o]).orders[0];assert.equal(n.invalid,true);assert.equal(n.editable,false);}
});
