// 물때 캘린더 로컬 서버
// - 정적 파일(index.html, script.js, tide-csv.js, calendar.js, style.css, data/*.json) 제공
// - /api/khoa : 국립해양조사원 조석예보(고,저조) API 중계 (브라우저 CORS 회피)
// 실행: node server.js  →  http://localhost:8080

const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 8080;
const ROOT = __dirname;
const STATIC_FILES = ['index.html', 'script.js', 'tide-csv.js', 'calendar.js', 'style.css'];
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8' };

async function handleKhoa(params) {
    const key = params.get('key');
    const obsCode = params.get('obsCode');
    const date = params.get('date'); // yyyyMMdd
    if (!key || !obsCode || !/^\d{8}$/.test(date || '')) {
        return { status: 400, body: { error: 'key, obsCode, date(yyyyMMdd) 파라미터가 필요합니다.' } };
    }
    // 서비스키는 이미 인코딩된 키/디코딩된 키 모두 허용되도록 그대로 붙인다
    const url = 'https://apis.data.go.kr/1192136/tideFcstHghLw/GetTideFcstHghLwApiService'
        + `?serviceKey=${key.includes('%') ? key : encodeURIComponent(key)}`
        + `&obsCode=${encodeURIComponent(obsCode)}&reqDate=${date}&type=json&pageNo=1&numOfRows=10`;
    const res = await fetch(url);
    const text = await res.text();
    try {
        return { status: 200, body: JSON.parse(text) };
    } catch {
        return { status: 502, body: { error: `API 응답을 해석할 수 없습니다: ${text.slice(0, 200)}` } };
    }
}

http.createServer(async (req, res) => {
    const url = new URL(req.url, `http://${req.headers.host}`);
    try {
        if (url.pathname === '/api/khoa') {
            const { status, body } = await handleKhoa(url.searchParams);
            res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
            return res.end(JSON.stringify(body));
        }
        const name = url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
        const file = path.join(ROOT, name);
        const allowed = STATIC_FILES.includes(name) || /^data\/DT_\d{4}_\d{4}\.json$/.test(name);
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
