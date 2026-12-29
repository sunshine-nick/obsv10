const test=require("node:test");
const assert=require("node:assert/strict");
const vm=require("node:vm");
const fs=require("node:fs");
const path=require("node:path");

test("About lists enabled expectations and their live rows, not stray observations",()=>{
 const elements=new Map();
 function element(selector){
   if(!elements.has(selector))elements.set(selector,{value:"",textContent:"",rows:[],
     replaceChildren(){this.rows=[];},
     insertRow(){const cells=[];this.rows.push(cells);return {insertCell(){const cell={textContent:""};cells.push(cell);return cell;}};}});
   return elements.get(selector);
 }
 const configured=[
   {name:"house",cid:"HOUSE",enabled:true},
   {name:"dryad",cid:"DRYAD",enabled:true},
   {name:"EPEX",cid:"EPEX",id:"epex",transport:"colink",enabled:true},
   {name:"old-server",cid:"OLD",id:"old",transport:"colink",enabled:false,egress:{enabled:true}},
   {name:"spare",cid:"SPARE",enabled:false},
   {name:"room",id:"room",transport:"colink",enabled:true},
   {name:"mac-node",mac:"AA:BB:CC:DD:EE:FF",type:"JANUS",enabled:true}
 ];
 const observed=[
   {name:"house",cid:"HOUSE",relationship:"direct",expected:true},
   {name:"dryad",cid:"DRYAD",relationship:"direct",expected:true},
   {name:"EPEX",cid:"EPEX",relationship:"direct",transport:"colink",expected:false,admission:"negotiated"},
   {name:"old-server",cid:"OLD",relationship:"direct",via:"old",expected:true},
   {name:"unexpected-janus",cid:"STRAY",relationship:"direct",expected:false,admission:"negotiated"},
   {name:"spare",cid:"SPARE",relationship:"direct",expected:true},
   {name:"room-child",cid:"CHILD",relationship:"inherited",via:"room",expected:false},
   {name:"old-child",cid:"OLDCHILD",relationship:"inherited",via:"old",expected:false},
   {name:"refused-child",cid:"REFUSE",relationship:"inherited",via:"room",admission:"rejected"},
   {name:"mac-node",cid:"MACNODE",mac:"aa:bb:cc:dd:ee:ff",type:"JANUS",expected:true}
 ];
 let refresh;
 const context={inittab:()=>({querySelector:element}),localStorage:{getItem:()=>""},
   CORE_CONNECTION:{state:()=>({state:"CONNECTED"}),primary:()=>({name:"house",cid:"HOUSE"}),
     expected:()=>configured,rows:()=>observed,subscribe:fn=>{refresh=fn;}}};
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,"../tabs/about.tab.js"),"utf8"),context);
 const table=()=>element(".expected tbody").rows.map(c=>c[0].textContent);
 const live=()=>element(".live tbody").rows.map(c=>c[0].textContent);
 assert.deepEqual(table(),["dryad","EPEX","room","mac-node"]);
 assert.equal(element(".expected-count").textContent,"(4)");
 assert.deepEqual(live(),["dryad","EPEX","room-child","mac-node"]);
 assert.equal(element(".count").textContent,"(4)");
 assert.equal(element(".live tbody").rows[1][10].textContent,"Yes");
 assert.equal(element(".live tbody").rows[2][10].textContent,"Inherited");
 assert.equal(configured.length,7);
 assert.equal(observed.length,10);
 configured[3].enabled=true;refresh();
 assert.deepEqual(table(),["dryad","EPEX","old-server","room","mac-node"]);
 assert.deepEqual(live(),["dryad","EPEX","old-server","room-child","old-child","mac-node"]);
 configured[1].enabled=false;configured[5].enabled=false;refresh();
 assert.deepEqual(table(),["EPEX","old-server","mac-node"]);
 assert.deepEqual(live(),["EPEX","old-server","old-child","mac-node"]);
 assert.equal(element(".count").textContent,"(4)");
});
