// Runs the service on this computer: node dist/service-dev.js [port] [data folder]
import * as fs from 'node:fs';
import * as http from 'node:http';
import * as path from 'node:path';
import { createApp } from './app';
import { localEnv } from './local';

const port = Number(process.argv[2] || process.env.PORT || 8787);
const data = path.resolve(process.argv[3] || process.env.GHAST_SERVICE_DATA || '.ghast-service');
fs.mkdirSync(data, { recursive: true });
const schema = fs.readFileSync(process.env.GHAST_SCHEMA || path.join(__dirname, '..', 'service', 'schema.sql'), 'utf8');
const app = createApp(localEnv(schema, data));

http.createServer(async (req, res) => {
  const chunks: Buffer[] = [];
  for await (const c of req) chunks.push(c as Buffer);
  const body = Buffer.concat(chunks);
  const r = await app(new Request(`http://${req.headers.host}${req.url}`, { method: req.method, headers: req.headers as any, body: req.method === 'GET' || req.method === 'HEAD' ? undefined : body }));
  res.writeHead(r.status, Object.fromEntries(r.headers));
  res.end(Buffer.from(await r.arrayBuffer()));
}).listen(port, () => console.log(`Ghast service on http://localhost:${port} (data in ${data})`));
