const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");const MaterialLive=require("../../js/live-data");
const MaterialPlans=require("../../js/live-plans");
const js=fs.readFileSync(require.resolve("../../js/app.js"),"utf8");
function harness(){
 const els=new Map();class E {constructor(id){this.id=id;this.textContent="";this.innerHTML="";this.value="";this.open=false;this.hidden=false;this.disabled=false;this.listeners={};this.classList={toggle(){},add(){},remove(){}}}addEventListener(t,f){this.listeners[t]=f}setAttribute(){}removeAttribute(){}showModal(){this.open=true}close(){this.open=false;this.listeners.close?.()}querySelector(){return null}}
 const document={getElementById(id){if(!els.has(id))els.set(id,new E(id));return els.get(id)}};const context=vm.createContext({document,MaterialLive,MaterialPlans,Intl,Math,Date,JSON,String,Number,Array,Set,Map,console,CSS:{escape:x=>x},setTimeout:()=>0,clearTimeout(){}});
 vm.runInContext(js,context);return {run:s=>vm.runInContext(s,context),el:id=>document.getElementById(id)};
}
test("demo supports split and consolidate, receipts, and does not change live state",()=>{const {run,el}=harness();assert.equal(run("demo"),true);assert.equal(run("projectPackages().length"),5);assert.equal(run('remaining(dataset.calloffs.find(c=>c.id==="c1"))'),80);run('selected=new Set(["c1","c2"]);showBuilder()');assert.equal(run("builder.lines.length"),2);run('builder.lines[0].qty="999";updateBuilder()');assert.equal(el("save-draft").disabled,true);run('builder.lines[0].qty="30";builder.lines[1].qty="20";updateBuilder()');assert.equal(el("builder-total").textContent,"€2,275.00");run("saveDraft()");assert.equal(run("orders[2].status"),"Draft");assert.equal(run('remaining(dataset.calloffs.find(c=>c.id==="c1"))'),50);run("openOrder(orders[2].id)");el("drawer-footer").listeners.click({target:{closest:()=>({id:"issue-order"})}});assert.equal(run("orders[2].status"),"Issued");el("receipt-0").value="31";run("receipt(0)");assert.equal(run("orders[2].lines[0].received"),0);el("receipt-0").value="30";run("receipt(0)");assert.equal(run("orders[2].status"),"Partially Delivered");el("receipt-1").value="20";run("receipt(1)");assert.equal(run("orders[2].status"),"Delivered");run("closeDrawer();setMode(false)");assert.equal(run("orders.length"),0);assert.equal(run("demo"),false)});
test("wrong host never permits live board access",async()=>{const {run,el}=harness();run("setMode(false);acceptContext({data:{boardId:9999}})");assert.equal(run("liveStatus"),"error");assert.match(el("notice").innerHTML,/only/);assert.equal(run("projectPackages().length"),0);await assert.rejects(run('liveApi("query { me { id } }",epoch)'),/context changed/)});
test("validated live records display without edit, issue or receipt actions",()=>{const {run,el}=harness();run(`setMode(false);liveStatus="ready";applyLive({projects:["Sample X"],packages:[{id:"p",name:"Sample X - Area",project:"Sample X",site:null,calloffIds:[]}],calloffs:[],scopes:[],orders:[{id:"o",ref:"Test Order",project:"Sample X",scopeId:null,subscopeId:null,supplier:"",status:"Issued",issued:null,required:null,confirmed:null,notes:"",document:"",lines:[{calloffId:null,material:"Sample",qty:4,rate:2,received:0,unit:"ea"}],value:8,invalid:true,issues:["Supplier award not verified"]}],diagnostics:{orderIssues:1}})`);assert.equal(run("projectPackages().length"),1);assert.equal(run("activeOrders().length"),0);run('setView("orders");openOrder("o")');assert.match(el("drawer-body").innerHTML,/Supplier award not verified/);assert.doesNotMatch(el("drawer-body").innerHTML,/data-receive=/);assert.doesNotMatch(el("drawer-footer").innerHTML,/issue-order/);run("receipt(0)");assert.equal(run("orders[0].lines[0].received"),0)});
test("live planned order can be prepared without booking and does not expose issue or receipt actions",()=>{
 const {run,el}=harness();
 run(`setMode(false);liveStatus="ready";applyLive({projects:["Sample X"],packages:[{id:"200",name:"Sample X - Area",project:"Sample X"}],calloffs:[{id:"1",ref:"Call-off 1",project:"Sample X",packageIds:["200"],qty:null}],scopes:[],orders:[{id:"400",project:"Sample X",projectId:"100",ref:"MO-1",status:"Planned",editable:true,invalid:false,requirements:["Booking sub-scope required before issue"],issued:null,generationKey:"calloff:1",bookingIds:[],supplierIds:[],scopeId:null,subscopeId:null,awardId:"",supplierId:null,required:null,confirmed:null,notes:"",document:"",value:null,lines:[{id:"401",calloffId:"1",material:"Panels",qty:null,rate:null,unit:"",value:null,received:0,required:null}]}],diagnostics:{}});setView("orders");openOrder("400")`);
 assert.match(el("drawer-footer").innerHTML,/Edit plan/);assert.doesNotMatch(el("drawer-footer").innerHTML,/issue-order/);run("openPlanEditor()");assert.match(el("drawer-body").innerHTML,/Awaiting booking order/);assert.match(el("drawer-body").innerHTML,/Quantity/);assert.match(el("drawer-footer").innerHTML,/Save plan/);assert.equal(el("save-plan").disabled,false);run('planEditor.form.lines[0].qty="10";planEditor.form.lines[0].rate="3.25";updatePlanEditor()');assert.equal(el("plan-total").textContent,"€32.50");run('planEditor.form.lines[0].qty="-1";updatePlanEditor()');assert.equal(el("save-plan").disabled,true);
});

