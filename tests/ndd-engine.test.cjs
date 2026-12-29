const {test}=require("node:test");
const assert=require("node:assert/strict");
const vm=require("node:vm"),fs=require("node:fs"),path=require("node:path");
const load=()=> {
 const handlers=new Map(),make=()=>({dataset:{},children:[],setAttribute(){},append(...nodes){this.children.push(...nodes);},replaceChildren(...nodes){this.children=nodes;},classList:{add(){},toggle(){},contains(){return false;}},style:{setProperty(){}},querySelectorAll(selector){return selector==="[data-ndd-reading]"?(this.nodes||[]):selector==="[data-ndd-control]"?(this.controls||[]):[];}});
 const AL={pid0:{dv_local:true,value:{pv:20.5,op:false},units:{pv:"deg C",op:"1"}},energy:{dv_local:true,value:1.234567,unit:"EUR"},series:{dv_local:true,value:{form:"series",count:2}},remote:{dv_local:false,value:123}};
 const EE={on(n,f){if(!handlers.has(n))handlers.set(n,new Set());handlers.get(n).add(f);},off(n,f){handlers.get(n)?.delete(f);},emit(n,v){for(const f of handlers.get(n)||[])f(v);}};
 const context={window:{},OBS_LIVE_RTDB:{AL},IRIS_EE:EE,document:{createElement:make,head:{appendChild(){}}},ResizeObserver:class{observe(){}disconnect(){}}};
 vm.runInNewContext(fs.readFileSync(path.resolve(__dirname,"../tabs/panelgen/ndd.engine.js"),"utf8"),context);
 return {PG:context.window.NX.NDD,AL,EE,handlers,make};
};
test("V9 descriptors and defaults use live BV properties and preserve native units",()=>{
 const {PG}=load(),d=PG.defaultPanel("pid0","pv");
 assert.equal(d.kind,"numeric-display");assert.equal(d.items[0].role,"primary");assert.equal(d.title,"pid0.pv");
 assert.equal(PG.formatted("pid0","pv"),"20.50");assert.equal(PG.unit("pid0","pv"),"deg C");
 assert.equal(PG.formatted("pid0","op"),"false");assert.equal(PG.unit("pid0","op"),"");
 assert.equal(PG.formatted("remote","value"),"—");assert.equal(PG.unit("energy","value"),"EUR");
 assert.equal(PG.keys("series").length,0);assert.equal(PG.keys("pid0").length,2);
 assert.equal(PG.validate(d),d);d.items.push({...d.items[0]});assert.throws(()=>PG.validate(d),/more than once/);
});
test("shared renderer reacts to metric events and reset, and removes handlers on destroy",()=>{
 const {PG,AL,EE,handlers,make}=load(),el=make();
 el.nodes=[{dataset:{nddReading:"0"},nextElementSibling:{}}];
 const inst=PG.create({element:el,descriptor:PG.defaultPanel("pid0","pv")});
 assert.equal(el.nodes[0].textContent,"20.50");assert.equal(el.nodes[0].nextElementSibling.textContent,"deg C");
 AL.pid0.value.pv=21.25;EE.emit("obs.live.metric",{mid:"pid0"});assert.equal(el.nodes[0].textContent,"21.25");
 inst.update(PG.defaultPanel("pid0","op"));assert.equal(el.nodes[0].textContent,"false");
 delete AL.pid0;EE.emit("obs.live.reset");assert.equal(el.nodes[0].textContent,"—");
 inst.destroy();assert.equal(handlers.get("obs.live.metric").size,0);assert.equal(handlers.get("obs.live.reset").size,0);
});

test("BV.property options follow the live inventory, including recovery after an offline device",()=>{
 const {PG,AL}=load();
 assert.equal(PG.bindings().map(b=>b.label).join(","),"energy,pid0.pv,pid0.op");
 delete AL.pid0;assert.equal(PG.bindings().map(b=>b.label).join(","),"energy");
 delete AL.energy;assert.equal(PG.bindings().length,0);
 AL["room.pid0"]={dv_local:true,value:{op:false,pv:20},units:{pv:"deg C"}};
 const options=PG.bindings();
 assert.equal(options[0].label,"room.pid0.op");
 assert.equal(options[0].id,JSON.stringify(["room.pid0","op"]));
 assert.equal(PG.reading(options[0].mid,options[0].key),false);
});

