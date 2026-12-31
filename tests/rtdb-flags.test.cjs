const test=require("node:test"),assert=require("node:assert/strict"),vm=require("node:vm"),fs=require("node:fs"),path=require("node:path");
class Element {
 constructor(tag){this.tagName=tag;this.children=[];this.dataset={};this.className="";this.listeners={};this.textContent="";this.classList={add:n=>{this.className+=" "+n;}};}
 append(...nodes){for(const node of nodes)this.appendChild(node);}
 appendChild(node){node.remove();node.parentNode=this;this.children.push(node);return node;}
 remove(){if(this.parentNode){this.parentNode.children=this.parentNode.children.filter(c=>c!==this);this.parentNode=null;}}
 replaceChildren(...nodes){for(const c of [...this.children])c.remove();this.append(...nodes);}
 addEventListener(name,fn){(this.listeners[name]??=[]).push(fn);}
 setAttribute(name,value){this[name]=value;}
 removeAttribute(name){delete this[name];}
 querySelectorAll(selector){return this.children.flatMap(n=>[...((selector.startsWith(".")?n.className.split(/\s+/).includes(selector.slice(1)):n.tagName===selector)?[n]:[]) ,...n.querySelectorAll(selector)]);}
 querySelector(selector){return this.querySelectorAll(selector)[0]??null;}
}
test("fixed-width semantic flags follow the actual history and property metadata",()=>{
 const host=new Element("div"),list=new Element("div");
 list.className="dc-rtdb-scroll";host.append(list);
 const nl=()=>({interval_ms:300000,older:{bsize:8640},accumulator:{}});
 const doc=(mid,value,extra={})=>({mid,dv_local:true,native_bv:true,value,bsize:10080,...extra});
 const AL={
  pid0:doc("pid0",{pv:20.1,sp:22,op:false},{types:{pv:"o",sp:"s",op:"o"},directions:{pv:"i",sp:"i",op:"o"},aggregation:"a,l,l",bsize:1440,history_nl:nl()}),
  climate0:doc("climate0",{temp0:20,humi0:60},{types:{humi0:"b"}}),
  energy:doc("energy",{total:5,next:3},{aggregation:"s,n",directions:{total:"-",next:"-"},bsize:1440,history_nl:nl()}),
  scalar:doc("scalar",5,{aggregation:"l",types:{value:"s"}}),
  valve0:doc("valve0",true,{types:{value:"a"},directions:{value:"o"}})
 };
 const context=vm.createContext({document:{createElement:t=>new Element(t)},OBS_LIVE_RTDB:{AL,groups:{}},OBS_RTDB_CONTEXT:{unitFor:(_mid,u)=>u||""}});
 vm.runInContext(fs.readFileSync(path.join(__dirname,"../ui/rtdb.tree.js"),"utf8"),context);
 const selection=new Set();
 const tree=context.OBS_RTDB_TREE.create({host,selected:(mid,key)=>selection.has(mid+"."+key),onSelect:(mid,key,on)=>on?selection.add(mid+"."+key):selection.delete(mid+"."+key)});
 const find=key=>host.querySelectorAll(".dc-rtdb-key").find(node=>node.textContent===key||node.textContent===key+": ");
 const flag=key=>find(key).parentNode.querySelector(".dc-rtdb-flag");
 const code=(key,expected)=>assert.equal(flag(key).textContent,expected,key);
 for(const mid of ["pid0","climate0","energy"]){
  code(mid,mid==="climate0"?"L   ":"N   ");
  const branch=find(mid).parentNode.parentNode;branch.open=true;
  for(const f of branch.listeners.toggle)f();
 }
 code("pv","Naoi");code("sp","Nlsi");code("op","Nloo");code("temp0","Ladi");code("humi0","Labi");
 code("total","Nsd-");code("next","Nnd-");code("scalar","Llsi");code("valve0","Llao");
 const row=find("pv").parentNode,check=row.querySelector("input");
 assert.equal(row.children[0].className,"dc-rtdb-check-slot");assert.equal(row.children[1],flag("pv"));assert.equal(row.children[2],find("pv"));
 assert.match(host.innerHTML,/grid-template-columns:13px 4ch /);assert.match(host.innerHTML,/width:4ch; min-width:4ch/);
 assert.match(flag("pv").title,/A 1440.*B 8640.*300 s.*Input/);
 assert.match(flag("op").title,/Output/);
 check.checked=true;check.onchange();assert.ok(selection.has("pid0.pv"));
 AL.pid0.history_linear=1;AL.pid0.types.pv="a";tree.metric({mid:"pid0"});code("pv","Naai");
 assert.equal(row.querySelector(".dc-rtdb-value").dataset.type,"a");
 assert.equal(row.querySelector("input"),check);assert.equal(check.checked,true);
 AL.climate0.types.humi0="x";tree.metric({mid:"climate0"});code("humi0","Laxi");
 delete AL.pid0.history_nl;AL.pid0.bsize=10080;tree.metric({mid:"pid0"});code("pid0","L   ");code("pv","Laai");code("sp","Llsi");
 AL.pid0.value={sp:23,op:true,pv:21};AL.pid0.aggregation="l,l,a";tree.metric({mid:"pid0"});code("sp","Llsi");code("op","Lloo");code("pv","Laai");
 delete AL.pid0.directions;tree.metric({mid:"pid0"});code("pv","Laai");code("op","Lloi");
 tree.destroy();assert.equal(host.children.length,0);
});