test("orders are the default view; commercial summary and search filters use live order data",()=>{
 const {run,el}=harness();
 run(`setMode(false);liveStatus="ready";applyLive({projects:["Project 1"],packages:[{id:"p",name:"Project 1 - Area A",project:"Project 1"}],calloffs:[{id:"c",ref:"BQ-001",project:"Project 1",packageIds:["p"]}],scopes:[{id:"s",name:"Whitewall",project:"Project 1",children:[{id:"sub",name:"Flashings",awards:[]}]}],orders:[
  {id:"1",ref:"MO-10",project:"Project 1",status:"Planned",scopeId:null,subscopeId:null,awardId:"",supplier:"",invalid:false,lines:[{calloffId:"c",material:"Panels — BQ-001",qty:null,rate:null}],value:null},
  {id:"2",ref:"MO-2",project:"Project 1",status:"Planned",scopeId:"s",subscopeId:"sub",awardId:"",supplier:"",invalid:false,lines:[{calloffId:"c",material:"Flashings",qty:null,rate:null}],value:null},
  {id:"3",ref:"MO-3",project:"Project 1",status:"Issued",scopeId:"s",subscopeId:"sub",awardId:"award",supplier:"Supplier One",invalid:false,lines:[{calloffId:"c",material:"Flashings",qty:2,rate:10}],value:20},
  {id:"4",ref:"MO-4",project:"Project 1",status:"Issued",supplier:"",invalid:true,lines:[],value:900,issues:["Invalid"]}
 ],diagnostics:{}})`);
 assert.equal(run("view"),"orders");
 assert.match(el("metrics").innerHTML,/Awaiting booking allocation/);
 assert.match(el("metrics").innerHTML,/€20\.00/);
 assert.doesNotMatch(el("metrics").innerHTML,/€920/);
 assert.match(el("records").innerHTML,/Not allocated/);
 assert.doesNotMatch(el("records").innerHTML,/Panels — BQ-001/);
 assert.doesNotMatch(el("records").innerHTML,/>Details/);
 assert.equal(run('visibleOrders()[0].ref'),"MO-2");
 for(const [f,n] of [["booking",1],["award",1],["unpriced",2],["review",1],["Issued",1]]){run('filter='+JSON.stringify(f));assert.equal(run("visibleOrders().length"),n)}
 run('filter="all";query="whitewall flashings"');assert.equal(run("visibleOrders().length"),2);
 run('query="BQ-001 panels"');assert.equal(run("visibleOrders().length"),1);
 run('query="no match";renderRecords()');assert.match(el("records").innerHTML,/No matching orders/);
 run('setView("packages")');assert.match(el("metrics").innerHTML,/Issued call-offs/);
});

test("register opens writable planned orders directly in editor and preserves read-only order details",()=>{
 const {run,el}=harness();
 run(`setMode(false);liveStatus="ready";applyLive({projects:["Project 1"],packages:[{id:"200",name:"Project 1 - Walls",project:"Project 1"}],calloffs:[{id:"1",ref:"CO-1",project:"Project 1",packageIds:["200"]}],scopes:[{id:"s",name:"Whitewall",project:"Project 1",children:[{id:"300",name:"Panels",awards:[]}]}],orders:[
 {id:"400",project:"Project 1",projectId:"100",ref:"MO-1",status:"Planned",editable:true,invalid:false,requirements:[],issued:null,generationKey:"calloff:1",bookingIds:["300"],supplierIds:[],scopeId:"s",subscopeId:"300",awardId:"",supplierId:null,required:null,confirmed:null,notes:"",document:"",value:null,lines:[{id:"401",calloffId:"1",material:"Panels — CO-1",qty:null,rate:null,unit:"",value:null,received:0,required:null}]},
 {id:"500",project:"Project 1",ref:"MO-2",status:"Delivered",editable:false,invalid:false,supplier:"Supplier",lines:[{calloffId:"1",material:"Panels",qty:4,rate:2,received:4,unit:"ea"}],value:8}
 ],diagnostics:{}});openRegisterOrder("400")`);
 assert.equal(run("planEditor.baseline.id"),"400");
 assert.match(el("drawer-body").innerHTML,/No supplier award recorded/);
 assert.match(el("drawer-footer").innerHTML,/Cancel edits/);
 assert.doesNotMatch(el("drawer-footer").innerHTML,/issue-order/);
 run('closeDrawer();openRegisterOrder("500")');
 assert.equal(run("planEditor"),null);
 assert.doesNotMatch(el("drawer-footer").innerHTML,/Save plan|Edit plan|issue-order/);
});
