const test=require("node:test"),assert=require("node:assert/strict"),vm=require("node:vm"),fs=require("node:fs"),path=require("node:path");
const read=p=>fs.readFileSync(path.join(__dirname,"..",p),"utf8"),plain=v=>JSON.parse(JSON.stringify(v));
function setup(withConnection=false){
 const AL={energycost0:{dv_local:true,mid:"energycost0",value:{price:0.24,rate:0.4,today:2.5,complete:false},units:{price:"EUR/kWh",rate:"EUR/h",today:"EUR",complete:"1"}},
  forecast:{dv_local:true,value:0.3,unit:"EUR/kWh"},temp:{dv_local:true,value:{a:22},units:{a:"deg C"}}};
 let primary=null,stored=new Map(),connectionListeners=[],changeListeners=[],emitted=[];
 const context={window:{},OBS_LIVE_RTDB:{AL},IRIS_EE:{emit:n=>emitted.push(n)},console,document:{documentElement:{}},getComputedStyle:()=>({getPropertyValue:()=>14})};
 if(withConnection){
   context.CORE_CONNECTION={primary:()=>primary,subscribe:fn=>connectionListeners.push(fn)};
   context.OBS_WS={};
   context.CORE_FFDB={subscribeChanges:fn=>changeListeners.push(fn),open:(url)=>({get:async id=>{if(!stored.has(url))throw Error("Document not found: "+id);return plain(stored.get(url));},put:async(id,doc)=>stored.set(url,plain(doc))})};
 }
 vm.createContext(context);
 vm.runInContext(read("tabs/chartgen3/chartgen3.v10.js"),context);vm.runInContext(read("tabs/chartgen3/default-chart.js"),context);
 const NX=context.window.NX;NX.ChartGen3={composeDescriptor:v=>v};
 return {NX,AL,stored,emitted,connect(t){primary=t;connectionListeners.forEach(f=>f());},change(t){changeListeners.forEach(f=>f(t));}};
}
test("property exceptions are resolved first, allowing fixed shared axes without converting units",()=>{
 const {NX,AL}=setup();
 const chart=NX.defaultChart(["price","rate","today","complete"].map(key=>({mid:"energycost0",key})).concat({mid:"forecast",key:"value"}));
 assert.deepEqual(plain(chart.series.map(s=>s.y)),["y","y","y","y2","y3"]);
 assert.deepEqual(plain(chart.layout.yaxis.range),[0,10]);
 assert.equal(chart.layout.yaxis.autorange,false);
 assert.equal(chart.layout.yaxis.title.text,"EUR/kWh · EUR/h · EUR");
 assert.match(chart.series[0].plotly.hovertemplate,/EUR\/kWh/);
 assert.equal(chart.series[3].plotly.type,"bar");
 assert.deepEqual(plain(chart.layout.yaxis3.range),[-0.25,1.5]);
 assert.equal(AL.energycost0.units.price,"EUR/kWh");
 assert.equal(NX.chartV10.axisDefaults("temp","a").autoRange,true);
});
test("policy loads from primary FFDB, saves validated edits and resets between servers",async()=>{
 const s=setup(true),api=s.NX.axisPolicy,id=api.id;
 const a={cid:"A",type:"HERMES",url:"ws://a/"},b={cid:"B",type:"HERMES",url:"ws://b/"};
 const doc={_id:id,units:[{group:"EUR",autoRange:false,min:-1,max:20,dtick:2}],exceptions:[{property:"energycost0.price",group:"EUR"}]};
 s.stored.set(a.url,doc);s.connect(a);await api.load();
 assert.equal(s.NX.chartV10.axisDefaults("energycost0","price").max,20);
 assert.equal(s.NX.chartV10.axisDefaults("energycost0","rate").group,"EUR/h");
 const updated=plain(doc);updated.units[0].max=30;await api.save(updated);
 assert.equal(s.stored.get(a.url).units[0].max,30);
 assert.equal(s.NX.chartV10.axisDefaults("energycost0","price").max,30);
 assert.ok(s.emitted.includes("obs.chart.policy"));
 assert.throws(()=>api.validate({...updated,exceptions:[...updated.exceptions,...updated.exceptions]}),/duplicate/);
 assert.throws(()=>api.validate({...updated,units:[{group:"EUR",autoRange:false,min:10,max:0}]}),/range/);
 s.connect(b);await api.load();assert.equal(s.NX.chartV10.axisDefaults("energycost0","price").max,10);
 s.connect(null);await api.load();assert.equal(s.NX.chartV10.axisDefaults("energycost0","price").max,10);
});
