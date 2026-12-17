// 바다타임 데이터로 구글 캘린더용 물때 CSV를 미리 생성해 csv/ 폴더에 저장
// 해당 연도 12월 31일 데이터가 있는 연도만 생성 (없으면 건너뜀)
// 실행: node generate-csv.js   → 결과를 커밋/푸시하면 GitHub Pages에서 바로 내려받을 수 있음

const fs = require('fs');
const path = require('path');
const { stationNames, badatimeCodes, parseBadatimeMonth, createDetailedTideEvent, convertToGoogleCalendarCSV } = require('./tide-csv');

const FIRST_YEAR = 2026;
const LAST_YEAR = 2035;
const OUT_DIR = path.join(__dirname, 'csv');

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
        const code = badatimeCodes[stationCode];
        for (let year = FIRST_YEAR; year <= LAST_YEAR; year++) {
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

            const events = days.map(day => createDetailedTideEvent(stationName, {
                date: day.date,
                tide: day.tide,
                lunar: day.lunar,
                flow: `${day.flow}%`,
                highs: day.highs,
                lows: day.lows,
                source: '바다타임 (국립해양조사원 제공)'
            }));
            const file = path.join(OUT_DIR, `${stationCode}_${year}.csv`);
            fs.writeFileSync(file, convertToGoogleCalendarCSV(events));
            console.log(`${stationName} ${year}년: ${events.length}일 → ${path.relative(__dirname, file)}`);
        }
    }
}

main().catch(error => {
    console.error(error);
    process.exit(1);
});
