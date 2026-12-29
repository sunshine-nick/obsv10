// Operations panels are transient, independently selected from the RTDB values.
(function(){
"use strict";
const host=devcon.querySelector(".dc-numbers"),center=devcon.querySelector(".dc-center"),PG=NX.NDD,items=new Map();
const id=(mid,key)=>JSON.stringify([mid,key]);
function layout(){host.hidden=!items.size;center.classList.toggle("has-numbers",!!items.size);}
function close(mid,key){
 const k=id(mid,key),entry=items.get(k);if(!entry)return;
 entry.inst.destroy();entry.card.remove();items.delete(k);layout();IRIS_EE.emit("obs.panel.selection",{mid,key});
}
function toggle(mid,key){
 if(items.has(id(mid,key))){close(mid,key);return;}
 const value=PG.reading(mid,key);if(!Number.isFinite(value)&&typeof value!=="boolean")return;
 const card=document.createElement("div"),element=document.createElement("div"),button=document.createElement("button");
 card.className="dc-number-card";button.type="button";button.textContent="×";button.title="Close "+PG.label(mid,key);button.setAttribute("aria-label",button.title);
 const edit=document.createElement("input");edit.type="checkbox";edit.className="dc-edit-toggle";
 edit.title="Show editing controls";edit.setAttribute("aria-label","Show editing controls for "+PG.label(mid,key));
 card.append(element,button,edit);host.append(card);layout();host.hidden=false;
 const inst=PG.create({element,descriptor:PG.defaultPanel(mid,key),onEdit:OBS_IO.request,showControls:()=>edit.checked});
 edit.onchange=()=>inst.refresh(mid);
 items.set(id(mid,key),{mid,key,inst,card});layout();button.onclick=()=>close(mid,key);IRIS_EE.emit("obs.panel.selection",{mid,key});
}
globalThis.OBS_NUMBER_PANELS=Object.freeze({toggle,has:(mid,key)=>items.has(id(mid,key))});
IRIS_EE.on("obs.live.reset",()=>{for(const entry of [...items.values()])close(entry.mid,entry.key);});
})();

