// 물때 공용 모듈 — 브라우저(index.html)와 Node(generate-data.js)가 함께 사용

// 관측소 정보
const stationNames = {
    'DT_0001': '인천',
    'DT_0004': '평택', 
    'DT_0005': '대산(삼길포)',
    'DT_0006': '안흥',
    'DT_0007': '보령',
    'DT_0008': '군산',
    'DT_0014': '영광',
    'DT_0016': '목포'
};

// 관측소 코드 → 바다타임 지역 코드
const badatimeCodes = {
    'DT_0001': 158, // 인천
    'DT_0004': 149, // 평택
    'DT_0005': 145, // 대산
    'DT_0006': 132, // 안흥신진도
    'DT_0007': 127, // 보령
    'DT_0008': 120, // 군산외항
    'DT_0014': 111, // 영광
    'DT_0016': 105  // 목포
};

// 만조/간조 상세 물때 이벤트 생성
// info: { date: 'YYYY-MM-DD', tide, lunar, flow, highs: [{time, level, diff}], lows: [...], source }
function createDetailedTideEvent(stationName, info) {
    const [y, m, d] = info.date.split('-').map(Number);
    const eventDate = new Date(y, m - 1, d);
    const formatExtreme = e => `${e.time} (${e.level}cm${e.diff == null ? '' : `, ${e.diff > 0 ? '+' : ''}${e.diff}`})`;

    return {
        subject: `${stationName} ${info.tide}`,
        date: formatDateForCSV(eventDate),
        description: `${stationName} 물때 정보\n` +
                   `물때: ${info.tide} (음력 ${info.lunar})\n` +
                   `물흐름: ${info.flow}\n` +
                   `만조 ▲: ${info.highs.map(formatExtreme).join(' / ') || '없음'}\n` +
                   `간조 ▼: ${info.lows.map(formatExtreme).join(' / ') || '없음'}\n` +
                   `데이터 출처: ${info.source}`,
        location: `${stationName}`
    };
}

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

function formatDateForCSV(date) {
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const year = date.getFullYear();
    return `${month}/${day}/${year}`;
}

function escapeCSV(text) {
    if (!text) return '';
    return text.toString().replace(/"/g, '""');
}

// CSV 변환 함수 (모든 일정을 종일 일정으로 등록)
function convertToGoogleCalendarCSV(events) {
    const headers = [
        'Subject',
        'Start Date',
        'End Date',
        'All Day Event',
        'Description',
        'Location'
    ];
    
    let csvContent = '\uFEFF'; // UTF-8 BOM
    csvContent += headers.join(',') + '\n';
    
    // 날짜순 정렬
    events.sort((a, b) => new Date(a.date) - new Date(b.date));
    
    // CSV 행 생성
    events.forEach(event => {
        const row = [
            `"${escapeCSV(event.subject)}"`,
            `"${event.date}"`,
            `"${event.date}"`,
            '"True"',
            `"${escapeCSV(event.description)}"`,
            `"${escapeCSV(event.location)}"`
        ];
        csvContent += row.join(',') + '\n';
    });
    
    return csvContent;
}

if (typeof module !== 'undefined') {
    module.exports = { stationNames, badatimeCodes, parseBadatimeMonth };
}
