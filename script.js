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

    // 관측소 목록 (즐겨찾기 먼저), 보령을 기본 선택으로 설정
    buildStationOptions();
    document.getElementById('station').value = '127';
    buildFavoriteList();

    // 라디오 버튼 이벤트 리스너
    setupRadioListeners();
});

// 즐겨찾기 관측소 — 브라우저(localStorage)에 저장. 처음에는 기존 서해 8곳
const FAVORITES_KEY = 'tideFavoriteStations';
function getFavorites() {
    const saved = JSON.parse(localStorage.getItem(FAVORITES_KEY) || 'null');
    return (saved || ['158', '149', '145', '132', '127', '120', '111', '105']).filter(code => stationNames[code]);
}

// 관측소 풀다운: 즐겨찾기 그룹을 맨 위에, 나머지는 지역별 그룹
function buildStationOptions() {
    const select = document.getElementById('station');
    const selected = select.value;
    const favorites = getFavorites();
    const group = (label, codes) => codes.length === 0 ? '' :
        `<optgroup label="${label}">` + codes.map(code => `<option value="${code}">${stationNames[code]}</option>`).join('') + '</optgroup>';
    const byName = codes => codes.sort((a, b) => stationNames[a].localeCompare(stationNames[b], 'ko'));

    select.innerHTML = group('★ 즐겨찾기', byName([...favorites])) +
        Object.entries(stationRegions).map(([region, stations]) =>
            group(region, byName(Object.keys(stations).filter(code => !favorites.includes(code))))).join('');
    if (selected) select.value = selected;
}

// 즐겨찾기 편집 목록: 지역별 체크박스
function buildFavoriteList() {
    const favorites = getFavorites();
    const list = document.getElementById('favList');
    list.innerHTML = Object.entries(stationRegions).map(([region, stations]) =>
        `<div class="fav-region"><span class="fav-region-name">${region}</span><div class="fav-items">` +
        Object.keys(stations).sort((a, b) => stations[a].localeCompare(stations[b], 'ko')).map(code =>
            `<label><input type="checkbox" value="${code}"${favorites.includes(code) ? ' checked' : ''}> ${stations[code]}</label>`
        ).join('') + '</div></div>').join('');

    list.addEventListener('change', () => {
        const checked = [...list.querySelectorAll('input:checked')].map(input => input.value);
        localStorage.setItem(FAVORITES_KEY, JSON.stringify(checked));
        buildStationOptions();
    });
}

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

// 폼에서 선택값 읽기 (API 방식인데 키가 없으면 오류)
function readFormSelection() {
    const year = document.getElementById('year').value;
    const stationCode = document.getElementById('station').value;
    const method = document.querySelector('input[name="calculation_method"]:checked').value;
    const apiKey = document.getElementById('apiKey').value.trim();

    if (!year || !stationCode) {
        throw new Error('연도와 관측소를 모두 선택해주세요.');
    }
    if (method === 'api' && !apiKey) {
        throw new Error('API 키를 입력해주세요.');
    }
    return { year: Number(year), stationCode, method, apiKey };
}

