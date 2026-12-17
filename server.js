// 물때 캘린더 로컬 서버
// - 정적 파일(index.html, script.js, tide-csv.js, calendar.js, style.css, data/*.json, ics/*.ics) 제공
// 실행: node server.js  →  http://localhost:8080

const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 8080;
const ROOT = __dirname;
const STATIC_FILES = ['index.html', 'script.js', 'tide-csv.js', 'calendar.js', 'style.css'];
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.ics': 'text/calendar; charset=utf-8' };

http.createServer((req, res) => {
    const url = new URL(req.url, `http://${req.headers.host}`);
    try {
        const name = url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
        const file = path.join(ROOT, name);
        const allowed = STATIC_FILES.includes(name) || /^data\/\d+_\d{4}\.json$/.test(name) || /^ics\/\d+\.ics$/.test(name);
        if (!allowed || !fs.existsSync(file)) {
            res.writeHead(404);
            return res.end('Not found');
        }
        res.writeHead(200, { 'Content-Type': MIME[path.extname(name)] });
        fs.createReadStream(file).pipe(res);
    } catch (error) {
        res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ error: error.message }));
    }
}).listen(PORT, () => console.log(`물때 캘린더 서버: http://localhost:${PORT}`));
