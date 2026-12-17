// 물때 공용 모듈 — 브라우저(index.html)와 Node(generate-data.js)가 함께 사용

// 관측소 목록 — 바다타임 메인 화면의 지역별 물때 관측소 (키: 바다타임 지역 코드)
const stationRegions = {
    '서해': { 163: '강화외포', 442: '경인항', 120: '군산외항', 139: '굴업도', 145: '대산(삼길포)', 173: '대연평도',
        177: '대청도', 141: '덕적도진리', 508: '땅끝항', 116: '말도항', 105: '목포', 127: '보령', 178: '백령도',
        175: '백사장항', 88: '서거차항', 123: '서천마량', 110: '안마도', 157: '안산탄도', 132: '안흥신진도',
        124: '어청도', 111: '영광', 159: '영종도', 151: '영흥도', 100: '우수영항', 112: '위도', 158: '인천',
        121: '장항', 84: '진도수품', 231: '태안', 149: '평택', 91: '흑산도' },
    '남해': { 5: '가덕도', 51: '거문도', 395: '거제외포', 9: '고현항', 220: '고흥발포', 48: '나로도항', 219: '녹동',
        282: '달천도', 62: '마량항', 8: '마산', 36: '미조항', 1: '부산', 233: '부산신항', 31: '삼천포',
        234: '소매물도', 222: '순천만', 41: '여수', 60: '완도', 6: '진해', 25: '통영', 241: '해운대' },
    '동해': { 496: '강릉', 201: '독도', 196: '동해항', 195: '묵호', 197: '삼척', 192: '속초', 199: '울릉도저동',
        214: '울산', 194: '주문진', 208: '포항', 449: '호산항', 203: '후포' },
    '제주': { 73: '모슬포', 238: '서건도', 72: '서귀포', 71: '성산포', 221: '이어도', 67: '제주항', 316: '중문',
        66: '추자도', 314: '표선항', 77: '한림항' }
};
const stationNames = Object.assign({}, ...Object.values(stationRegions));

// 바다타임 관측소 → 국립해양조사원 조석예보 지점 코드 (이름·위치가 같은 곳만, 없으면 API 조회 불가)
const khoaCodes = {
    442: 'DT_0058', 120: 'DT_0018', 139: 'DT_0038', 145: 'DT_0017', 173: 'DT_0060', 177: 'DT_0036',
    141: 'DT_0065', 105: 'DT_0007', 127: 'DT_0025', 178: 'DT_0059', 88: 'DT_0094', 123: 'DT_0051',
    157: 'DT_0008', 132: 'DT_0067', 124: 'DT_0037', 111: 'DT_0003', 151: 'DT_0043', 112: 'DT_0068',
    158: 'DT_0001', 121: 'DT_0024', 84: 'DT_0028', 231: 'DT_0050', 149: 'DT_0002', 91: 'DT_0035',
    5: 'DT_0063', 51: 'DT_0031', 220: 'DT_0026', 8: 'DT_0062', 1: 'DT_0005', 233: 'DT_0056',
    31: 'DT_0061', 41: 'DT_0016', 60: 'DT_0027', 6: 'DT_0054', 25: 'DT_0014',
    196: 'DT_0057', 195: 'DT_0006', 192: 'DT_0012', 199: 'DT_0013', 214: 'DT_0020', 208: 'DT_0091', 203: 'DT_0011',
    73: 'DT_0023', 72: 'DT_0010', 71: 'DT_0022', 67: 'DT_0004', 66: 'DT_0021'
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
        description: `물때: ${info.tide} (음력 ${info.lunar})\n` +
                   `물흐름: ${info.flow}\n` +
                   `만조 ▲: ${info.highs.map(formatExtreme).join(' / ') || '없음'}\n` +
                   `간조 ▼: ${info.lows.map(formatExtreme).join(' / ') || '없음'}`,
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
    module.exports = { stationNames, parseBadatimeMonth };
}
