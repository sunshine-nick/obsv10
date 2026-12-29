const test=require("node:test"),assert=require("node:assert/strict"),vm=require("node:vm"),fs=require("node:fs"),path=require("node:path");
class Element {
 constructor(tag){this.tagName=tag;this.children=[];this.style={};this.dataset={};this.className="";this.listeners={};this.textContent="";this.classList={add:n=>{this.className+=" "+n;}};}
 append(...nodes){for(const node of nodes)this.appendChild(node);}
 appendChild(node){node.remove();node.parentNode=this;this.children.push(node);return node;}
 prepend(node){node.remove();node.parentNode=this;this.children.unshift(node);}
 remove(){if(this.parentNode){this.parentNode.children=this.parentNode.children.filter(c=>c!==this);this.parentNode=null;}}
 replaceChildren(...nodes){for(const c of [...this.children])c.remove();this.append(...nodes);}
 addEventListener(name,fn){(this.listeners[name]??=[]).push(fn);}
 setAttribute(name,value){this[name]=value;}
 removeAttribute(name){delete this[name];}
 querySelector(selector){for(const node of this.children){if(selector.startsWith(".")?node.className.split(/\s+/).includes(selector.slice(1)):node.tagName===selector)return node;const child=node.querySelector(selector);if(child)return child;}return null;}
}
test("Operations has one unfiltered BV tree with live chart selection",()=>{
 const host=new Element("div"),list=new Element("div"),redraw=new Element("button");
 list.className="dc-rtdb-scroll";redraw.className="dc-rtdb-redraw";host.append(list,redraw);
 const AL={legacy:{mid:"legacy",dv_local:false,keys:["temp"]},climate0:{dv_local:true,cid:"A",value:{temp0:20},units:{temp0:"deg C"}},pid0:{dv_local:true,cid:"B",value:{op:false,pv:21,missing:null},units:{op:"1",pv:"deg C"}},forecast:{dv_local:true,cid:"C",value:{form:"series",count:2,values:[1,2]},unit:"EUR/kWh"}};
 const events=new Map(),EE={on(n,f){events.set(n,f);},emit(n,v){events.get(n)?.(v);}};
 const context=vm.createContext({devcon:{querySelector:()=>host},document:{createElement:t=>new Element(t)},OBS_LIVE_RTDB:{AL,groups:{epex:{mid:"epex",members:["forecast"]}}},OBS_RTDB_CONTEXT:{unitFor:(mid,unit)=>unit},IRIS_EE:EE,OBS_NUMBER_PANELS:{has:()=>false,toggle(){}}});
 const src=fs.readFileSync(path.join(__dirname,"../tabs/devcon/rtdb.tree.panel.js"),"utf8");
 vm.runInContext(fs.readFileSync(path.join(__dirname,"../ui/rtdb.tree.js"),"utf8"),context);
 vm.runInContext(src,context);
 assert.doesNotMatch(host.innerHTML,/<select|dc-rtdb-device|MID tree/);
 const labels=()=>list.children.map(c=>c.querySelector(".dc-rtdb-key").textContent);
 assert.deepEqual(labels(),["epex","climate0","pid0"]);
 const pid=list.children[2],branch=pid.children[0];
 assert.equal(branch.open,false);
 assert.equal(list.children[0].open,false);
 assert.equal(branch.querySelector("summary").querySelector("input"),null);
 assert.equal(branch.querySelector(".dc-rtdb-children").children.length,0);
 branch.open=true;for(const f of branch.listeners.toggle)f();
 const op=branch.querySelector(".dc-rtdb-children").children[0].querySelector("input");
 assert.ok(op);assert.equal(op.disabled,false);
 assert.equal(branch.querySelector(".dc-rtdb-children").children[2].querySelector("input").disabled,true);
 assert.equal(branch.querySelector("summary").querySelector(".dc-rtdb-empty").textContent," (3)");
 op.checked=true;op.onchange();
 assert.deepEqual([...context.OBS_CHART_SELECTION],["pid0"]);
 assert.deepEqual([...AL.pid0.view_chart_keys],["op"]);
 AL.pid0.value.op=true;EE.emit("obs.live.metric",{mid:"pid0",kind:"bv"});
 assert.equal(branch.querySelector(".dc-rtdb-children").children[0].querySelector(".dc-rtdb-value").textContent,"true");
 AL.extra={dv_local:true,cid:"D",value:4,unit:"1"};EE.emit("obs.live.metric",{mid:"extra",kind:"bv"});
 assert.deepEqual(labels(),["epex","climate0","pid0","extra: "]);
 for(const f of redraw.listeners.click)f();assert.deepEqual([...context.OBS_CHART_SELECTION],["pid0"]);
 assert.deepEqual(labels(),["epex","climate0","pid0","extra: "]);
 const rebuilt=list.children[2].children[0];
 assert.equal(rebuilt.open,false);
 rebuilt.open=true;for(const f of rebuilt.listeners.toggle)f();
 assert.equal(rebuilt.querySelector(".dc-rtdb-children").children[0].querySelector("input").checked,true);
});