test("per-reading fixed decimal precision, automatic formatting, and Boolean states",()=>{
 const {PG,AL,make}=load();AL.pid0.value.sp=22;
 assert.equal(PG.formatted("pid0","sp"),"22.00");
 assert.equal(PG.formatted("pid0","pv",3),"20.500");
 assert.equal(PG.formatted("pid0","pv",0),"21");
 assert.equal(PG.formatted("pid0","sp",null),"22");
 assert.equal(PG.formatted("pid0","op",6),"false");
 const d=PG.defaultPanel("pid0","sp");assert.equal(d.items[0].precision,2);
 d.items.push({mid:"pid0",key:"pv",role:"secondary",precision:3});
 const el=make();el.nodes=[0,1].map(n=>({dataset:{nddReading:String(n)},nextElementSibling:{}}));
 const inst=PG.create({element:el,descriptor:d});
 assert.equal(el.nodes[0].textContent,"22.00");assert.equal(el.nodes[1].textContent,"20.500");
 d.items[0].precision=1;inst.update(d);assert.equal(el.nodes[0].textContent,"22.0");assert.equal(el.nodes[1].textContent,"20.500");
 assert.equal(AL.pid0.value.sp,22);d.items[0].precision=11;assert.throws(()=>PG.validate(d),/precision/);
 inst.destroy();
});

test("driver type, not descriptor flags, determines editability; requests do not write RTDB",()=>{
 const {PG,AL,make}=load();AL.pid0.value.sp=22;AL.pid0.types={sp:"s",pv:"o",op:"d"};
 const d=PG.defaultPanel("pid0","pv");
 d.items.push({mid:"pid0",key:"sp",role:"secondary",precision:2,type:"display"});
 assert.equal(PG.controlMode("pid0","pv"),"override");
 assert.equal(PG.controlMode("pid0","sp"),"set");
 assert.equal(PG.controlMode("pid0","op"),null);
 assert.equal(PG.editRequest(d.items[1],22.25).value,22.25);
 assert.equal(PG.editRequest(d.items[1],22.25).action,"set");
 assert.equal(AL.pid0.value.sp,22);
 assert.throws(()=>PG.editRequest(d.items[1],NaN),/Invalid/);
 const b={mid:"pid0",key:"op",type:"editable"};
 assert.throws(()=>PG.editRequest(b,true),/not editable/);
 assert.equal(PG.editRequest(d.items[0],21).active,true);
 AL.pid0.types.pv="a";assert.equal(PG.editRequest(d.items[0],null,false).active,false);
 delete AL.pid0.types;assert.equal(PG.propertyType("pid0","pv"),"d");
 assert.throws(()=>PG.editRequest(d.items[1],22),/not editable/);
 d.items[1].type="other";assert.throws(()=>PG.validate(d),/type/);
});

test("one override button becomes Release only when the reported type changes",async()=>{
 const {PG,AL,EE,make}=load();AL.pid0.types={pv:"o"};
 const el=make(),host=make();host.dataset.nddControl="0";el.controls=[host];
 const requests=[];let finish;
 const inst=PG.create({element:el,descriptor:PG.defaultPanel("pid0","pv"),onEdit:r=>{requests.push(r);return new Promise(resolve=>{finish=resolve;});}});
 assert.equal(host.children.length,3);const [input,button,status]=host.children;
 assert.equal(button.textContent,"Override");assert.equal(input.disabled,false);
 input.value="24";button.onclick();
 assert.equal(requests[0].active,true);assert.equal(button.textContent,"Override");assert.equal(button.disabled,true);
 AL.pid0.types.pv="a";AL.pid0.value.pv=24;EE.emit("obs.live.metric",{mid:"pid0"});
 assert.equal(button.textContent,"Release");assert(input.disabled);assert(button.disabled);
 finish(true);await new Promise(setImmediate);assert.equal(button.disabled,false);
 assert.equal(status.textContent,"Confirmed");button.onclick();
 assert.equal(requests[1].active,false);assert.equal(button.textContent,"Release");
 AL.pid0.types.pv="o";AL.pid0.value.pv=20.5;EE.emit("obs.live.metric",{mid:"pid0"});
 finish(true);await new Promise(setImmediate);assert.equal(button.textContent,"Override");assert.equal(input.disabled,false);
 inst.destroy();
});
