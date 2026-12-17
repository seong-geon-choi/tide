// 바다타임 날짜별 물때 데이터를 미리 받아 data/바다타임코드_연도.json 으로 저장
// 웹 페이지는 이 파일로 CSV를 만들고 달력을 그린다.
// 해당 연도 12월 31일 데이터가 있는 연도만 저장 (없으면 건너뜀). 이미 받은 파일은 다시 받지 않음
// 받은 데이터로 관측소별 구독용 캘린더 ics/바다타임코드.ics 도 다시 만든다 (모든 연도 포함)
// 실행: node generate-data.js   → 결과를 커밋/푸시하면 GitHub Pages에서 바로 사용 가능

const fs = require('fs');
const path = require('path');
const { stationNames, parseBadatimeMonth, createDetailedTideEvent } = require('./tide-csv');

const FIRST_YEAR = 2026;
const LAST_YEAR = 2035;
const OUT_DIR = path.join(__dirname, 'data');
const ICS_DIR = path.join(__dirname, 'ics');

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

async function fetchMonth(code, year, month) {
    const ym = `${year}-${String(month).padStart(2, '0')}`;
    const res = await fetch(`https://www.badatime.com/${code}/daily/${ym}-01`, {
        headers: { 'User-Agent': 'Mozilla/5.0 (tide-calendar)' }
    });
    if (!res.ok) throw new Error(`바다타임 응답 오류 HTTP ${res.status} (${code} ${ym})`);
    await sleep(300); // 바다타임 서버 부담을 줄이기 위한 간격
    return parseBadatimeMonth(await res.text()).filter(d => d.date.startsWith(ym));
}

async function main() {
    fs.mkdirSync(OUT_DIR, { recursive: true });

    for (const [stationCode, stationName] of Object.entries(stationNames)) {
        const code = stationCode;
        for (let year = FIRST_YEAR; year <= LAST_YEAR; year++) {
            const file = path.join(OUT_DIR, `${stationCode}_${year}.json`);
            if (fs.existsSync(file)) continue;
            const december = await fetchMonth(code, year, 12);
            if (!december.some(d => d.date === `${year}-12-31`)) {
                console.log(`${stationName} ${year}년: 바다타임 데이터 없음 → 이후 연도 건너뜀`);
                break;
            }
            const days = [];
            for (let month = 1; month <= 11; month++) {
                days.push(...await fetchMonth(code, year, month));
            }
            days.push(...december);

            fs.writeFileSync(file, JSON.stringify({ stationCode, year, days }));
            console.log(`${stationName} ${year}년: ${days.length}일 → ${path.relative(__dirname, file)}`);
        }
    }
    writeIcsFiles();
}

// 관측소별 iCalendar 파일. 같은 데이터면 같은 내용이 나오도록(불필요한 커밋 방지) 시각 값은 고정
function writeIcsFiles() {
    fs.mkdirSync(ICS_DIR, { recursive: true });
    const escape = text => text.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
    const compact = date => date.replace(/-/g, '');
    const nextDay = date => {
        const d = new Date(`${date}T00:00:00Z`);
        d.setUTCDate(d.getUTCDate() + 1);
        return d.toISOString().slice(0, 10);
    };

    for (const [stationCode, stationName] of Object.entries(stationNames)) {
        const days = fs.readdirSync(OUT_DIR)
            .filter(name => name.startsWith(`${stationCode}_`))
            .sort()
            .flatMap(name => JSON.parse(fs.readFileSync(path.join(OUT_DIR, name), 'utf8')).days);
        const lines = [
            'BEGIN:VCALENDAR',
            'VERSION:2.0',
            'PRODID:-//tide-calendar//KO',
            'CALSCALE:GREGORIAN',
            'METHOD:PUBLISH',
            `X-WR-CALNAME:물때 · ${escape(stationName)}`,
            'X-WR-TIMEZONE:Asia/Seoul',
            'X-PUBLISHED-TTL:PT12H',
            'REFRESH-INTERVAL;VALUE=DURATION:PT12H'
        ];
        for (const day of days) {
            const event = createDetailedTideEvent(stationName, { ...day, flow: `${day.flow}%` });
            lines.push(
                'BEGIN:VEVENT',
                `UID:${stationCode}-${compact(day.date)}@tide-calendar`,
                'DTSTAMP:20260101T000000Z',
                `DTSTART;VALUE=DATE:${compact(day.date)}`,
                `DTEND;VALUE=DATE:${compact(nextDay(day.date))}`,
                `SUMMARY:${escape(event.subject)}`,
                `DESCRIPTION:${escape(event.description)}`,
                `LOCATION:${escape(event.location)}`,
                'TRANSP:TRANSPARENT',
                'END:VEVENT'
            );
        }
        lines.push('END:VCALENDAR');
        fs.writeFileSync(path.join(ICS_DIR, `${stationCode}.ics`), lines.map(foldLine).join('\r\n') + '\r\n');
    }
    console.log(`구독용 캘린더 ${Object.keys(stationNames).length}개 → ics/`);
}

// iCalendar 규칙: 한 줄은 75바이트 이하, 넘으면 줄바꿈 후 공백으로 이어 쓴다 (한글이 잘리지 않게 글자 단위)
function foldLine(line) {
    const parts = [];
    let current = '', bytes = 0;
    for (const ch of line) {
        const size = Buffer.byteLength(ch);
        if (bytes + size > (parts.length ? 74 : 75)) {
            parts.push(current);
            current = '';
            bytes = 0;
        }
        current += ch;
        bytes += size;
    }
    parts.push(current);
    return parts.join('\r\n ');
}

main().catch(error => {
    console.error(error);
    process.exit(1);
});
