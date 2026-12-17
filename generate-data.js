// 바다타임 날짜별 물때 데이터를 미리 받아 data/바다타임코드_연도.json 으로 저장
// 웹 페이지는 이 파일로 CSV를 만들고 달력을 그린다.
// 해당 연도 12월 31일 데이터가 있는 연도만 저장 (없으면 건너뜀). 이미 받은 파일은 다시 받지 않음
// 실행: node generate-data.js   → 결과를 커밋/푸시하면 GitHub Pages에서 바로 사용 가능

const fs = require('fs');
const path = require('path');
const { stationNames, parseBadatimeMonth } = require('./tide-csv');

const FIRST_YEAR = 2026;
const LAST_YEAR = 2035;
const OUT_DIR = path.join(__dirname, 'data');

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
}

main().catch(error => {
    console.error(error);
    process.exit(1);
});
