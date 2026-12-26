import http from 'node:http';
import { PORT, HOST, SITE_URL } from './lib/config.js';
import { listener } from './lib/app.js';
const server = http.createServer({ maxHeaderSize: 16 * 1024 }, listener);
server.headersTimeout = 15e3; server.requestTimeout = 60e3; server.keepAliveTimeout = 5e3; server.maxConnections = 500;
server.listen(PORT, HOST, () => console.log(`JOFA is at ${SITE_URL}`));
