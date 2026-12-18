
"use strict";
const EMPTY=()=>({projects:[],packages:[],calloffs:[],scopes:[],orders:[],diagnostics:{}});
let liveData=EMPTY(),liveStatus="connecting",liveError="",hostBoard=null,epoch=0,flight=null,mondayClient=null;
const icon=(name)=>'<span class="icon"><svg viewBox="0 0 24 24" aria-hidden="true">'+({search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/>',chevron:'<path d="m9 6 6 6-6 6"/>',expand:'<path d="m7 10 5-5 5 5m-10 4 5 5 5-5"/>',warning:'<path d="M12 3 2 21h20L12 3Z"/><path d="M12 9v5m0 3h.01"/>',check:'<path d="m5 12 4 4L19 6"/>',link:'<path d="m10 13 4-4M7 16l-2 2a4 4 0 0 1-6-6l4-4a4 4 0 0 1 6 0" transform="translate(4 -1)"/><path d="m13 7 2-2a4 4 0 0 1 6 6l-4 4a4 4 0 0 1-6 0"/>',plus:'<path d="M12 5v14M5 12h14"/>'}[name]||"")+'</svg></span>';
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const money=v=>v==null?"—":new Intl.NumberFormat("en-IE",{style:"currency",currency:"EUR"}).format(v);
const qty=v=>v==null?"—":new Intl.NumberFormat("en-IE",{maximumFractionDigits:3}).format(v);
const date=v=>v?new Intl.DateTimeFormat("en-IE",{day:"2-digit",month:"short",year:"2-digit",timeZone:"UTC"}).format(new Date(v+"T00:00:00Z")):"—";
const round=v=>Math.round((v+Number.EPSILON)*100)/100;
const roundQty=v=>Math.round((v+Number.EPSILON)*1000000)/1000000;
const total=o=>o.lines.length&&o.lines.every(l=>l.qty!=null&&l.rate!=null)?round(o.lines.reduce((a,l)=>a+round(l.qty*l.rate),0)):null;
const shownTotal=o=>demo?total(o):o.value;
const $=id=>document.getElementById(id);
const clone=o=>JSON.parse(JSON.stringify(o));
const PROJECTS=["DEMO-001 | Sample A","DEMO-002 | Sample B"];
const demoProject=PROJECTS[0],demoProject2=PROJECTS[1];
const demoPackages=[
{id:"p1",name:demoProject+" - DH1100-L0 Whitewall",project:demoProject,site:"2027-01-19",scopeId:"s1"},
{id:"p2",name:demoProject+" - DH2200-L1 Whitewall",project:demoProject,site:"2027-01-23",scopeId:"s1"},
{id:"p3",name:demoProject+" - DH3200-L2 Whitewall",project:demoProject,site:"2027-02-02",scopeId:"s1"},
{id:"p4",name:demoProject+" - DH1100-L0 Firestopping",project:demoProject,site:"2027-01-27",scopeId:"s2"},
{id:"p5",name:demoProject+" - DH2100-L1 Ceilings",project:demoProject,site:"2027-02-12",scopeId:"s3"},
{id:"p6",name:demoProject2+" - ROMP1-FOH-L0 Stud Walls",project:demoProject2,site:"2027-01-14",scopeId:"s4"},
{id:"p7",name:demoProject2+" - ROMP1-FOH-L1 Stud Walls",project:demoProject2,site:"2027-01-22",scopeId:"s4"}
];
const demoCalloffs=[
{id:"c1",ref:"CO-DEMO-001",packageIds:["p1"],material:"Whitewall panels",qty:120,unit:"m²",rate:45.5,issued:"2026-12-11",planned:"2026-12-10",required:"2027-01-08",project:demoProject},
{id:"c2",ref:"CO-DEMO-002",packageIds:["p2"],material:"Whitewall panels",qty:85,unit:"m²",rate:45.5,issued:"2026-12-14",planned:"2026-12-14",required:"2027-01-12",project:demoProject},
{id:"c3",ref:"CO-DEMO-003",packageIds:["p3"],material:"Whitewall panels",qty:160,unit:"m²",rate:45.5,issued:"2026-12-15",planned:"2026-12-15",required:"2027-01-15",project:demoProject},
{id:"c4",ref:"CO-DEMO-004",packageIds:["p4"],material:"Firestop sealant",qty:40,unit:"ea",rate:32,issued:"2026-12-15",planned:"2026-12-15",required:"2027-01-19",project:demoProject},
{id:"c5",ref:"CO-DEMO-005",packageIds:["p5"],material:"Ceiling panels",qty:200,unit:"m²",rate:39,issued:null,planned:"2026-12-22",required:"2027-02-01",project:demoProject},
{id:"c6",ref:"CO-DEMO-006",packageIds:["p6"],material:"Stud wall channels",qty:60,unit:"m",rate:8.75,issued:"2026-12-15",planned:"2026-12-14",required:"2027-01-04",project:demoProject2},
{id:"c7",ref:"CO-DEMO-007",packageIds:["p7"],material:"Stud wall channels",qty:100,unit:"m",rate:8.75,issued:"2026-12-16",planned:"2026-12-16",required:"2027-01-10",project:demoProject2}
];
const demoScopes=[
{id:"s1",project:demoProject,name:"Whitewall",children:[{id:"ss1",name:"Panels – supply only",budget:75000,awards:[{id:"a1",supplierId:"sp1",supplier:"Example Panel Supplier",agreed:65000}]}]},
{id:"s2",project:demoProject,name:"Firestopping",children:[{id:"ss2",name:"Sealants",budget:10000,awards:[]}]},
{id:"s3",project:demoProject,name:"Ceilings",children:[{id:"ss3",name:"Ceiling panels",budget:22000,awards:[]}]},
{id:"s4",project:demoProject2,name:"Stud Walls",children:[{id:"ss4",name:"Stud wall channels",budget:18000,awards:[{id:"a4",supplierId:"sp4",supplier:"Example Steel Supplier",agreed:16500}]}]}
];
const DEMO={projects:PROJECTS,packages:demoPackages,calloffs:demoCalloffs,scopes:demoScopes,orders:[{id:"mo1",ref:"MO-DEMO-001",project:demoProject,scopeId:"s1",subscopeId:"ss1",awardId:"a1",supplier:"Example Panel Supplier",status:"Issued",issued:"2026-12-15",required:"2027-01-08",confirmed:"2027-01-07",notes:"",document:"",lines:[{calloffId:"c1",material:"Whitewall panels",unit:"m²",qty:40,rate:45.5,received:0}]},{id:"mo2",ref:"MO-DEMO-002",project:demoProject,scopeId:"s1",subscopeId:"ss1",awardId:"a1",supplier:"Example Panel Supplier",status:"Partially Delivered",issued:"2026-12-12",required:"2027-01-09",confirmed:"2027-01-04",notes:"",document:"",lines:[{calloffId:"c2",material:"Whitewall panels",unit:"m²",qty:30,rate:45.5,received:10}]}]};
let dataset=liveData,demo=false,project="",view="orders",filter="all",query="",expanded=new Set(),selected=new Set(),orders=[],builder=null,openOrderId=null,noticeMode=false;
let planEditor=null,savingPlan=false;
const isPlan=o=>["Planned","Draft"].includes(o.status);
let toastTimer;
function notify(s){$("toast").textContent=s;$("toast").classList.add("visible");clearTimeout(toastTimer);toastTimer=setTimeout(()=>$("toast").classList.remove("visible"),3500);}
function stateLabel(label,tone="muted"){return '<span class="status state-'+tone+'">'+esc(label)+'</span>'}
function awardList(scopeId){const s=dataset.scopes.find(x=>x.id===scopeId);if(!s)return [];return s.children.flatMap(ch=>ch.awards.map(a=>({...a,subscopeId:ch.id,subscope:ch.name,scopeId:s.id,scope:s.name})))}
function pName(p){if(!p)return "Unverified package";return p.name.startsWith(p.project+" - ")?p.name.slice(p.project.length+3):p.name}
function associated(p){return dataset.calloffs.filter(c=>c.packageIds.includes(p.id)||c.possiblePackageId===p.id)}
function actualLink(c,p){return c.packageIds.includes(p.id)}
function cPackage(c){return c?dataset.packages.find(p=>c.packageIds.includes(p.id)):null}
function activeOrders(){return orders.filter(o=>o.status!=="Cancelled"&&!o.invalid)}
function committed(o){return (["Issued","Partially Delivered","Delivered"].includes(o.status)||(o.status==="Blocked"&&o.issued))&&!o.invalid}
function allocQty(cid,includeDraft=true){return activeOrders().filter(o=>includeDraft||o.status!=="Draft").flatMap(o=>o.lines).filter(l=>l.calloffId===cid).reduce((a,l)=>a+l.qty,0)}
function receivedQty(cid){return activeOrders().flatMap(o=>o.lines).filter(l=>l.calloffId===cid).reduce((a,l)=>a+l.received,0)}
function remaining(c){return c.qty==null?null:Math.max(0,roundQty(c.qty-allocQty(c.id)))}
function orderRefs(c){return orders.filter(o=>o.status!=="Cancelled"&&(!o.invalid||(!demo&&o.editable))&&o.lines.some(l=>l.calloffId===c.id))}
function canOrder(c){const p=cPackage(c);return demo&&p&&c.issued&&c.qty!=null&&remaining(c)>0&&awardList(p.scopeId).length>0}
function callState(c,p){if(!actualLink(c,p))return ["Link to verify","amber"];if(!demo&&orderRefs(c).some(isPlan))return orderRefs(c).some(o=>isPlan(o)&&!o.subscopeId)?["Awaiting booking order","amber"]:["Planned","blue"];if(!c.issued)return ["Awaiting Design","muted"];if(c.qty==null)return ["Quantity required","amber"];if(remaining(c)<=0)return receivedQty(c.id)>=c.qty?["Delivered","green"]:["Allocated","blue"];if(!p.scopeId)return ["Booking link required","amber"];if(!awardList(p.scopeId).length)return ["Award required","amber"];return allocQty(c.id)>0?["Partially allocated","blue"]:["Ready to order","green"]}
function packState(p){const cs=associated(p);if(!cs.length)return ["No call-offs","muted","missing"];if(cs.some(c=>!actualLink(c,p)))return ["Link review","amber","review"];if(!demo){const planned=cs.filter(c=>orderRefs(c).some(isPlan)).length;if(planned)return [planned===cs.length?"Planned":"Partially planned","blue","planned"]}if(cs.every(c=>!c.issued))return ["Awaiting Design","muted","waiting"];if(cs.some(c=>c.issued&&c.qty==null))return ["Quantity required","amber","review"];if(cs.some(c=>c.issued)&&!p.scopeId)return ["Booking link required","amber","review"];if(cs.some(c=>c.issued&&!awardList(p.scopeId).length))return ["Award required","amber","review"];if(cs.every(c=>c.issued&&c.qty!=null&&receivedQty(c.id)>=c.qty))return ["Delivered","green","complete"];if(cs.every(c=>c.issued&&c.qty!=null&&remaining(c)===0))return ["Fully allocated","blue","complete"];if(cs.some(c=>allocQty(c.id)>0))return ["Partially allocated","blue","ready"];if(cs.some(c=>canOrder(c)))return ["Ready to order","green","ready"];return ["Awaiting Design","muted","waiting"]}
function projectPackages(){return dataset.packages.filter(p=>p.project===project)}
function projectCalls(){return dataset.calloffs.filter(c=>c.project===project)}
function projectOrders(){return orders.filter(o=>o.project===project)}
function visiblePackages(){let q=query.toLowerCase().trim();return projectPackages().filter(p=>{const state=packState(p);return (filter==="all"||state[2]===filter)&&(!q||p.name.toLowerCase().includes(q)||associated(p).some(c=>c.ref.toLowerCase().includes(q))) }).sort((a,b)=>pName(a).localeCompare(pName(b),undefined,{numeric:true}))}
function bookingFor(o){const scope=dataset.scopes.find(s=>s.id===o.scopeId);return {scope,sub:scope?.children.find(c=>c.id===o.subscopeId)}}
function orderMaterial(l){const ref=dataset.calloffs.find(c=>c.id===l.calloffId)?.ref;const name=String(l.material||"");const suffix=" — "+ref;return ref&&name.endsWith(suffix)?name.slice(0,-suffix.length):name}
function orderFilter(o,f){if(f==="all")return true;if(f==="review")return !!o.invalid;if(o.invalid)return false;if(f==="booking")return isPlan(o)&&!o.subscopeId;if(f==="award")return isPlan(o)&&!!o.subscopeId&&!o.awardId;if(f==="unpriced")return isPlan(o)&&shownTotal(o)==null;return o.status===f}
function orderSearchText(o){const {scope,sub}=bookingFor(o);return [o.ref,o.supplier,scope?.name,sub?.name,o.status,...o.lines.flatMap(l=>{const c=dataset.calloffs.find(c=>c.id===l.calloffId);return [l.material,c?.ref,cPackage(c)?.name]})].filter(Boolean).join(" ").toLowerCase()}
function visibleOrders(){
 const tokens=query.toLowerCase().trim().split(/\s+/).filter(Boolean);
 return projectOrders().filter(o=>{if(!orderFilter(o,filter))return false;if(!tokens.length)return true;const haystack=orderSearchText(o);return tokens.every(t=>haystack.includes(t))}).sort((a,b)=>a.ref.localeCompare(b.ref,undefined,{numeric:true,sensitivity:"base"}));
}
function orderPreparation(o){if(o.invalid)return "Check record";if(!isPlan(o))return "";if(!o.subscopeId)return "Booking required";if(!o.awardId)return "Supplier award required";if(shownTotal(o)==null||o.lines.some(l=>!l.unit))return "Quantity and pricing required";if(!o.required)return "Delivery date required";return ""}
function initControls(){ $("search-icon").outerHTML=icon("search");$("expand-icon").outerHTML=icon("expand");setMode(false);connectMonday()}
function setMode(isDemo){if(savingPlan)return;if($("drawer").open)closeDrawer();demo=isDemo;dataset=demo?DEMO:liveData;orders=demo?clone(dataset.orders):dataset.orders;project=dataset.projects[0]||"";view="orders";query="";filter="all";selected.clear();expanded.clear();noticeMode=false;refreshToolbar();render();if(demo){const p=projectPackages()[0];if(p)expanded.add(p.id);renderRecords()}}
function setView(next){view=next;filter="all";query="";noticeMode=false;refreshToolbar();render()}
function refreshToolbar(){ $("project").innerHTML=dataset.projects.length?dataset.projects.map(p=>'<option value="'+esc(p)+'">'+esc(p)+'</option>').join(""):'<option value="">No project loaded</option>';$("project").disabled=!dataset.projects.length;$("project").value=project;$("search").value=query;$("search").placeholder=view==="packages"?"Search packages or call-offs":"Search orders, materials or suppliers";$("source-label").textContent=demo?"Demo / no board writes":liveStatus==="ready"?"Live board data / Planning":liveStatus==="loading"?"Loading live data":liveStatus==="error"?"Connection unavailable":"Connecting to monday.com";$("mode").textContent=demo?"Return to live view":"Try demo";$("reload").disabled=demo||hostBoard!==MaterialLive.B.orders||!!flight||savingPlan;$("tab-packages").classList.toggle("active",view==="packages");$("tab-orders").classList.toggle("active",view==="orders");for(const [id,n] of [["tab-packages","packages"],["tab-orders","orders"]]){if(n===view)$(id).setAttribute("aria-current","page");else $(id).removeAttribute("aria-current")}$("filter").innerHTML=(view==="packages"?[["all","All packages"],["ready","Ready / partial"],["planned","Planned"],["review","Needs data review"],["waiting","Awaiting Design"],["missing","No call-offs"],["complete","Fully allocated / delivered"]]:[["all","All orders"],["booking","Awaiting booking allocation"],["award","Awaiting supplier award"],["unpriced","Unpriced plans"],["review","Needs data review"],["Planned","Planned"],["Draft","Draft"],["Issued","Issued"],["Partially Delivered","Partially Delivered"],["Delivered","Delivered"],["Blocked","Blocked"],["Cancelled","Cancelled"]]).map(([v,n])=>'<option value="'+esc(v)+'">'+esc(n)+'</option>').join("");$("filter").value=filter;$("expand-all").hidden=view!=="packages"}
function render(){renderMetrics();renderNotice();renderRecords();renderSelection()}
function renderOrderMetrics(){
 const waiting=!demo&&liveStatus!=="ready",active=projectOrders().filter(o=>!o.invalid&&o.status!=="Cancelled"),plans=active.filter(isPlan),issued=active.filter(committed);
 const metrics=[["Planned orders",plans.length,"Includes drafts"],["Awaiting booking allocation",plans.filter(o=>!o.subscopeId).length,""],["Issued orders",issued.length,"Includes delivered orders"],["Committed value",money(issued.reduce((n,o)=>n+(shownTotal(o)||0),0)),"Verified issued orders only"]];
 $("metrics").innerHTML=metrics.map(m=>'<div class="metric"><div class="label">'+esc(m[0])+'</div><strong>'+esc(waiting?"—":m[1])+'</strong>'+(m[2]?'<div class="hint">'+esc(m[2])+'</div>':'')+'</div>').join("");
}
function renderMetrics(){if(view==="orders"){renderOrderMetrics();return}const ps=projectPackages(),cs=projectCalls(),os=projectOrders(),active=os.filter(o=>o.status!=="Cancelled");const missing=cs.filter(c=>!c.packageIds.length).length;const waiting=!demo&&liveStatus!=="ready";const plans=active.filter(o=>isPlan(o)&&!o.invalid),priced=plans.filter(o=>total(o)!=null);const metrics=[["Packages",waiting?"—":ps.length,"Project package register"],["Issued call-offs",waiting?"—":cs.filter(c=>c.issued).length+" / "+cs.length,"Design issue records"],["Planned value",waiting?"—":priced.length?money(priced.reduce((n,o)=>n+total(o),0)):plans.length?"—":money(0),priced.length+" of "+plans.length+" planned orders priced"],["Committed value",waiting?"—":money(active.filter(committed).reduce((n,o)=>n+(total(o)||0),0)),demo?"Issued orders only":"Verified issued orders only"]];$("metrics").innerHTML=metrics.map(m=>'<div class="metric"><div class="label">'+esc(m[0])+'</div><strong>'+esc(m[1])+'</strong><div class="hint">'+esc(m[2])+'</div></div>').join("")}
function renderNotice(){if(!demo&&liveStatus!=="ready"){$("notice").innerHTML='<div class="notice '+(liveStatus==="error"?"error-notice":"demo")+'"><div class="message">'+icon(liveStatus==="error"?"warning":"link")+'<div><strong>'+esc(liveStatus==="error"?"Live data unavailable":"Connecting to monday.com")+'</strong><br>'+esc(liveError||"Waiting for the Material Orders board context and authenticated data.")+'</div></div></div>';return}if(demo){$("notice").innerHTML='<div class="notice demo"><div class="message">'+icon("check")+'<div><strong>Demo workspace.</strong> Split or consolidate call-offs, create draft orders, issue them and record receipts. All changes are local to this session.</div></div></div>';return}const cs=projectCalls(),missing=cs.filter(c=>!c.packageIds.length),invalid=projectOrders().filter(o=>o.invalid).length,unassigned=(dataset.diagnostics.unassignedPackages||0)+(dataset.diagnostics.unassignedCalloffs||0)+(dataset.diagnostics.unassignedOrders||0),messages=[];
if(missing.length)messages.push(missing.length+" call-offs require package link review.");
if(invalid)messages.push(invalid+" material order records require reconciliation and are excluded from verified totals.");
if(dataset.diagnostics.awardIssues)messages.push(dataset.diagnostics.awardIssues+" booking award records require reconciliation.");
if(unassigned)messages.push(unassigned+" records without an identifiable project are excluded.");
$("notice").innerHTML=messages.length?'<div class="notice"><div class="message">'+icon("warning")+'<div>'+esc(messages.join(" "))+'</div></div>'+(missing.length&&view==="packages"?'<button class="btn small" id="toggle-unlinked">'+(noticeMode?'Hide link gaps':'Review link gaps')+'</button>':'')+'</div>':""}
function renderSelection(){const cs=dataset.calloffs.filter(c=>selected.has(c.id));$("selection").hidden=view!=="packages"||!cs.length;if(view!=="packages"||!cs.length)return;$("selection-title").textContent=cs.length+" call-off"+(cs.length===1?"":"s")+" selected";const pk=new Set(cs.flatMap(c=>c.packageIds));$("selection-sub").textContent=pk.size+" package"+(pk.size===1?"":"s");$("build-order").disabled=!demo||!cs.every(canOrder)}
function renderRecords(){if(!demo&&liveStatus!=="ready"){$("records").innerHTML='<div class="state-empty"><strong>'+esc(liveStatus==="error"?"Unable to load records":"Loading board records…")+'</strong>'+esc(liveStatus==="error"?"Use Refresh or open the app on its configured board.":"Packages, call-offs, booking orders and material orders are being loaded.")+'</div>';$("result-count").textContent="";return}if(view==="orders"){renderOrders();return}const ps=visiblePackages();$("result-count").textContent=ps.length+" of "+projectPackages().length+" packages";$("expand-all").innerHTML=icon("expand")+(ps.length&&ps.every(p=>expanded.has(p.id))?" Collapse all":" Expand all");let html='<table aria-label="Project package procurement schedule"><thead><tr><th style="width:35px"></th><th>Package</th><th>Site install</th><th>Call-offs issued</th><th class="center">Orders</th><th class="end">Committed value</th><th>Status</th></tr></thead><tbody>';
for(const p of ps){const cs=associated(p),confirmed=cs.filter(c=>actualLink(c,p)),issued=confirmed.filter(c=>c.issued).length,allIssued=cs.filter(c=>c.issued).length,ord=activeOrders().filter(o=>o.lines.some(l=>confirmed.some(c=>c.id===l.calloffId))),commit=ord.filter(committed).flatMap(o=>o.lines).filter(l=>confirmed.some(c=>c.id===l.calloffId)).reduce((n,l)=>n+round(l.rate*l.qty),0);let [label,tone]=packState(p);const exp=expanded.has(p.id);html+='<tr class="package-row '+(exp?'expanded':'')+'"><td><button class="disclosure" data-expand="'+esc(p.id)+'" aria-label="'+(exp?'Collapse ':'Expand ')+esc(pName(p))+'" aria-expanded="'+exp+'">'+icon("chevron")+'</button></td><td><div class="package-title">'+esc(pName(p))+'</div><div class="subtext">'+(cs.length-confirmed.length?esc((cs.length-confirmed.length)+" candidate link"+(cs.length-confirmed.length===1?"":"s")):"")+(demo&&p.scopeId?"Booking: "+esc(dataset.scopes.find(s=>s.id===p.scopeId)?.name||""):"")+'</div></td><td class="date">'+date(p.site)+'</td><td><div class="progress"><div class="track" aria-hidden="true"><span style="width:'+(confirmed.length?Math.round(issued/confirmed.length*100):0)+'%"></span></div><span class="numeric">'+issued+' / '+confirmed.length+'</span></div>'+(cs.length>confirmed.length?'<div class="subtext">'+allIssued+' issued incl. candidates</div>':'')+'</td><td class="center numeric">'+ord.length+'</td><td class="end numeric">'+money(commit)+'</td><td>'+stateLabel(label,tone)+'</td></tr>';
if(exp)html+=renderDetails(p,cs)}
if(!ps.length)html+='<tr><td colspan="7"><div class="state-empty"><strong>No matching packages</strong>Change the search or selected filter.</div></td></tr>';html+='</tbody></table>';
if(noticeMode)html=renderLinkGaps()+html;
$("records").innerHTML=html}
function renderLinkGaps(){let cs=projectCalls().filter(c=>!c.packageIds.length);return '<div style="padding:14px 16px;border-bottom:1px solid var(--line);background:#fffaf0"><div class="section-title">Unverified call-off links</div><div class="subtext" style="margin-bottom:8px">Exact-name candidates are shown in package rows for review only. No relation has been written.</div><table><thead><tr><th>Call-off</th><th>Recorded package name</th><th>Mapping</th></tr></thead><tbody>'+cs.map(c=>'<tr><td class="nowrap">'+esc(c.ref)+'</td><td>'+esc(c.sourcePackage||"—")+'</td><td>'+stateLabel(c.possiblePackageId?"Exact-name candidate":"No unique match","amber")+'</td></tr>').join("")+'</tbody></table></div>'}
function renderDetails(p,cs){let h='<tr class="detail-row"><td colspan="7"><div class="detail"><div class="detail-heading">Call-offs <span>'+(!demo?"Open a linked order to prepare it":"Select eligible requirements to create an order")+'</span></div>';if(!cs.length)return h+'<div class="state-empty">No linked or matching call-off records.</div></div></td></tr>';h+='<table aria-label="Call-offs for '+esc(pName(p))+'"><thead><tr><th></th><th>Call-off</th><th>Actual issue</th><th>Required on site</th><th class="end">Outstanding</th><th>Material orders</th><th>Status</th></tr></thead><tbody>';for(const c of cs){const elig=canOrder(c),[l,t]=callState(c,p),refs=orderRefs(c),r=remaining(c);let actual=actualLink(c,p);h+='<tr><td style="width:30px"><input type="checkbox" aria-label="Select '+esc(c.ref)+'" data-select="'+esc(c.id)+'" '+(selected.has(c.id)?"checked ":"")+(elig?"":"disabled")+' title="'+esc(elig?"Select for order":"Not eligible for ordering")+'"></td><td><div class="calloff-ref">'+esc(c.ref)+'</div><div class="subtext">'+esc(c.material||(!actual?"Suggested link / not verified":c.hasDocument?"Document available":"No document recorded"))+'</div></td><td class="date">'+date(c.issued)+'</td><td class="date">'+date(c.required)+'</td><td class="end numeric">'+(r==null?"—":qty(r)+" "+esc(c.unit||""))+'</td><td>'+ (refs.length?refs.map(o=>'<button class="btn small ghost" data-open-order="'+esc(o.id)+'">'+esc(o.ref)+'</button>').join(""):"—")+'</td><td>'+stateLabel(l,t)+'</td></tr>'}return h+'</tbody></table></div></td></tr>'}
function renderOrders(){
 const os=visibleOrders();$("result-count").textContent=os.length+" of "+projectOrders().length+" orders";
 const rows=os.map(o=>{
  const {scope,sub}=bookingFor(o),materials=[...new Set(o.lines.map(orderMaterial).filter(Boolean))],prep=orderPreparation(o),editable=!demo&&MaterialPlans.plan(o);
  return '<tr class="order-row" data-register-order="'+esc(o.id)+'"><td><button class="order-link" data-register-open="'+esc(o.id)+'" aria-label="'+esc((editable?"Edit ":"View ")+o.ref)+'">'+esc(o.ref)+'</button></td><td><div class="material-name">'+esc(materials[0]||"—")+'</div>'+(materials.length>1?'<div class="subtext">+'+(materials.length-1)+' more materials</div>':'')+(o.lines.length>1?'<div class="subtext">'+o.lines.length+' allocations</div>':'')+'</td><td>'+(sub?'<div class="booking-name">'+esc(sub.name)+'</div><div class="subtext">'+esc(scope?.name)+'</div>':'<span class="muted">Not allocated</span>')+'</td><td>'+esc(o.supplier||"—")+'</td><td class="date">'+date(o.required)+'</td><td class="end numeric">'+money(shownTotal(o))+'</td><td>'+orderState(o)+(prep?'<div class="subtext preparation">'+esc(prep)+'</div>':'')+'</td></tr>';
 }).join("");
 $("records").innerHTML='<table class="orders-table" aria-label="Material orders"><thead><tr><th>Order reference</th><th>Material</th><th>Booking sub-scope</th><th>Supplier</th><th>Required delivery</th><th class="end">Order value</th><th>Status</th></tr></thead><tbody>'+rows+(os.length?"":'<tr><td colspan="7"><div class="state-empty"><strong>'+(query||filter!=="all"?"No matching orders":"No material orders")+'</strong>'+(query||filter!=="all"?"Clear the search or change the filter.":demo?"Select eligible call-offs in Package schedule.":"No orders have been recorded for this project.")+'</div></td></tr>')+'</tbody></table>';
}
function openRegisterOrder(id){openOrder(id);if(!demo&&MaterialPlans.plan(orders.find(o=>o.id===id)))openPlanEditor()}
function orderState(o){if(o.invalid)return stateLabel("Data review","amber");return stateLabel(o.status,({Planned:"blue",Draft:"muted",Issued:"blue","Partially Delivered":"amber",Delivered:"green",Cancelled:"red",Blocked:"red"})[o.status]||"muted")}
function openDrawer(title,sub){$("drawer-title").textContent=title;$("drawer-subtitle").textContent=sub;if(!$("drawer").open)$("drawer").showModal()}
function closeDrawer(){if(savingPlan)return;$("drawer").close();builder=null;openOrderId=null;planEditor=null}
function showBuilder(){if(!demo)return;const cs=dataset.calloffs.filter(c=>selected.has(c.id));if(!cs.length||!cs.every(canOrder)){notify("Select eligible issued call-offs.");return}let scopeIds=[...new Set(cs.map(c=>cPackage(c)?.scopeId))];if(scopeIds.length!==1){notify("Select call-offs against the same booking scope and supplier award.");return}let awards=awardList(scopeIds[0]);if(!awards.length){notify("An awarded supplier is required.");return}builder={scopeId:scopeIds[0],awardId:awards[0].id,required:cs.map(c=>c.required).filter(Boolean).sort()[0]||"",confirmed:"",notes:"",document:"",lines:cs.map(c=>({calloffId:c.id,qty:String(remaining(c)),rate:String(c.rate),material:c.material,unit:c.unit}))};openDrawer("Create material order",cs.length+" call-offs / "+new Set(cs.flatMap(c=>c.packageIds)).size+" packages");renderBuilder()}
function renderBuilder(){if(!builder)return;const awards=awardList(builder.scopeId);let award=awards.find(a=>a.id===builder.awardId);let options=awards.map(a=>'<option value="'+esc(a.id)+'" '+(a.id===builder.awardId?"selected":"")+'>'+esc(a.subscope+" / "+a.supplier)+'</option>').join("");$("drawer-body").innerHTML='<div class="section"><h3 class="section-title">Booking and supplier</h3><div class="fields"><div class="field full"><label for="award">Awarded booking sub-scope and supplier</label><select id="award">'+options+'</select><div class="hint">Only existing supplier awards are available.</div></div><div class="field"><label>Agreed commercial value</label><div class="value">'+money(award?.agreed)+'</div></div><div class="field"><label>Previously committed against award</label><div class="value">'+money(committedAward())+'</div></div></div></div><div class="section"><h3 class="section-title">Delivery requirements</h3><div class="fields"><div class="field"><label for="delivery-required">Required delivery date</label><input id="delivery-required" type="date" value="'+esc(builder.required)+'"></div><div class="field"><label for="delivery-confirmed">Confirmed delivery date</label><input id="delivery-confirmed" type="date" value="'+esc(builder.confirmed)+'"></div><div class="field full"><label for="order-notes">Commercial notes</label><input id="order-notes" value="'+esc(builder.notes)+'" placeholder="Add order instructions"></div><div class="field full"><label for="order-document">Order document (optional)</label><input id="order-document" type="file" aria-describedby="doc-hint"><div id="doc-hint" class="file-feedback">'+esc(builder.document||"Demo stores the filename only.")+'</div></div></div></div><h3 class="section-title">Order allocations</h3>'+builder.lines.map((l,i)=>{const c=dataset.calloffs.find(x=>x.id===l.calloffId),p=cPackage(c);return '<div class="alloc-line" data-line="'+i+'"><div class="linehead"><div><strong>'+esc(pName(p))+' / '+esc(l.material)+'</strong><div class="subtext">'+esc(c.ref)+' • '+qty(remaining(c))+' '+esc(l.unit)+' available</div></div><button class="btn small ghost danger" data-remove-line="'+i+'" aria-label="Remove allocation">×</button></div><div class="alloc-fields"><div class="field"><label for="q'+i+'">Quantity ('+esc(l.unit)+')</label><input id="q'+i+'" type="number" step="any" min="0.001" max="'+remaining(c)+'" data-qty="'+i+'" value="'+esc(l.qty)+'"></div><div class="field"><label for="r'+i+'">Unit rate (€)</label><input id="r'+i+'" type="number" step=".0001" min="0" data-rate="'+i+'" value="'+esc(l.rate)+'"></div><div class="amount-cell"><div class="subtext">Allocated value</div><strong id="line-total-'+i+'">'+money(round(Number(l.qty)*Number(l.rate)))+'</strong></div></div></div>'}).join("")+'<div id="builder-error" class="error" role="alert"></div>';
$("drawer-footer").innerHTML='<div><div class="subtext">Order value excl. VAT</div><strong id="builder-total">—</strong></div><div style="display:flex;gap:8px"><button class="btn" id="cancel-builder">Cancel</button><button class="btn primary" id="save-draft">Save draft</button></div>';updateBuilder()}
function committedAward(){return activeOrders().filter(o=>o.awardId===builder.awardId&&o.status!=="Draft").reduce((n,o)=>n+total(o),0)}
function updateBuilder(){if(!builder)return;let sum=0,errors=[];if(!builder.required)errors.push("Enter the required delivery date.");if(!builder.lines.length)errors.push("Add at least one allocation.");for(let i=0;i<builder.lines.length;i++){const l=builder.lines[i],c=dataset.calloffs.find(x=>x.id===l.calloffId),q=Number(l.qty),r=Number(l.rate),valid=l.qty.trim()!==""&&Number.isFinite(q)&&q>0&&q<=remaining(c)+1e-8&&l.rate.trim()!==""&&Number.isFinite(r)&&r>=0;if(!valid)errors.push("Check quantity and unit rate for "+c.ref+".");let v=valid?round(q*r):0;sum+=v;const t=$("line-total-"+i);if(t)t.textContent=valid?money(v):"—"}$("builder-total").textContent=money(round(sum));let er=$("builder-error");if(er){er.classList.toggle("visible",errors.length>0);er.textContent=errors.join(" ")}$("save-draft").disabled=errors.length>0;return errors.length===0}
function saveDraft(){if(!demo||!builder||!updateBuilder())return;const award=awardList(builder.scopeId).find(a=>a.id===builder.awardId);if(!award)return;const ref="MO-DEMO-"+String(orders.length+1).padStart(3,"0");orders.push({id:"order-"+Date.now(),ref,project,scopeId:builder.scopeId,subscopeId:award.subscopeId,awardId:award.id,supplier:award.supplier,status:"Draft",issued:"",required:builder.required,confirmed:builder.confirmed,notes:builder.notes,document:builder.document,lines:builder.lines.map(l=>({...l,qty:Number(l.qty),rate:Number(l.rate),received:0}))});selected.clear();closeDrawer();setView("orders");notify(ref+" saved as a local draft")}
function openOrder(id){let o=orders.find(o=>o.id===id);if(!o)return;openOrderId=id;builder=null;planEditor=null;openDrawer(o.ref,(o.supplier||"Unlinked supplier")+" / "+project);renderOrderDetail()}
function renderOrderDetail(){let o=orders.find(o=>o.id===openOrderId);if(!o)return;let s=dataset.scopes.find(x=>x.id===o.scopeId),ch=s?.children.find(c=>c.id===o.subscopeId);$("drawer-body").innerHTML=(o.invalid?'<div class="notice"><div><strong>Order requires reconciliation</strong><br>'+esc(o.issues.join("; "))+'</div></div>':"")+(isPlan(o)&&!demo&&o.requirements?.length?'<div class="notice"><div>'+esc(o.requirements.join("; "))+'</div></div>':"")+'<div class="section"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:15px"><h3 class="section-title" style="margin:0">Order details</h3>'+orderState(o)+'</div><div class="order-meta"><div><label>Booking sub-scope</label><strong>'+esc(ch?.name||"—")+'</strong></div><div><label>Supplier</label><strong>'+esc(o.supplier)+'</strong></div><div><label>Required delivery date</label><strong>'+date(o.required)+'</strong></div><div><label>Confirmed delivery date</label><strong>'+date(o.confirmed)+'</strong></div><div><label>Issued date</label><strong>'+date(o.issued)+'</strong></div><div><label>Order document</label><strong>'+esc(o.document||"Not attached")+'</strong></div><div><label>Notes</label><strong>'+esc(o.notes||"—")+'</strong></div></div></div><h3 class="section-title">Call-off allocations</h3>'+o.lines.map((l,i)=>{const c=dataset.calloffs.find(x=>x.id===l.calloffId),p=cPackage(c);return '<div class="alloc-line"><div class="linehead"><div><strong>'+esc(pName(p))+' / '+esc(l.material)+'</strong><div class="subtext">'+esc(c?.ref||"Unlinked call-off")+' / '+qty(l.qty)+' '+esc(l.unit)+' ordered</div></div><strong>'+money(l.qty!=null&&l.rate!=null?round(l.qty*l.rate):null)+'</strong></div><div class="alloc-fields"><div class="field"><label>Quantity ordered</label><div class="value">'+qty(l.qty)+' '+esc(l.unit)+'</div></div><div class="field"><label>Received quantity</label><div class="value">'+qty(l.received)+' '+esc(l.unit)+'</div></div><div class="field"><label>Outstanding</label><div class="value">'+qty(l.qty==null?null:roundQty(l.qty-l.received))+' '+esc(l.unit)+'</div></div></div>'+(demo&&['Issued','Partially Delivered'].includes(o.status)?'<div class="order-receipt field"><label for="receipt-'+i+'">Record additional quantity received ('+esc(l.unit)+')</label><div style="display:flex;gap:8px"><input id="receipt-'+i+'" type="number" min="0.001" max="'+(l.qty-l.received)+'" step="any" placeholder="0" '+(l.received>=l.qty?"disabled":"")+'><button class="btn small" data-receive="'+i+'" '+(l.received>=l.qty?"disabled":"")+'>Record receipt</button></div></div>':'')+'</div>'}).join("")+'<div id="receipt-error" class="error" role="alert"></div>';$("drawer-footer").innerHTML='<div><div class="subtext">Total order value excl. VAT</div><strong>'+money(shownTotal(o))+'</strong></div><div style="display:flex;gap:8px">'+(demo&&o.status==="Draft"?'<button class="btn danger" id="cancel-order">Cancel draft</button><button class="btn primary" id="issue-order">Issue order</button>':'<button class="btn" id="done-order">Close</button>'+(!demo&&MaterialPlans.plan(o)?'<button class="btn primary" id="edit-plan">Edit plan</button>':''))+'</div>'}
function openPlanEditor(){
 const o=orders.find(o=>o.id===openOrderId);
 if(demo||liveStatus!=="ready"||savingPlan||!MaterialPlans.plan(o))return;
 planEditor={baseline:clone(o),form:MaterialPlans.formFor(o),error:"",recheck:false};
 renderPlanEditor();
}
function renderPlanEditor(){
 if(!planEditor)return;
 const {baseline:o,form:f,recheck}=planEditor,choices=MaterialPlans.bookingChoices(dataset,o.project),sub=choices.find(c=>c.id===f.subscopeId),awards=sub?.awards||[],disabled=savingPlan||recheck?" disabled":"";
 const option=(value,label,current)=>'<option value="'+esc(value)+'"'+(String(value)===String(current)?' selected':'')+'>'+esc(label)+'</option>';
 const field=(id,label,type,value,extra="")=>'<div class="field"><label for="'+id+'">'+label+'</label><input id="'+id+'" type="'+type+'" value="'+esc(value)+'" '+extra+disabled+'></div>';
 $("close-drawer").disabled=savingPlan;
 $("drawer-body").innerHTML='<div class="section plan-section"><div class="section-heading"><h3 class="section-title">Booking and supplier</h3>'+orderState(o)+'</div><div class="fields"><div class="field full"><label for="plan-booking">Booking sub-scope</label><select id="plan-booking"'+disabled+'>'+option("","Awaiting booking order",f.subscopeId)+choices.map(c=>option(c.id,c.scopeName+" / "+c.name,f.subscopeId)).join("")+'</select></div><div class="field full"><label for="plan-award">Supplier award</label><select id="plan-award"'+disabled+(!sub||!awards.length?' disabled':'')+'>'+option("",sub&&!awards.length?"No supplier award recorded":"Awaiting supplier award",f.awardId)+awards.map(a=>option(a.id,a.supplier+" / "+money(a.agreed),f.awardId)).join("")+'</select></div></div></div><div class="section plan-section"><h3 class="section-title">Delivery and notes</h3><div class="fields">'+field("plan-required","Required delivery","date",f.required)+field("plan-confirmed","Confirmed delivery","date",f.confirmed)+'<div class="field full"><label for="plan-notes">Commercial notes</label><textarea id="plan-notes" maxlength="4000" rows="2"'+disabled+'>'+esc(f.notes)+'</textarea></div></div></div><h3 class="section-title">Call-off allocations</h3>'+f.lines.map((l,i)=>{const entry=o.lines.find(x=>x.id===l.id),c=dataset.calloffs.find(x=>x.id===entry.calloffId);return '<div class="alloc-line"><div class="linehead"><div><strong>'+esc(orderMaterial(entry)||pName(cPackage(c)))+'</strong><div class="subtext">'+esc(c?.ref||entry.material)+'</div></div><strong id="plan-amount-'+i+'">—</strong></div><div class="alloc-fields">'+field("plan-qty-"+i,"Quantity","number",l.qty,'min="0.000001" step="any" data-plan-line="'+i+'" data-plan-field="qty"')+field("plan-rate-"+i,"Unit rate (€)","number",l.rate,'min="0" step="any" data-plan-line="'+i+'" data-plan-field="rate"')+'<div class="field"><label for="plan-unit-'+i+'">Unit</label><select id="plan-unit-'+i+'" data-plan-line="'+i+'" data-plan-field="unit"'+disabled+'>'+option("","Not set",l.unit)+MaterialPlans.UNITS.map(u=>option(u,u,l.unit)).join("")+'</select></div></div></div>'}).join("")+'<div id="plan-error" class="error" role="alert"></div>';
 $("drawer-footer").innerHTML='<div><div class="subtext">Planned value excl. VAT</div><strong id="plan-total">—</strong></div><div style="display:flex;gap:8px"><button class="btn" id="cancel-plan"'+(savingPlan?" disabled":"")+'>'+ (recheck?"Close":"Cancel edits")+'</button>'+(recheck?'<button class="btn primary" id="refresh-plan">Refresh records</button>':'<button class="btn primary" id="save-plan"'+(savingPlan?" disabled":"")+'>'+(savingPlan?"Saving…":"Save plan")+'</button>')+'</div>';
 updatePlanEditor();
}
function updatePlanEditor(){
 if(!planEditor)return;
 const err=$("plan-error");let want=null,message=planEditor.error;
 try{want=MaterialPlans.validate(dataset,planEditor.baseline,planEditor.form)}catch(e){if(!message)message=e.message}
 err.textContent=message||"";err.classList.toggle("visible",!!message);
 $("plan-total").textContent=money(want?.value);
 planEditor.form.lines.forEach((l,i)=>{$("plan-amount-"+i).textContent=money(want?.lines.find(v=>v.id===l.id)?.value)});
 const save=$("save-plan");if(save)save.disabled=savingPlan||planEditor.recheck||!!message;
}
function planInput(t){
 if(!planEditor||savingPlan||planEditor.recheck)return;
 const f=planEditor.form;planEditor.error="";
 if(t.id==="plan-booking"){if(f.subscopeId!==t.value){f.subscopeId=t.value;f.awardId="";renderPlanEditor()}return}
 if(t.id==="plan-award")f.awardId=t.value;
 else if(t.id==="plan-required")f.required=t.value;
 else if(t.id==="plan-confirmed")f.confirmed=t.value;
 else if(t.id==="plan-notes")f.notes=t.value;
 else if(["qty","rate","unit"].includes(t.dataset.planField)&&f.lines[Number(t.dataset.planLine)])f.lines[Number(t.dataset.planLine)][t.dataset.planField]=t.value;
 updatePlanEditor();
}
async function writePlanUpdate(op,gen){
 if(demo||!savingPlan||hostBoard!==MaterialLive.B.orders||gen!==epoch||!MaterialPlans.allowed(op))throw Error("Planning write rejected.");
 let timer;
 try{
  const result=await Promise.race([Promise.resolve(mondayClient.api(MaterialPlans.MUTATION,{variables:MaterialPlans.variables(op)})),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error("The save request timed out.")),60000)})]);
  if(gen!==epoch||hostBoard!==MaterialLive.B.orders)throw Error("Board context changed.");
  if(result?.errors?.length)throw Error(result.errors.map(x=>x.message).join("; "));
  const changed=result?.data?.change_multiple_column_values;
  if(String(changed?.id)!==String(op.itemId)||String(changed?.board?.id)!==String(op.boardId))throw Error("The save response could not be verified.");
 }finally{clearTimeout(timer)}
}
async function saveLivePlan(){
 if(!planEditor||savingPlan||planEditor.recheck||demo||liveStatus!=="ready"||hostBoard!==MaterialLive.B.orders||flight)return;
 const editor=planEditor,gen=epoch;
 try{MaterialPlans.validate(dataset,editor.baseline,editor.form)}catch(e){editor.error=e.message;updatePlanEditor();return}
 savingPlan=true;renderPlanEditor();refreshToolbar();
 try{
  const result=await MaterialPlans.save({read:()=>MaterialLive.load(q=>liveApi(q,gen)),write:op=>writePlanUpdate(op,gen)},editor.baseline,clone(editor.form));
  if(gen!==epoch)return;
  savingPlan=false;$("close-drawer").disabled=false;planEditor=null;applyLive(result.data);notify(result.changed?"Plan saved and verified":"No changes to save");
 }catch(e){if(gen!==epoch)return;savingPlan=false;editor.error=e.message||String(e);editor.recheck=true;renderPlanEditor();refreshToolbar()}
}
function receipt(i){if(!demo)return;let o=orders.find(x=>x.id===openOrderId),l=o?.lines[i],n=Number($("receipt-"+i).value);if(!l||!["Issued","Partially Delivered"].includes(o.status)||!Number.isFinite(n)||n<=0||n>l.qty-l.received+1e-8){const el=$("receipt-error");el.textContent="Enter a quantity greater than zero and no more than the outstanding quantity.";el.classList.add("visible");return}l.received=roundQty(l.received+n);o.status=o.lines.every(l=>l.received>=l.qty)?"Delivered":"Partially Delivered";renderOrderDetail();render();notify("Demo receipt recorded")}
$("project").addEventListener("change",e=>{project=e.target.value;selected.clear();expanded.clear();noticeMode=false;render()});
$("mode").addEventListener("click",()=>setMode(!demo));
$("tab-packages").addEventListener("click",()=>setView("packages"));
$("tab-orders").addEventListener("click",()=>setView("orders"));
$("search").addEventListener("input",e=>{query=e.target.value;renderRecords()});
$("filter").addEventListener("change",e=>{filter=e.target.value;renderRecords()});
$("expand-all").addEventListener("click",()=>{const ps=visiblePackages(),all=ps.every(p=>expanded.has(p.id));for(const p of ps)all?expanded.delete(p.id):expanded.add(p.id);renderRecords()});
$("notice").addEventListener("click",e=>{if(e.target.closest("#toggle-unlinked")){noticeMode=!noticeMode;renderNotice();renderRecords()}});
$("records").addEventListener("click",e=>{let b=e.target.closest("[data-expand]");if(b){let id=b.dataset.expand;expanded.has(id)?expanded.delete(id):expanded.add(id);renderRecords();$("records").querySelector('[data-expand="'+CSS.escape(id)+'"]')?.focus();return}b=e.target.closest("[data-register-open]");if(b){openRegisterOrder(b.dataset.registerOpen);return}b=e.target.closest("[data-register-order]");if(b){openRegisterOrder(b.dataset.registerOrder);return}b=e.target.closest("[data-open-order]");if(b)openOrder(b.dataset.openOrder)});
$("records").addEventListener("change",e=>{let id=e.target.dataset.select;if(id){e.target.checked?selected.add(id):selected.delete(id);renderSelection()}});
$("clear-selection").addEventListener("click",()=>{selected.clear();renderRecords();renderSelection()});
$("build-order").addEventListener("click",showBuilder);
$("close-drawer").addEventListener("click",closeDrawer);
$("drawer").addEventListener("close",()=>{builder=null;openOrderId=null;planEditor=null});
$("drawer").addEventListener("cancel",e=>{if(savingPlan)e.preventDefault()});
$("drawer-body").addEventListener("click",e=>{let b=e.target.closest("[data-remove-line]");if(b&&builder){builder.lines.splice(Number(b.dataset.removeLine),1);renderBuilder();return}b=e.target.closest("[data-receive]");if(b)receipt(Number(b.dataset.receive))});
$("drawer-body").addEventListener("input",e=>{if(planEditor){planInput(e.target);return}if(!builder)return;const t=e.target;if(t.dataset.qty!==undefined)builder.lines[Number(t.dataset.qty)].qty=t.value;else if(t.dataset.rate!==undefined)builder.lines[Number(t.dataset.rate)].rate=t.value;else if(t.id==="delivery-required")builder.required=t.value;else if(t.id==="delivery-confirmed")builder.confirmed=t.value;else if(t.id==="order-notes")builder.notes=t.value;updateBuilder()});
$("drawer-body").addEventListener("change",e=>{if(planEditor){planInput(e.target);return}if(!builder)return;if(e.target.id==="award"){builder.awardId=e.target.value;renderBuilder()}else if(e.target.id==="order-document"){builder.document=e.target.files[0]?.name||"";$("doc-hint").textContent=builder.document||"Demo stores the filename only."}});
$("drawer-footer").addEventListener("click",e=>{const id=e.target.closest("button")?.id;if(id==="edit-plan")openPlanEditor();else if(id==="save-plan")saveLivePlan();else if(id==="cancel-plan"){if(!savingPlan){planEditor=null;$("close-drawer").disabled=false;renderOrderDetail()}}else if(id==="refresh-plan"){closeDrawer();refreshLive()}else if(id==="save-draft")saveDraft();else if(id==="cancel-builder"||id==="done-order")closeDrawer();else if(id==="issue-order"||id==="cancel-order"){let o=orders.find(x=>x.id===openOrderId);if(!demo||!o||o.status!=="Draft")return;if(id==="issue-order"){o.status="Issued";o.issued=new Date().toISOString().slice(0,10);notify(o.ref+" issued in demo")}else{o.status="Cancelled";notify(o.ref+" cancelled in demo")}renderOrderDetail();render()}});

