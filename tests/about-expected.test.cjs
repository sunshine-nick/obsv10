const test=require("node:test");
const assert=require("node:assert/strict");
const vm=require("node:vm");
const fs=require("node:fs");
const path=require("node:path");

test("About lists enabled expectations only; live exchange status and configuration are retained",()=>{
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
   {name:"old-server",cid:"OLD",id:"old",transport:"colink",enabled:false,egress:{enabled:true}},
   {name:"spare",cid:"SPARE",enabled:false}
 ];
 let refresh;
 const context={inittab:()=>({querySelector:element}),localStorage:{getItem:()=>""},
   CORE_CONNECTION:{state:()=>({state:"CONNECTED"}),primary:()=>({name:"house",cid:"HOUSE"}),
     expected:()=>configured,rows:()=>[{name:"old-server",cid:"OLD",relationship:"direct",via:"old",expected:true}],
     subscribe:fn=>{refresh=fn;}}};
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,"../tabs/about.tab.js"),"utf8"),context);
 const table=()=>element(".expected tbody").rows.map(c=>c[0].textContent);
 assert.deepEqual(table(),["dryad"]);
 assert.equal(element(".expected-count").textContent,"(1)");
 assert.equal(configured.length,4);
 assert.equal(element(".live tbody").rows[0][11].textContent,"Off");
 assert.equal(element(".live tbody").rows[0][12].textContent,"Off");
 configured[2].enabled=true;refresh();
 assert.deepEqual(table(),["dryad","old-server"]);
 assert.equal(element(".expected-count").textContent,"(2)");
 configured[1].enabled=false;refresh();
 assert.deepEqual(table(),["old-server"]);
 assert.equal(element(".expected-count").textContent,"(1)");
});
