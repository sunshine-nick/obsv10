// Browser integration harness: exercises the production modules against a simulated
// live RTDB and primary FFDB; intent is captured by a simulated driver.
const {test}=require("node:test");
const assert=require("node:assert/strict");
const path=require("node:path");
let chromium;try{({chromium}=require("playwright"));}catch(_){}
test("V9 panel renderer, Operations selection, PG save/open and FRB reuse",async(t)=>{
 if(!chromium){t.skip("Optional Playwright browser harness unavailable");return;}
 const fs=require("node:fs");
 const executablePath=process.env.CHROMIUM_PATH||chromium.executablePath();
 if(!fs.existsSync(executablePath)){t.skip("Chromium executable unavailable; set CHROMIUM_PATH or install Playwright Chromium");return;}
 const browser=await chromium.launch({executablePath,args:["--no-sandbox"]});
 try{
 const page=await browser.newPage({viewport:{width:1500,height:900}});
 const errors=[];page.on("pageerror",e=>errors.push(e.message));
 await page.setContent('<style>body{height:900px;--bg:#101010;--bg2:#202020;--text:#fff;--border:#444;--acc:#934321}.active{height:850px}</style>');
 await page.evaluate(()=>{
  window.NX={};window.inittab=(id)=>{const e=document.createElement("section");e.id=id;e.className="active";document.body.append(e);return e;};
  const listeners=new Map();
  window.IRIS_EE={on(k,f){if(!listeners.has(k))listeners.set(k,new Set());listeners.get(k).add(f);},off(k,f){listeners.get(k)?.delete(f);},emit(k,v){for(const f of [...(listeners.get(k)||[])])f(v);}};
  window.OBS_LIVE_RTDB={AL:{pid0:{dv_local:true,value:{pv:20.5,sp:22,op:false},units:{pv:"deg C",sp:"deg C",op:"1"},types:{pv:"o",sp:"s",op:"d"}},energy:{dv_local:true,value:1.234567,unit:"EUR"}},groups:{}};
  window.requests=[];window.OBS_IO={request:r=>{requests.push(r);return new Promise(resolve=>{window.confirmIO=()=>{const d=OBS_LIVE_RTDB.AL[r.mid];d.value[r.key]=r.active?r.value:21.25;d.types[r.key]=r.active?"a":"o";IRIS_EE.emit("obs.live.metric",{mid:r.mid});resolve(true);};});}};
  window.OBS_RTDB_CONTEXT={unitFor:(_m,u)=>u||""};
  window.CORE_CONNECTION={primary:()=>({cid:"test",url:"ws://test"}),subscribe:()=>{}};
  window.docs={};NX.chartV10={AL:OBS_LIVE_RTDB.AL,keys:m=>NX.NDD.keys(m),db:{list:async prefix=>Object.keys(docs).filter(k=>k.startsWith(prefix)),get:async id=>{if(!docs[id])throw Error("Document not found: "+id);return structuredClone(docs[id]);},put:async(id,d)=>{docs[id]=structuredClone(d);}}};
  window.require=async()=>{};window.Plotly={Plots:{resize(){}}};window.NX.ChartGen3={};
 });
 async function load(p){await page.addScriptTag({path:path.resolve(__dirname,"..",p)});}
 for(const file of ["tabs/operations.tab.js","tabs/panelgen/ndd.engine.js","tabs/devcon/number.panel.js","ui/rtdb.tree.js","tabs/devcon/rtdb.tree.panel.js","tabs/panelgen/panelgen.tab.js","tabs/frb/frb.v10.js"])await load(file);
 const branch=page.locator("#operations summary").filter({hasText:"pid0"});await branch.click();
 const pv=page.locator("#operations .dc-rtdb-leaf").filter({hasText:"pv:"});
 await pv.locator(".dc-rtdb-series-check").check();
 await pv.locator(".dc-rtdb-value").click();
 assert.equal(await page.locator(".dc-number-card").count(),1);
 // Adding panels must not push the chart upwards or move the first panel.
 const layout=()=>page.evaluate(()=>{
  const rect=s=>document.querySelector(s).getBoundingClientRect();
  const chart=rect(".dc-chart"),numbers=rect(".dc-numbers"),first=rect(".dc-number-card");
  return {chart:chart.height,numbers:numbers.height,top:numbers.top,first:first.top,
          rows:[...document.querySelectorAll(".dc-number-card")].map(e=>e.getBoundingClientRect().top)};
 });
 const initial=await layout();
 assert(Math.abs(initial.numbers/(initial.chart+initial.numbers)-0.4)<0.02);
 assert(Math.abs(initial.first-initial.top)<1);
 await page.evaluate(()=>{
  OBS_NUMBER_PANELS.toggle("pid0","sp");
  OBS_NUMBER_PANELS.toggle("pid0","op");
  OBS_NUMBER_PANELS.toggle("energy","value");
 });
 const expanded=await layout();
 assert.equal(expanded.chart,initial.chart);
 assert.equal(expanded.top,initial.top);
 assert.equal(expanded.first,initial.first);
 assert(expanded.rows.some(y=>y>expanded.top));
 await page.evaluate(()=>{
  OBS_NUMBER_PANELS.toggle("pid0","sp");
  OBS_NUMBER_PANELS.toggle("pid0","op");
  OBS_NUMBER_PANELS.toggle("energy","value");
 });
 assert.equal(await pv.locator(".dc-rtdb-series-check").isChecked(),true);
 assert.equal(await pv.locator(".dc-rtdb-value").getAttribute("aria-pressed"),"true");
 assert.match(await page.locator(".dc-number-card").innerText(),/20\.50.*deg C/s);
 await page.evaluate(()=>{OBS_LIVE_RTDB.AL.pid0.value.pv=21.25;IRIS_EE.emit("obs.live.metric",{mid:"pid0"});});
 assert.match(await page.locator(".dc-number-card").innerText(),/21\.25/);
 await page.locator(".dc-number-card .ndd-controls input").fill("23");
 await page.locator(".dc-number-card").getByRole("button",{name:"Override",exact:true}).click();
 assert.match(await page.locator(".dc-number-card [data-ndd-reading]").innerText(),/21\.25/);
 assert.equal(await page.evaluate(()=>requests[0].value),23);
 await page.evaluate(()=>confirmIO());
 assert.equal(await page.locator(".dc-number-card [data-ndd-reading]").getAttribute("data-type"),"a");
 const release=page.locator(".dc-number-card").getByRole("button",{name:"Release",exact:true});
 await release.waitFor();assert.equal(await page.locator(".dc-number-card .ndd-controls button").count(),1);
 assert(await page.locator(".dc-number-card .ndd-controls input").isDisabled());
 await release.click();assert.equal(await page.evaluate(()=>requests[1].active),false);
 await page.evaluate(()=>confirmIO());
 assert.equal(await page.locator(".dc-number-card [data-ndd-reading]").getAttribute("data-type"),"o");
 await page.locator(".dc-number-card>button").click();
 assert.equal(await page.locator(".dc-number-card").count(),0);
 assert.equal(await pv.locator(".dc-rtdb-series-check").isChecked(),true);
 const sp=page.locator("#operations .dc-rtdb-leaf").filter({hasText:"sp:"});
 await sp.locator(".dc-rtdb-value").click();
 assert(await page.locator(".dc-number-card .ndd-reading-input").isVisible());
 assert.equal(await page.locator(".dc-number-card .ndd-controls input").count(),0);
 await page.locator(".dc-number-card>button").click();

 const pg=page.locator("#panelgen");
 await pg.getByText("Name",{exact:true}).locator("..").locator("input").fill("thermostat");
 await pg.getByText("Title",{exact:true}).locator("..").locator("input").fill("Thermostat");
 await pg.locator(".pg-rtdb summary").filter({hasText:"pid0"}).click();
 await pg.locator(".pg-rtdb").getByRole("checkbox",{name:"Add reading pid0.pv",exact:true}).check();
 await pg.locator(".pg-rtdb").getByRole("checkbox",{name:"Add reading pid0.op",exact:true}).check();
 assert.equal(await pv.locator(".dc-rtdb-series-check").isChecked(),true);
 await pg.locator("fieldset").first().getByLabel("Decimals").selectOption("3");
 assert.match(await pg.locator("fieldset").first().innerText(),/Override available/);
 assert(await pg.locator("[data-preview]").getByRole("button",{name:"Override",exact:true}).isDisabled());
 await pg.getByText("Save panel",{exact:true}).click();
 await page.waitForFunction(()=>!!docs["/frb/ndd/thermostat"]);
 assert.equal(await page.evaluate(()=>docs["/frb/ndd/thermostat"].items.length),2);
 assert.match(await pg.locator("[data-preview]").innerText(),/false/);
 await pg.getByText("New",{exact:true}).click();await pg.locator("[data-list]").selectOption("/frb/ndd/thermostat");await pg.getByText("Open",{exact:true}).click();
 await pg.locator("fieldset").nth(1).waitFor();
 await page.evaluate(()=>document.querySelector("#frb").onactivate());
 await page.waitForFunction(()=>document.querySelector("#frb [data-panels]").options.length===2);
 await page.locator("#frb [data-panels]").selectOption("/frb/ndd/thermostat");
 await page.locator("#frb [data-act=panel]").click();
 await page.locator("#frb .ndd-box").waitFor();
 assert.match(await page.locator("#frb .ndd-box").innerText(),/21\.250/);
 await page.evaluate(()=>{OBS_LIVE_RTDB.AL.pid0.value.op=true;IRIS_EE.emit("obs.live.metric",{mid:"pid0"});});
 assert.match(await page.locator("#frb .ndd-box").innerText(),/true/);
 const op=page.locator("#operations .dc-rtdb-leaf").filter({hasText:"op:"});
 await op.locator(".dc-rtdb-value").click();
 await page.evaluate(()=>{delete OBS_LIVE_RTDB.AL.pid0;IRIS_EE.emit("obs.live.reset");});
 assert.equal(await page.locator(".dc-number-card").count(),0);
 assert.match(await page.locator("#frb .ndd-box").innerText(),/—/);
 assert.deepEqual(errors,[]);
 }finally{await browser.close();}
});