function applyLive(data){
 liveData=data;
 if(!demo){
  if($("drawer").open)closeDrawer();
  dataset=liveData;orders=dataset.orders;
  if(!dataset.projects.includes(project))project=dataset.projects[0]||"";
  selected.clear();expanded.clear();noticeMode=false;refreshToolbar();render()
 }
}
async function liveApi(query,gen){
 if(hostBoard!==MaterialLive.B.orders||gen!==epoch)throw Error("Material Orders board context changed.");
 if(!/^\s*query\b/.test(query))throw Error("Only read queries are allowed.");
 let timer;
 try{
  const result=await Promise.race([Promise.resolve(mondayClient.api(query)),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error("The monday.com request timed out. Refresh to retry.")),60000)})]);
  if(gen!==epoch||hostBoard!==MaterialLive.B.orders)throw Error("Board context changed.");
  if(result?.errors?.length)throw Error(result.errors.map(x=>x.message).join("; "));
  if(!result?.data)throw Error("No board response received.");
  return result.data;
 }finally{clearTimeout(timer)}
}
async function refreshLive(){
 if(hostBoard!==MaterialLive.B.orders||flight||savingPlan)return;
 const gen=epoch;liveStatus="loading";liveError="";
 const req=MaterialLive.load(q=>liveApi(q,gen));flight=req;
 if(!demo){refreshToolbar();render()}
 try{const data=await req;if(gen!==epoch)return;liveStatus="ready";applyLive(data)}
 catch(err){if(gen!==epoch)return;liveStatus="error";liveError=err.message||String(err);applyLive(EMPTY())}
 finally{if(flight===req)flight=null;if(!demo){refreshToolbar();render()}}
}
function acceptContext(result){
 const context=result?.data??result;
 const board=Number(context?.boardId||(Array.isArray(context?.boardIds)&&context.boardIds.length===1?context.boardIds[0]:0));
 if(!board){if(hostBoard===null){liveStatus="error";liveError="Could not identify the host board. Open this view on Material Orders.";applyLive(EMPTY())}return}
 if(board===hostBoard)return;
 hostBoard=board;epoch++;flight=null;savingPlan=false;planEditor=null;$("close-drawer").disabled=false;if($("drawer").open)closeDrawer();
 if(board!==MaterialLive.B.orders){liveStatus="error";liveError="This app is configured for Material Orders board "+MaterialLive.B.orders+" only.";applyLive(EMPTY());return}
 refreshLive()
}
function connectMonday(){
 if(typeof window==="undefined"||window.parent===window){liveStatus="error";liveError="Open this app as a view on the Material Orders board to retrieve live data.";setMode(true);return}
 if(typeof window.mondaySdk!=="function"){liveStatus="error";liveError="monday SDK failed to load.";applyLive(EMPTY());return}
 mondayClient=window.mondaySdk();try{mondayClient.setApiVersion("2026-07")}catch(err){}
 mondayClient.listen("context",acceptContext);
 let timer;
 Promise.race([mondayClient.get("context"),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error("The board context request timed out.")),15000)})]).then(acceptContext).catch(err=>{if(hostBoard!==null)return;liveStatus="error";liveError=err.message;applyLive(EMPTY())}).finally(()=>clearTimeout(timer));
}
$("reload").addEventListener("click",refreshLive);
initControls();