test("one tree renderer supports isolated designer and remote selections",()=>{
 const makeHost=()=>{const host=new Element("div"),list=new Element("div"),redraw=new Element("button");list.className="dc-rtdb-scroll";redraw.className="dc-rtdb-redraw";host.append(list,redraw);return {host,list};};
 const AL={pid0:{dv_local:true,value:{op:false,pv:21},units:{pv:"deg C"}},forecast:{dv_local:true,value:{form:"series",count:2,values:[1,2]},unit:"EUR/kWh"}};
 const context=vm.createContext({document:{createElement:t=>new Element(t)},OBS_RTDB_CONTEXT:{unitFor:(mid,unit)=>unit}});
 vm.runInContext(fs.readFileSync(path.join(__dirname,"../ui/rtdb.tree.js"),"utf8"),context);
 const api=context.OBS_RTDB_TREE,p=makeHost(),c=makeHost(),remote=makeHost(),chosen=new Set(),chart=new Set();
 const pick=(set,mid,key,checked)=>checked?set.add(mid+"."+key):set.delete(mid+"."+key);
 const chartTree=api.create({host:c.host,context:{AL},selected:(mid,key)=>chart.has(mid+"."+key),onSelect:(...a)=>pick(chart,...a)});
 const panelTree=api.create({host:p.host,context:{AL},keysFor:mid=>api.numericKeys(AL,mid).filter(k=>k!=="series"),selected:(mid,key)=>chosen.has(mid+"."+key),onSelect:(...a)=>pick(chosen,...a)});
 api.create({host:remote.host,context:{AL:{d1:{dv_local:true,value:3}}},heading:false});
 assert.match(remote.list.children[0].querySelector(".dc-rtdb-key").textContent,/d1/);
 const expand=h=>{const branch=h.list.children[0].children[0];branch.open=true;for(const f of branch.listeners.toggle)f();return branch;};
 const pb=expand(p),cb=expand(c);
 const ck=b=>b.querySelector(".dc-rtdb-children").children[0].querySelector("input");
 ck(pb).checked=true;ck(pb).onchange();assert(chosen.has("pid0.op"));assert(!chart.has("pid0.op"));assert(!ck(cb).checked);
 assert.equal(p.list.children[1].querySelector("input").disabled,true);assert.equal(c.list.children[1].querySelector("input").disabled,false);
 AL.pid0.value.op=true;panelTree.metric({mid:"pid0"});chartTree.metric({mid:"pid0"});
 assert.equal(pb.querySelector(".dc-rtdb-children").children[0].querySelector(".dc-rtdb-value").textContent,"true");
 assert.equal(cb.querySelector(".dc-rtdb-children").children[0].querySelector(".dc-rtdb-value").textContent,"true");
 panelTree.reset();assert.equal(p.list.children[0].children[0].open,false);assert.equal(cb.open,true);
});
