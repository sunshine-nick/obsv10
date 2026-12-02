# OBS V10

DB-only qualification of CORE V10 FFDB.

Open `index.html` directly from the local filesystem. No HTTP loader or Node.js is required. Select Janus V10 and enter its WebSocket endpoint, then Connect. Hermes V9 mode uses legacy list and direct JSON writes.

No automatic document or RTDB history requests. Refresh index and reload document are explicit. Cache is per server and shared across applets. The FFDB transport derives from cCNotes but is maintained in canonical Janus CORE V10, with no runtime dependency on cCNotes. Target protocol is selected explicitly.
