// 관측소 정보
const stationNames = {
    'DT_0001': '인천',
    'DT_0004': '평택', 
    'DT_0005': '대산',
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

const FIRST_YEAR = 2026;
const LAST_YEAR = 2035;

// 물때 정보
const tideNames = {
    1: "한물 (1물)",
    2: "두물 (2물)", 
    3: "세물 (3물)",
    4: "네물 (4물)",
    5: "다섯물 (5물)",
    6: "여섯물 (6물)",
    7: "일곱물 (7물)",
    8: "여덟물 (8물)",
    9: "아홉물 (9물)",
    10: "열물 (10물)",
    11: "열한물 (11물)",
    12: "열두물 (12물)",
    13: "열세물 (13물)",
    14: "열네물 (14물)",
    15: "열다섯물 (15물)"
};

// 물때별 특성
const tideStrength = {
    1: { strength: "약함", description: "조류가 매우 약한 날" },
    2: { strength: "약함", description: "조류가 약한 날" },
    3: { strength: "약함", description: "조류가 약간 약한 날" },
    4: { strength: "보통", description: "조류가 보통인 날" },
    5: { strength: "보통", description: "조류가 보통인 날" },
    6: { strength: "강함", description: "조류가 강해지기 시작하는 날" },
    7: { strength: "강함", description: "조류가 강한 날" },
    8: { strength: "매우강함", description: "조류가 가장 강한 날 (사리)" },
    9: { strength: "강함", description: "조류가 강한 날" },
    10: { strength: "강함", description: "조류가 강해서 물이 잘 빠지는 날" },
    11: { strength: "보통", description: "조류가 보통인 날" },
    12: { strength: "보통", description: "조류가 보통인 날" },
    13: { strength: "약함", description: "조류가 약간 약한 날" },
    14: { strength: "약함", description: "조류가 약한 날" },
    15: { strength: "매우약함", description: "조류가 가장 약한 날 (조금)" }
};

// 페이지 로드 시 초기화
document.addEventListener('DOMContentLoaded', function() {
    // 연도 옵션 생성 (2026년 ~ 2035년)
    const currentYear = new Date().getFullYear();
    const yearSelect = document.getElementById('year');

    for (let year = FIRST_YEAR; year <= LAST_YEAR; year++) {
        const option = document.createElement('option');
        option.value = year;
        option.textContent = `${year}년`;
        if (year === currentYear) {
            option.selected = true;
        }
        yearSelect.appendChild(option);
    }

    // 보령을 기본 선택으로 설정
    document.getElementById('station').value = 'DT_0007';

    // 라디오 버튼 이벤트 리스너
    setupRadioListeners();
});

// 라디오 버튼 및 UI 이벤트 설정
function setupRadioListeners() {
    const radioItems = document.querySelectorAll('.radio-item');
    const radioInputs = document.querySelectorAll('input[name="calculation_method"]');

    radioItems.forEach(item => {
        item.addEventListener('click', function() {
            const radio = this.querySelector('input[type="radio"]');
            radio.checked = true;
            updateRadioSelection();
        });
    });

    radioInputs.forEach(radio => {
        radio.addEventListener('change', updateRadioSelection);
    });
}

// 라디오 선택 상태 업데이트
function updateRadioSelection() {
    const selectedMethod = document.querySelector('input[name="calculation_method"]:checked').value;
    
    // 모든 라디오 아이템의 선택 상태 업데이트
    document.querySelectorAll('.radio-item').forEach(item => {
        const method = item.dataset.method;
        if (method === selectedMethod) {
            item.classList.add('selected');
        } else {
            item.classList.remove('selected');
        }
    });

    // 조건부 입력창 표시/숨김
    document.getElementById('api_input').classList.toggle('hidden', selectedMethod !== 'api');
    document.getElementById('manual_input').classList.toggle('hidden', selectedMethod !== 'manual');
}

// 폼 제출 이벤트 처리
document.getElementById('tideForm').addEventListener('submit', async function(e) {
    e.preventDefault();
    
    const loadingDiv = document.getElementById('loading');
    const resultDiv = document.getElementById('result');
    const generateBtn = document.getElementById('generateBtn');
    const progressText = document.getElementById('progressText');
    
    resultDiv.style.display = 'none';
    loadingDiv.style.display = 'block';
    generateBtn.disabled = true;

    try {
        const year = document.getElementById('year').value;
        const stationCode = document.getElementById('station').value;
        const method = document.querySelector('input[name="calculation_method"]:checked').value;

        if (!year || !stationCode) {
            throw new Error('연도와 관측소를 모두 선택해주세요.');
        }

        let csvData;
        if (method === 'badatime') {
            csvData = await generateTideCalendarFromBadatime(year, stationCode, progressText);
            if (!csvData) {
                loadingDiv.style.display = 'none';
                alert(`${year}년 ${stationNames[stationCode]} 물때 데이터가 바다타임에 아직 준비되지 않았습니다.\n` +
                      '국립해양조사원 API 키 입력 방식으로 조회해 보세요.');
                return;
            }
        } else if (method === 'api') {
            const apiKey = document.getElementById('apiKey').value.trim();
            if (!apiKey) {
                throw new Error('API 키를 입력해주세요.');
            }
            csvData = await generateTideCalendarWithAPI(year, stationCode, apiKey, progressText);
        } else {
            const baseTide = parseInt(document.getElementById('baseTide').value);
            csvData = await generateTideCalendarManual(year, stationCode, baseTide, progressText);
        }
        
        const blob = new Blob([csvData], { type: 'text/csv;charset=utf-8;' });
        const link = document.getElementById('downloadLink');
        link.href = URL.createObjectURL(blob);
        link.download = `${stationNames[stationCode]}_물때표_${year}.csv`;
        
        loadingDiv.style.display = 'none';
        resultDiv.style.display = 'block';
        
    } catch (error) {
        console.error('Error:', error);
        loadingDiv.style.display = 'none';
        alert('오류가 발생했습니다: ' + error.message);
    } finally {
        generateBtn.disabled = false;
    }
});

// 바다타임 데이터로 물때 캘린더 생성 (해당 연도 12월 31일 데이터가 없으면 null)
async function generateTideCalendarFromBadatime(year, stationCode, progressText) {
    const stationName = stationNames[stationCode];
    const code = badatimeCodes[stationCode];

    progressText.textContent = `${year}년 12월 31일 데이터 확인 중...`;
    const december = await fetchBadatimeMonth(code, `${year}-12`);
    if (!december.some(day => day.date === `${year}-12-31`)) {
        return null;
    }

    const days = [];
    for (let month = 1; month <= 11; month++) {
        progressText.textContent = `${stationName} 바다타임 ${month}월 데이터 조회 중...`;
        days.push(...await fetchBadatimeMonth(code, `${year}-${String(month).padStart(2, '0')}`));
        await sleep(300); // 바다타임 서버 부담을 줄이기 위한 간격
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

    progressText.textContent = 'CSV 파일 생성 중...';
    return convertToGoogleCalendarCSV(events);
}

// 로컬 중계 서버(server.js) 호출. 서버 없이 열린 페이지(예: GitHub Pages)면 안내 메시지로 실패
async function fetchLocalApi(url) {
    const response = await fetch(url);
    if (!(response.headers.get('Content-Type') || '').includes('application/json')) {
        throw new Error('바다타임·API 방식은 로컬 서버에서만 사용할 수 있습니다.\n' +
                        '터미널에서 node server.js 실행 후 http://localhost:8080 으로 접속하세요.');
    }
    const data = await response.json();
    if (!response.ok) {
        throw new Error(data.error || `HTTP ${response.status}`);
    }
    return data;
}

async function fetchBadatimeMonth(code, month) {
    const data = await fetchLocalApi(`/api/badatime?code=${code}&month=${month}`);
    return data.days;
}

// 국립해양조사원 조석예보(고,저조) API로 물때 캘린더 생성
async function generateTideCalendarWithAPI(year, stationCode, apiKey, progressText) {
    const stationName = stationNames[stationCode];

    progressText.textContent = `${year}년 12월 31일 데이터 확인 중...`;
    const lastDay = await fetchKhoaDay(apiKey, stationCode, `${year}1231`);
    if (lastDay.length === 0) {
        throw new Error(`${year}년 ${stationName} 조석예보 데이터가 국립해양조사원 API에 아직 준비되지 않았습니다.`);
    }

    // 하루씩 조회 (동시에 5건씩)
    const dates = [];
    for (let d = new Date(year, 0, 1); d.getFullYear() === Number(year); d.setDate(d.getDate() + 1)) {
        dates.push(new Date(d));
    }
    const extremes = [];
    for (let i = 0; i < dates.length; i += 5) {
        progressText.textContent = `${stationName} API 조회 중... ${Math.round(i / dates.length * 100)}%`;
        const batch = dates.slice(i, i + 5).map(d => formatDateForAPI(d));
        const results = await Promise.all(batch.map(ds => ds === `${year}1231` ? lastDay : fetchKhoaDay(apiKey, stationCode, ds)));
        results.forEach((items, k) => items.forEach(item => extremes.push({ dateStr: batch[k], ...item })));
    }

    // 직전 극치와의 차이(조차) 계산
    extremes.sort((a, b) => (a.dateStr + a.time).localeCompare(b.dateStr + b.time));
    extremes.forEach((e, i) => { e.diff = i > 0 ? e.level - extremes[i - 1].level : null; });
    const maxRange = Math.max(...extremes.map(e => Math.abs(e.diff || 0)));

    const events = dates.map(date => {
        const dateStr = formatDateForAPI(date);
        const dayExtremes = extremes.filter(e => e.dateStr === dateStr);
        const dayRange = Math.max(0, ...dayExtremes.map(e => Math.abs(e.diff || 0)));
        const lunar = getLunarDate(date);
        return createDetailedTideEvent(stationName, {
            date: `${dateStr.slice(0, 4)}-${dateStr.slice(4, 6)}-${dateStr.slice(6)}`,
            tide: getTideNameFromLunarDay(lunar.day),
            lunar: `${lunar.month}.${lunar.day}`,
            flow: `${Math.round(dayRange / maxRange * 100)}% (연중 최대 조차 대비, 최대 조차 ${dayRange}cm)`,
            highs: dayExtremes.filter(e => e.isHigh),
            lows: dayExtremes.filter(e => !e.isHigh),
            source: '국립해양조사원 조석예보(고,저조) API'
        });
    });

    progressText.textContent = 'CSV 파일 생성 중...';
    return convertToGoogleCalendarCSV(events);
}

// 하루치 고조/저조 조회 → [{ time, level, isHigh }]
async function fetchKhoaDay(apiKey, stationCode, dateStr) {
    const params = new URLSearchParams({ key: apiKey, obsCode: stationCode, date: dateStr });
    const data = await fetchLocalApi(`/api/khoa?${params}`);
    if (data.OpenAPI_ServiceResponse) {
        const header = data.OpenAPI_ServiceResponse.cmmMsgHeader;
        throw new Error(`API 오류: ${header.returnAuthMsg || header.errMsg}`);
    }
    const header = data.response && data.response.header;
    if (header && header.resultCode === '03') {
        return []; // 데이터 없음
    }
    if (!header || header.resultCode !== '00') {
        throw new Error(`API 오류: ${header ? header.resultMsg : JSON.stringify(data).slice(0, 200)}`);
    }
    let items = data.response.body.items ? data.response.body.items.item : [];
    items = Array.isArray(items) ? items : (items ? [items] : []);
    return items.map(item => ({
        time: String(item.predcDt).match(/(\d{2}):(\d{2})/)[0],
        level: Math.round(Number(item.predcTdlvVl)),
        isHigh: Number(item.extrSe) === 1 || Number(item.extrSe) === 3
    }));
}

// 양력 → 음력 (월, 일)
const lunarFormatter = new Intl.DateTimeFormat('ko-KR-u-ca-chinese', {
    timeZone: 'Asia/Seoul', month: 'numeric', day: 'numeric'
});
function getLunarDate(date) {
    const noon = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12);
    const parts = lunarFormatter.formatToParts(noon);
    return {
        month: parseInt(parts.find(p => p.type === 'month').value),
        day: parseInt(parts.find(p => p.type === 'day').value)
    };
}

// 음력 일자로 서해 물때 계산 (바다타임 표기와 동일: 1물~13물, 조금, 무시)
function getTideNameFromLunarDay(lunarDay) {
    const n = (lunarDay + 6) % 15;
    if (n === 0) return '무시';
    if (n === 14) return '조금';
    return `${n}물`;
}

// 수동 방식으로 물때 캘린더 생성
async function generateTideCalendarManual(year, stationCode, baseTideNumber, progressText) {
    progressText.textContent = `${stationNames[stationCode]} 관측소 물때 계산 중...`;
    return generateCalendarFromBase(year, stationCode, baseTideNumber, progressText, false);
}

// 기준 물때로부터 연간 캘린더 생성
async function generateCalendarFromBase(year, stationCode, baseTideNumber, progressText, isAPIData) {
    const stationName = stationNames[stationCode];
    const allTideEvents = [];
    
    const startDate = new Date(year, 0, 1);
    const endDate = new Date(year, 11, 31);
    const currentDate = new Date(startDate);
    
    let dayCount = 0;
    const totalDays = getDaysInYear(year);
    
    while (currentDate <= endDate) {
        // 기준일로부터 경과일 계산
        const diffDays = Math.floor((currentDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24));
        
        // 15일 주기로 물때 계산
        const currentTideNumber = ((baseTideNumber - 1 + diffDays) % 15) + 1;
        
        const tideInfo = {
            number: currentTideNumber,
            name: tideNames[currentTideNumber],
            strength: tideStrength[currentTideNumber].strength,
            description: tideStrength[currentTideNumber].description,
            isAPIData: isAPIData
        };
        
        const tideEvent = createTideInfoEvent(currentDate, stationName, tideInfo);
        allTideEvents.push(tideEvent);
        
        // 진행률 업데이트
        if (dayCount % 30 === 0) {
            const progress = Math.round((dayCount / totalDays) * 100);
            progressText.textContent = `${stationName} 관측소: ${progress}% 완료`;
            await sleep(10);
        }
        
        currentDate.setDate(currentDate.getDate() + 1);
        dayCount++;
    }
    
    progressText.textContent = 'CSV 파일 생성 중...';
    await sleep(100);
    
    return convertToGoogleCalendarCSV(allTideEvents);
}

// 물때 이벤트 생성
function createTideInfoEvent(date, stationName, tideInfo) {
    const eventDate = new Date(date);
    eventDate.setHours(9, 0, 0, 0);
    
    const endDate = new Date(eventDate);
    endDate.setHours(23, 59, 0, 0);
    
    const fishingInfo = getFishingInfo(tideInfo.number);
    const dataSource = tideInfo.isAPIData ? 'API 조회 데이터' : '수동 선택 기준';
    
    return {
        subject: `${stationName} ${tideInfo.name}`,
        startDate: formatDateForCSV(eventDate),
        startTime: formatTimeForCSV(eventDate),
        endDate: formatDateForCSV(endDate),
        endTime: formatTimeForCSV(endDate),
        description: `${stationName} 관측소 물때 정보\n` +
                   `물때: ${tideInfo.name}\n` +
                   `조류 강도: ${tideInfo.strength}\n` +
                   `특징: ${tideInfo.description}\n` +
                   `어업정보: ${fishingInfo}\n` +
                   `데이터 출처: ${dataSource}`,
        location: `${stationName} 관측소`
    };
}

// 만조/간조 상세 물때 이벤트 생성
// info: { date: 'YYYY-MM-DD', tide, lunar, flow, highs: [{time, level, diff}], lows: [...], source }
function createDetailedTideEvent(stationName, info) {
    const [y, m, d] = info.date.split('-').map(Number);
    const eventDate = new Date(y, m - 1, d, 9, 0);
    const endDate = new Date(y, m - 1, d, 23, 59);
    const formatExtreme = e => `${e.time} (${e.level}cm${e.diff == null ? '' : `, ${e.diff > 0 ? '+' : ''}${e.diff}`})`;

    return {
        subject: `${stationName} ${info.tide}`,
        startDate: formatDateForCSV(eventDate),
        startTime: formatTimeForCSV(eventDate),
        endDate: formatDateForCSV(endDate),
        endTime: formatTimeForCSV(endDate),
        description: `${stationName} 물때 정보\n` +
                   `물때: ${info.tide} (음력 ${info.lunar})\n` +
                   `물흐름: ${info.flow}\n` +
                   `만조 ▲: ${info.highs.map(formatExtreme).join(' / ') || '없음'}\n` +
                   `간조 ▼: ${info.lows.map(formatExtreme).join(' / ') || '없음'}\n` +
                   `데이터 출처: ${info.source}`,
        location: `${stationName}`
    };
}

// 물때별 어업 정보
function getFishingInfo(tideNumber) {
    const fishingGuide = {
        1: "조류가 약해 낚시하기 좋은 날. 감성돔, 볼락 낚시 적기",
        2: "조류가 약해 초보자도 낚시하기 좋은 날",
        3: "물때가 좋아 각종 어종 낚시에 적합",
        4: "보통 물때, 갯바위 낚시 적기",
        5: "보통 물때, 선상낚시 좋은 날",
        6: "물이 잘 돌아 고기 활동이 활발한 날",
        7: "조류가 강해 큰 고기를 노릴 수 있는 날",
        8: "사리 물때, 조류가 가장 강한 날. 대물 낚시 적기",
        9: "조류가 강해 참돔, 농어 낚시 좋은 날",
        10: "물이 잘 빠져 갯벌 체험 좋은 날",
        11: "보통 물때, 방파제 낚시 적기",
        12: "보통 물때, 가족 낚시에 좋은 날",
        13: "조류가 약해져 안전한 낚시 가능",
        14: "조류가 약해 초보 낚시꾼에게 적합",
        15: "조금 물때, 조류가 가장 약한 날. 갯벌 채취 적기"
    };
    
    return fishingGuide[tideNumber] || "물때 정보를 확인하세요";
}

// 유틸리티 함수들
function formatDateForAPI(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}${month}${day}`;
}

function formatDateForCSV(date) {
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const year = date.getFullYear();
    return `${month}/${day}/${year}`;
}

function formatTimeForCSV(date) {
    const hours = date.getHours();
    const minutes = String(date.getMinutes()).padStart(2, '0');
    const ampm = hours >= 12 ? 'PM' : 'AM';
    const hour12 = hours % 12 || 12;
    return `${hour12}:${minutes} ${ampm}`;
}

function getDaysInYear(year) {
    const isLeapYear = (year % 4 === 0 && year % 100 !== 0) || (year % 400 === 0);
    return isLeapYear ? 366 : 365;
}

function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

function escapeCSV(text) {
    if (!text) return '';
    return text.toString().replace(/"/g, '""');
}

// CSV 변환 함수
function convertToGoogleCalendarCSV(events) {
    const headers = [
        'Subject',
        'Start Date',
        'Start Time', 
        'End Date',
        'End Time',
        'Description',
        'Location'
    ];
    
    let csvContent = '\uFEFF'; // UTF-8 BOM
    csvContent += headers.join(',') + '\n';
    
    // 날짜순 정렬
    events.sort((a, b) => {
        const dateA = new Date(a.startDate + ' ' + a.startTime);
        const dateB = new Date(b.startDate + ' ' + b.startTime);
        return dateA - dateB;
    });
    
    // CSV 행 생성
    events.forEach(event => {
        const row = [
            `"${escapeCSV(event.subject)}"`,
            `"${event.startDate}"`,
            `"${event.startTime}"`,
            `"${event.endDate}"`,
            `"${event.endTime}"`,
            `"${escapeCSV(event.description)}"`,
            `"${escapeCSV(event.location)}"`
        ];
        csvContent += row.join(',') + '\n';
    });
    
    return csvContent;
}