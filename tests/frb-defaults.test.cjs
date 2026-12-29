const {test}=require("node:test");
const assert=require("node:assert/strict");
const vm=require("node:vm"),fs=require("node:fs"),path=require("node:path");

// Exercise the real FRB event handlers with lightweight DOM, RTDB and FFDB doubles.
test("FRB adds scene-owned primitives, saves and directly recalls scenes, including legacy scenes",async()=>{
 const clone=x=>JSON.parse(JSON.stringify(x));
 function element(){
  const children=[],nodes=new Map(),events={};
  return {children,events,dataset:{},style:{},value:"",checked:false,hidden:false,classList:{contains:()=>true,toggle(){}},
   querySelector(s){if(!nodes.has(s))nodes.set(s,element());return nodes.get(s);},
   append(...n){children.push(...n);},replaceChildren(...n){children.splice(0,children.length,...n);},add(n){children.push(n);},
   addEventListener(n,f){events[n]=f;},setAttribute(){},remove(){},textContent:"",
  };
 }
 const root=element(),docs={},listed=[],lookups=[],trees=[],charts=[],panels=[],events={},requests=[];
 const AL={pid0:{value:{sp:22,pv:21,op:false}}};
 const chartV10={AL,keys:m=>Object.keys(AL[m]?.value||{}),timebase:()=>"history",db:{
  async list(p){listed.push(p);return Object.keys(docs).filter(k=>k.startsWith(p));},
  async get(id){lookups.push(id);return clone(docs[id]);},
  async put(id,d){docs[id]=clone(d);}
 }};
 const NDD={fresh:()=>({kind:"numeric-display",items:[],design:{width:200,height:90}}),
  defaultPanel:(mid,key)=>({kind:"numeric-display",title:mid+"."+key,items:[{mid,key,precision:2,role:"primary"}],design:{width:200,height:90}}),
  validate:d=>d,keys:chartV10.keys,create:opts=>{panels.push(opts);return {destroy(){},refresh(){}};}};
 const NX={NDD,chartV10,defaultChart:bindings=>bindings.length?{layout:{},bindings}:null,
  ChartGen3:{create:opts=>{charts.push(opts);return {destroy(){}};}}};
 const ctx={window:{NX},inittab:()=>root,IRIS_EE:{on:(n,f)=>events[n]=f},OBS_LIVE_RTDB:{AL},
  CORE_CONNECTION:{primary:()=>true,subscribe(){}},OBS_RTDB_TREE:{create(opts){trees.push(opts);return {destroy(){},refreshSelection(){}};}},
  OBS_IO:{request:r=>requests.push(r)},ResizeObserver:class{observe(){}disconnect(){}},
  document:{createElement:()=>element()},Option:class{constructor(text,value){this.text=text;this.value=value;}},
  require:async()=>{},crypto:{randomUUID:()=>String(Math.random())}};
 vm.runInNewContext(fs.readFileSync(path.resolve(__dirname,"../tabs/frb/frb.v10.js"),"utf8"),ctx);
 const tick=()=>new Promise(setImmediate),q=s=>root.querySelector(s),click=act=>root.events.click({target:{dataset:{act}}});
 root.onactivate();await tick();
 assert.deepEqual(listed,["/frb/boards/"]);assert(!root.innerHTML.includes("Named chart"));assert(!root.innerHTML.includes("Named panel"));assert(!root.innerHTML.includes('data-act="open"'));
 await click("panel");let tree=trees.at(-1);assert.equal(tree.selectionLabel,"Display");
 tree.onSelect("pid0","sp",true);assert.equal(panels.at(-1).descriptor.items[0].key,"sp");
 assert.equal(panels.at(-1).showControls(),false);assert.equal(panels.at(-1).enabled(),false);
 tree.onSelect("pid0","op",true);assert.equal(tree.selected("pid0","sp"),false);assert.equal(tree.selected("pid0","op"),true);
 assert.equal(panels.at(-1).descriptor.items.length,1);
 await click("add");tree=trees.at(-1);assert.equal(tree.selectionLabel,"Plot");
 tree.onSelect("pid0","pv",true);tree.onSelect("pid0","sp",true);assert.equal(charts.at(-1).desc.bindings.length,2);
 q("[data-name]").value="test";await click("save");assert.equal(docs["/frb/boards/test"].items.length,2);
 assert.equal(docs["/frb/boards/test"].items[0].descriptor.items[0].key,"op");
 assert.equal(docs["/frb/boards/test"].items[0].ref,undefined);
 assert.equal(docs["/frb/boards/test"].items[1].bindings.length,2);
 await click("new");assert.equal(q(".fv10-canvas").children.length,0);
 const recall=q("[data-scenes]");recall.value="/frb/boards/test";await recall.events.change({target:recall});
 assert.equal(q("[data-name]").value,"test");assert.equal(q(".fv10-canvas").children.length,2);assert.equal(recall.value,"");
 assert.deepEqual(lookups,["/frb/boards/test"]);assert.equal(panels.at(-1).descriptor.items[0].key,"op");
 await click("mode");assert.equal(panels.at(-1).enabled(),true);assert.equal(requests.length,0);
 docs["/frb/ndd/old"]=NDD.defaultPanel("pid0","sp");
 docs["/frb/boards/legacy"]={kind:"frb-board",name:"legacy",items:[{id:"old",kind:"panel",ref:"/frb/ndd/old",w:200,h:120,x:0,y:0}]};
 recall.value="/frb/boards/legacy";await recall.events.change({target:recall});await tick();
 assert.equal(q("[data-name]").value,"legacy");assert.equal(panels.at(-1).descriptor.items[0].key,"sp");
 assert(listed.every(p=>p==="/frb/boards/"));
});
