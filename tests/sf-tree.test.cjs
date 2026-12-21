const vm=require("node:vm"),fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict");
class Element{
 constructor(tag){this.tagName=tag.toUpperCase();this.children=[];this.dataset={};this.style={};this.hidden=false;this.open=false;this.disabled=false;this.className="";this.parentElement=null;
 this.classList={add:n=>this.classList.toggle(n,true),remove:n=>this.classList.toggle(n,false),contains:n=>this.className.split(/\s+/).includes(n),toggle:(n,on)=>{let set=new Set(this.className.split(/\s+/).filter(Boolean));if(on??!set.has(n))set.add(n);else set.delete(n);this.className=[...set].join(" ");}};}
 append(...nodes){for(const node of nodes){node.parentElement=this;this.children.push(node);}}
 replaceChildren(...nodes){for(const n of this.children)n.parentElement=null;this.children=[];this.append(...nodes);}
 insertBefore(node,other){node.parentElement=this;const i=this.children.indexOf(other);if(i<0)this.children.push(node);else this.children.splice(i,0,node);}
 remove(){const p=this.parentElement;if(p)p.children.splice(p.children.indexOf(this),1);this.parentElement=null;}
 setAttribute(){} addEventListener(){} removeEventListener(){} focus(){}
 getBoundingClientRect(){return {left:20,bottom:40};}
 matches(s){if(s==="details[data-id]")return this.tagName==="DETAILS"&&!!this.dataset.id;if(s==="button:not(:disabled)")return this.tagName==="BUTTON"&&!this.disabled;if(s[0]===".")return this.classList.contains(s.slice(1));return this.tagName===s.toUpperCase();}
 querySelectorAll(s){return this.children.flatMap(n=>[...(n.matches(s)?[n]:[]),...n.querySelectorAll(s)]);}
 querySelector(s){return this.querySelectorAll(s)[0]||null;}
 click(){if(!this.disabled)this.onclick?.({currentTarget:this,preventDefault(){},stopPropagation(){}});}
}
const document={head:new Element("head"),body:new Element("body"),createElement:t=>new Element(t),getElementById:id=>document.head.children.find(n=>n.id===id),addEventListener(){},removeEventListener(){}};
const context=vm.createContext({document,innerWidth:1000,innerHeight:800});
for(const p of ["ui/tree.browser.js","ui/sf-tree.browser.js"])vm.runInContext(fs.readFileSync(path.join(__dirname,"..",p),"utf8"),context);
const host=new Element("nav"),calls=[];
const rows=[{key:"primary",name:"Hermes",primary:true,online:true},{key:"j0",name:"Janus",parentKey:"primary",online:true},{key:"d0",name:"Dryad",parentKey:"j0",online:false},{key:"d1",name:"Dryad1",parentKey:"j0",online:true}];
const sf=context.SF_TREE.create({host,actions:[{id:"config",label:"Edit Config",when:r=>r.online,handler:r=>calls.push("config:"+r.key)},{id:"shell",label:"Shell",when:r=>r.primary&&r.online,handler:r=>calls.push("shell:"+r.key)}]});
const label=t=>host.querySelectorAll(".sf-label").find(n=>n.textContent===t);
sf.render([rows[0]],null);sf.render(rows,null);
assert(host.querySelector("details").open,"new root branch opens");
label("Janus").click();assert.equal(calls.pop(),"config:j0");
assert(!label("Dryad"));assert(label("Dryad1"));assert.equal(host.querySelectorAll(".sf-disclosure").length,3);
label("Hermes").click();const menu=document.body.querySelector(".sf-context");assert(!menu.hidden);assert.equal(menu.children.length,2);
menu.children[1].click();assert.equal(calls.pop(),"shell:primary");assert(menu.hidden);
const j=host.querySelectorAll("details")[1];j.open=true;sf.render(rows,"j0");
assert(host.querySelectorAll("details")[1].open);assert(label("Janus").parentElement.classList.contains("selected"));
sf.render(rows.map(r=>({...r,online:false})),null);assert(!label("Hermes"));assert.equal(host.querySelectorAll(".sf-label").length,0);
sf.render(rows.map(r=>({...r,online:r.key==="d1"})),null);
assert(label("Hermes").disabled&&label("Janus").disabled&&label("Dryad1"),"structural ancestors preserved");
const legacyHost=new Element("div"),legacy=context.IRIS_TREE.create({host:legacyHost,onSelect:i=>calls.push(i.id)});
legacy.render([{id:"/CORE/ID",type:"document",title:"ID"}]);legacy.patch({upsert:[{id:"/CORE/Config",type:"document",title:"Config"}],selected:"/CORE/Config"});
const config=legacyHost.querySelectorAll("button").find(b=>b.dataset.id==="/CORE/Config");assert(config.classList.contains("selected"));config.click();assert.equal(calls.pop(),"/CORE/Config");
console.log("PASS: reusable tree, contextual actions, offline gating, expansion, legacy FFDB patch");