// 데이터가 준비되지 않았을 때의 안내 문구
function notReadyMessage(method, year, stationCode) {
    return method === 'badatime'
        ? `${year}년 ${stationNames[stationCode]} 물때 데이터가 바다타임에 아직 준비되지 않았습니다.\n국립해양조사원 API 키 입력 방식으로 조회해 보세요.`
        : `${year}년 ${stationNames[stationCode]} 조석예보 데이터가 국립해양조사원 API에 아직 준비되지 않았습니다.`;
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
        const { year, stationCode, method, apiKey } = readFormSelection();

        let csvData;
        if (method === 'manual') {
            const baseTide = parseInt(document.getElementById('baseTide').value);
            csvData = await generateTideCalendarManual(year, stationCode, baseTide, progressText);
        } else {
            const yearData = await loadYearData(method, year, stationCode, apiKey, progressText);
            if (!yearData) {
                loadingDiv.style.display = 'none';
                alert(notReadyMessage(method, year, stationCode));
                return;
            }
            csvData = daysToCSV(stationNames[stationCode], yearData);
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

// 1년치 날짜별 조석 데이터 조회 (바다타임 또는 API)
// → { source, days: [{ date, lunar, tide, flow(%), flowText, highs, lows }] }, 준비되지 않았으면 null
async function loadYearData(method, year, stationCode, apiKey, progressText) {
    return method === 'badatime'
        ? fetchBadatimeYear(year, stationCode, progressText)
        : fetchKhoaYear(year, stationCode, apiKey, progressText);
}

// 날짜별 조석 데이터 → 구글 캘린더 CSV
function daysToCSV(stationName, yearData) {
    const events = yearData.days.map(day => createDetailedTideEvent(stationName, {
        ...day,
        flow: day.flowText,
        source: yearData.source
    }));
    return convertToGoogleCalendarCSV(events);
}

// 미리 받아 둔 바다타임 데이터(data/관측소코드_연도.json). 파일이 없으면(12월 31일 데이터 미준비) null
async function fetchBadatimeYear(year, stationCode, progressText) {
    progressText.textContent = `${year}년 ${stationNames[stationCode]} 바다타임 데이터 확인 중...`;
    const response = await fetch(`data/${stationCode}_${year}.json`, { cache: 'no-cache' });
    if (response.status === 404) {
        return null;
    }
    if (!response.ok) {
        throw new Error(`데이터 파일을 가져오지 못했습니다 (HTTP ${response.status})`);
    }
    const data = await response.json();
    return {
        source: '바다타임 (국립해양조사원 제공)',
        days: data.days.map(day => ({ ...day, flowText: `${day.flow}%` }))
    };
}

// 로컬 중계 서버(server.js) 호출. 서버 없이 열린 페이지(예: GitHub Pages)면 안내 메시지로 실패
async function fetchLocalApi(url) {
    const response = await fetch(url);
    if (!(response.headers.get('Content-Type') || '').includes('application/json')) {
        throw new Error('API 키 입력 방식은 로컬 서버에서만 사용할 수 있습니다.\n' +
                        '터미널에서 node server.js 실행 후 http://localhost:8080 으로 접속하세요.');
    }
    const data = await response.json();
    if (!response.ok) {
        throw new Error(data.error || `HTTP ${response.status}`);
    }
    return data;
}

// 국립해양조사원 조석예보(고,저조) API로 1년치 조회. 12월 31일 데이터가 없으면 null
async function fetchKhoaYear(year, stationCode, apiKey, progressText) {
    const stationName = stationNames[stationCode];
    if (!khoaCodes[stationCode]) {
        throw new Error(`${stationName}은(는) 국립해양조사원 조석예보 지점이 아니어서 API로 조회할 수 없습니다. 바다타임 방식을 사용하세요.`);
    }

    progressText.textContent = `${year}년 12월 31일 데이터 확인 중...`;
    const lastDay = await fetchKhoaDay(apiKey, stationCode, `${year}1231`);
    if (lastDay.length === 0) {
        return null;
    }

    // 하루씩 차례로 조회 (API의 초당 요청 제한 때문에 동시에 보내지 않음)
    const dates = [];
    for (let d = new Date(year, 0, 1); d.getFullYear() === year; d.setDate(d.getDate() + 1)) {
        dates.push(new Date(d));
    }
    const extremes = [];
    for (let i = 0; i < dates.length; i++) {
        progressText.textContent = `${stationName} API 조회 중... ${Math.round(i / dates.length * 100)}%`;
        const dateStr = formatDateForAPI(dates[i]);
        const items = dateStr === `${year}1231` ? lastDay : await fetchKhoaDay(apiKey, stationCode, dateStr);
        items.forEach(item => extremes.push({ dateStr, ...item }));
    }

    // 직전 극치와의 차이(조차) 계산
    extremes.sort((a, b) => (a.dateStr + a.time).localeCompare(b.dateStr + b.time));
    extremes.forEach((e, i) => { e.diff = i > 0 ? e.level - extremes[i - 1].level : null; });
    const maxRange = Math.max(...extremes.map(e => Math.abs(e.diff || 0)));

    const days = dates.map(date => {
        const dateStr = formatDateForAPI(date);
        const dayExtremes = extremes.filter(e => e.dateStr === dateStr);
        const dayRange = Math.max(0, ...dayExtremes.map(e => Math.abs(e.diff || 0)));
        const flow = Math.round(dayRange / maxRange * 100);
        const lunar = getLunarDate(date);
        return {
            date: `${dateStr.slice(0, 4)}-${dateStr.slice(4, 6)}-${dateStr.slice(6)}`,
            tide: getTideNameFromLunarDay(lunar.day, stationRegions['서해'][stationCode] !== undefined),
            lunar: `${lunar.month}.${lunar.day}`,
            flow,
            flowText: `${flow}% (연중 최대 조차 대비, 최대 조차 ${dayRange}cm)`,
            highs: dayExtremes.filter(e => e.isHigh),
            lows: dayExtremes.filter(e => !e.isHigh)
        };
    });

    return { source: '국립해양조사원 조석예보(고,저조) API', days };
}

// 하루치 고조/저조 조회 → [{ time, level, isHigh }]
async function fetchKhoaDay(apiKey, stationCode, dateStr, retry = 0) {
    const params = new URLSearchParams({ key: apiKey, obsCode: khoaCodes[stationCode], date: dateStr });
    const data = await fetchLocalApi(`/api/khoa?${params}`);
    const root = data.response || data;  // 실제 응답은 response 감싸기 없이 header/body가 바로 옴
    const header = root.header;
    if (header && header.resultCode === '03') {
        return []; // 데이터 없음
    }
    if (!header || header.resultCode !== '00') {
        const authHeader = data.OpenAPI_ServiceResponse && data.OpenAPI_ServiceResponse.cmmMsgHeader;
        const message = authHeader ? (authHeader.returnAuthMsg || authHeader.errMsg)
            : header ? header.resultMsg : JSON.stringify(data).slice(0, 200);
        // 초당 요청 제한에 걸리면 잠시 쉬었다가 다시 요청 (최대 5번)
        if (/초당|PER_SECOND/.test(message) && retry < 5) {
            await new Promise(resolve => setTimeout(resolve, 1000 * (retry + 1)));
            return fetchKhoaDay(apiKey, stationCode, dateStr, retry + 1);
        }
        throw new Error(`API 오류: ${message}`);
    }
    let items = root.body.items ? root.body.items.item : [];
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

// 음력 일자로 물때 계산 (바다타임 표기와 동일)
// 서해: 1물~13물, 조금, 무시 / 남해·동해·제주: 1물~14물, 조금 (서해보다 하루 늦게 셈)
function getTideNameFromLunarDay(lunarDay, isWestSea) {
    if (!isWestSea) {
        const n = (lunarDay + 7) % 15;
        return n === 0 ? '조금' : `${n}물`;
    }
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
    const fishingInfo = getFishingInfo(tideInfo.number);
    return {
        subject: `${stationName} ${tideInfo.name}`,
        date: formatDateForCSV(date),
        description: `물때: ${tideInfo.name}\n` +
                   `조류 강도: ${tideInfo.strength}\n` +
                   `특징: ${tideInfo.description}\n` +
                   `어업정보: ${fishingInfo}`,
        location: `${stationName} 관측소`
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

function getDaysInYear(year) {
    const isLeapYear = (year % 4 === 0 && year % 100 !== 0) || (year % 400 === 0);
    return isLeapYear ? 366 : 365;
}

function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}
