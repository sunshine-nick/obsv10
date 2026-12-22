const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const path=require('node:path');
const url="ws://192.168.16.150:8081/";
let packet,records=[];
const root={cid:"000001",type:"HERMES",name:"Blackbody",ip:"192.168.16.150",access_port:8081};
const first={name:"d0",type:"DRYAD",mac:"02:00:00:00:00:01",enabled:true};
const second={name:"d1",type:"DRYAD",mac:"02:00:00:00:00:02",enabled:true};
const live={...first,cid:"000002",ip:"192.168.16.155",access_ip:"192.168.16.155",access_port:8081,health:"present",phase:"active",expected:true};
const sandbox=vm.createContext({URL,console,performance,
 NEXUS_WIRE:{createREGAssembler:()=>m=>m},
 NEXUS_LL:{createLiveList:()=>({clear(){records=[];},get:cid=>records.find(r=>r.cid===cid),snapshot:()=>records,seed:r=>{records=records.filter(x=>x.cid!==r.cid);records.push(r);},tick(){}})},
 OBS_WS:{subscribe:f=>packet=f,state:()=>({state:"connected",url}),send:()=>true}});
vm.runInContext(fs.readFileSync(path.join(__dirname,"../core/connection.browser.js"),"utf8"),sandbox);
const conn=sandbox.CORE_CONNECTION;conn.configure({on(){},every(){},emit(){}});
packet({kind:"state",state:"connecting",url});
const send=(event,data)=>packet({kind:"message",message:{event,data}});
send("server.identity",root);
send("inventory.entry",first);send("inventory.entry",second);
assert.equal(conn.expected().length,2);
send("ll.entry",{...live,phase:"release_pending"});
assert.equal(conn.servers().filter(x=>x.type==="DRYAD").length,0);
send("ll.entry",live);
assert.equal(conn.servers().find(x=>x.type==="DRYAD").url,"ws://192.168.16.155:8081/ws");
assert.equal(conn.servers().find(x=>x.type==="DRYAD").mode,"dryad");
send("ll.entry",{id:"source:websocket:websocket:000002",cid:"000002",name:"000002",type:"JANUS",relationship:"direct",transport:"websocket",admission:"negotiated",health:"present"});
assert.equal(conn.rows().filter(x=>x.cid==="000002").length,1);
assert.equal(conn.servers().find(x=>x.cid==="000002").mode,"dryad");
send("ll.entry",{...live,expected:false});
assert.equal(conn.servers().filter(x=>x.type==="DRYAD").length,0);
console.log("PASS named inventory and active Dryad diagnostic endpoint");
