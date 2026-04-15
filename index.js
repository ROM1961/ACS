const http = require('http');
require('dotenv').config();

const PORT = process.env.PORT || 3000;

const server = http.createServer((req, res) => {
 if (req.url === '/') {
 res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
 res.end('Node.js app is running');
 return;
 }

 res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
 res.end('Not found');
});

server.listen(PORT, () => {
 console.log(`Server läuft auf Port ${PORT}`);
});