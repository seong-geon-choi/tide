// 물때 캘린더 로컬 서버
// - 정적 파일(index.html, script.js, style.css) 제공
// - /api/badatime : 바다타임 월별 물때 페이지를 읽어 JSON으로 변환
// - /api/khoa     : 국립해양조사원 조석예보(고,저조) API 중계 (브라우저 CORS 회피)
// 실행: node server.js  →  http://localhost:8080

const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 8080;
const ROOT = __dirname;
const STATIC_FILES = ['index.html', 'script.js', 'style.css'];
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' };

// 바다타임 월별 페이지 파싱 → [{ date, lunar, tide, flow, highs:[{time,level,diff}], lows:[...] }]
function parseBadatimeMonth(html) {
    const days = [];
    const rows = html.split('class="day-row"').slice(1);
    for (const row of rows) {
        const dateMatch = row.match(/\/graph\/(\d{4})-(\d{1,2})-(\d{1,2})"/);
        if (!dateMatch) continue;
        const [, y, m, d] = dateMatch;
        const cell = (cls) => {
            const i = row.indexOf(`class="${cls}"`);
            return i < 0 ? '' : row.slice(i, row.indexOf('</td>', i));
        };
        const extremes = (cls) => [...cell(cls).replace(/&nbsp;/g, ' ')
            .matchAll(/<b>\s*(\d{2}:\d{2})\s*\(\s*(-?\d+)\s*\)\s*<\/b>.*?([+-]\d+)/gs)]
            .map(x => ({ time: x[1], level: Number(x[2]), diff: Number(x[3]) }));
        const lunar = (row.match(/day-cell[\s\S]*?<span[^>]*>([\d.]+)<\/span>/) || [])[1] || '';
        const tide = ((cell('tide').match(/<b>([^<]*)<\/b>/) || [])[1] || '').replace(/\s+/g, '');
        const flow = Number((cell('pc-flow').match(/data-value="(\d+)"/) || [])[1]);
        days.push({
            date: `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`,
            lunar, tide, flow,
            highs: extremes('manjo'),
            lows: extremes('ganjo')
        });
    }
    return days;
}

async function handleBadatime(params) {
    const code = params.get('code');
    const month = params.get('month'); // YYYY-MM
    if (!/^\d+$/.test(code || '') || !/^\d{4}-\d{2}$/.test(month || '')) {
        return { status: 400, body: { error: 'code, month(YYYY-MM) 파라미터가 필요합니다.' } };
    }
    const res = await fetch(`https://www.badatime.com/${code}/daily/${month}-01`, {
        headers: { 'User-Agent': 'Mozilla/5.0 (tide-calendar)' }
    });
    if (!res.ok) return { status: 502, body: { error: `바다타임 응답 오류 HTTP ${res.status}` } };
    const html = await res.text();
    const days = parseBadatimeMonth(html).filter(d => d.date.startsWith(month));
    return { status: 200, body: { ready: days.length > 0, days } };
}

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
        if (url.pathname === '/api/badatime' || url.pathname === '/api/khoa') {
            const handler = url.pathname === '/api/badatime' ? handleBadatime : handleKhoa;
            const { status, body } = await handler(url.searchParams);
            res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
            return res.end(JSON.stringify(body));
        }
        const name = url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
        if (!STATIC_FILES.includes(name)) {
            res.writeHead(404);
            return res.end('Not found');
        }
        res.writeHead(200, { 'Content-Type': MIME[path.extname(name)] });
        fs.createReadStream(path.join(ROOT, name)).pipe(res);
    } catch (error) {
        res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ error: error.message }));
    }
}).listen(PORT, () => console.log(`물때 캘린더 서버: http://localhost:${PORT}`));
