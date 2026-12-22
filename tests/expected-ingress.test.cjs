const vm=require("node:vm"),fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict");
class Element {
 constructor(tag){this.tagName=tag;this.children=[];this.style={};this.textContent="";this.classList={add(){},remove(){},toggle(){}};}
 append(...nodes){this.children.push(...nodes);}
 replaceChildren(){this.children=[];}
 get childElementCount(){return this.children.length;}
 querySelector(){return null;}
 addEventListener(){}
 setAttribute(){}
}
const nodes=new Map(),panel={querySelector:s=>{if(!nodes.has(s))nodes.set(s,new Element(s));return nodes.get(s);}};
let handler,sent,remoteHandler,remoteMessage;
const shared={state:()=>({state:"connected"}),subscribe(fn){remoteHandler=fn;return ()=>{remoteHandler=null;}},send(m){remoteMessage=JSON.parse(m);return true;}};
const context=vm.createContext({console,URL,setTimeout,clearTimeout,document:{createElement:t=>new Element(t)},inittab:()=>panel,ResizeObserver:class{observe(){}},
 SF_TREE:{createInventory:()=>()=>({rootURL:"",rows:[]}),create:()=>({render(){}})},CORE_CONNECTION:{subscribe(){}},
 OBS_WS:{subscribe:f=>handler=f,send:m=>(sent=JSON.parse(m),true)},OBS_SF_RTDB_CONNECTIONS:new Map([["ws://remote:8081/",shared]])});
let src=fs.readFileSync(path.join(__dirname,"../tabs/configuration.tab.js"),"utf8");
src=src.replace(/\}\)\(\);\s*$/,`globalThis.check={
  setup(row,kind="devices"){selected="test";chosen="live_list";activeNode={platform:"hermes",url:"ws://primary:8081/",remote:false};draft={features:{live_list:true,ingress:true},config:{live_list:{}}};expectedDraft={devices:[],servers:[]};expectedDraft[kind]=[row];selectedItem={row,arr:expectedDraft[kind],kind};},
  itemEditor,saveExpected,remoteExpectedSave,editor,
  ingress(){chosen="ingress";selectedItem=null;editor();},
  status(){return saveStatus;}
};})();`);
vm.runInContext(src,context);
const row={name:"d0",type:"DRYAD",mac:"34:85:18:03:0F:94",enabled:true};
const {check}=context;check.setup(row);
const detail=new Element("div");check.itemEditor(detail);
const label=detail.children.find(n=>n.children[0]?.textContent==="Ingress metrics");
assert.ok(label);const checkbox=label.children[1];assert.equal(checkbox.checked,true);
checkbox.checked=false;checkbox.onchange();assert.equal(row.ingress.enabled,false);assert.equal(row.enabled,true);
(async()=>{
 await check.saveExpected();
 assert.equal(sent.event,"inventory.save");assert.equal(sent.data.devices[0].ingress.enabled,false);assert.equal(sent.data.devices[0].enabled,true);
 handler({kind:"message",message:{event:"inventory.saved",request:sent.request,data:sent.data}});assert.match(check.status(),/Saved and applied/);
 check.ingress();
 const editor=nodes.get(".editor");
 assert.ok(editor.children.some(n=>n.textContent==="Expected List"));
 assert.ok(editor.children[0].children[1].children[1].disabled);
 const promise=check.remoteExpectedSave("ws://remote:8081/","test",sent.data);
 assert.equal(remoteMessage.event,"inventory.save");
 remoteHandler({kind:"message",message:{event:"inventory.saved",request:"test",data:remoteMessage.data}});
 const saved=await promise;assert.equal(saved.devices[0].ingress.enabled,false);
 check.setup({name:"app",type:"APP",enabled:true},"servers");
 const serverDetail=new Element("div");check.itemEditor(serverDetail);
 assert.equal(serverDetail.children.find(n=>n.children[0]?.textContent==="Egress metrics").children[1].checked,true);
 console.log("PASS: Dryad ingress sends persistent Expected List save; global ingress points to Expected List; remote waits for runtime acknowledgement");
})().catch(e=>{console.error(e);process.exitCode=1;});
