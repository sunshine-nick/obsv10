# OBS V10

DB-only qualification of CORE V10 FFDB. Run `node hiloader.js` (port 8083), open http://localhost:8083, select Janus V10 and enter its WS endpoint, then Connect. Hermes V9 mode uses legacy list and direct JSON writes. No automatic document or RTDB history requests. Refresh index and reload document are explicit. Cache is per server and shared across applets. The FFDB transport derives from cCNotes; target protocol is selected explicitly instead of inferred from the hosting origin.
