// OBS V10 startup: DB qualification only.
(async()=>{try{await require("./core/ffdb-transport.browser.js");await require("./core/ffdb-client.browser.js");await require("./ui/tree.browser.js");await require("./tabs/db.tab.js");}catch(e){document.getElementById("tabcontent").textContent=String(e);console.error(e);}})();
