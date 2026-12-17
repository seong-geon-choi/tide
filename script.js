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

    // 관측소 목록 (즐겨찾기 먼저). 기본 선택은 즐겨찾기 첫 번째, 없으면 목록 맨 위 관측소
    setupStationPicker();
    buildStationMenu();
    selectStation(getFavorites()[0] || document.querySelector('#stationList .station-option').dataset.code);

    // 라디오 버튼 이벤트 리스너
    setupRadioListeners();
});

// 즐겨찾기 관측소 — 브라우저(localStorage)에 저장. 처음에는 기존 서해 8곳
const FAVORITES_KEY = 'tideFavoriteStations';
function getFavorites() {
    const saved = JSON.parse(localStorage.getItem(FAVORITES_KEY) || 'null');
    return (saved || ['158', '149', '145', '132', '127', '120', '111', '105']).filter(code => stationNames[code]);
}

// 관측소 선택 목록: 각 관측소 앞 체크박스로 즐겨찾기를 켜고 끈다.
// 즐겨찾기는 맨 위 '★ 즐겨찾기' 묶음에 저장된 순서대로(손잡이를 끌어 순서 변경),
// 나머지는 지역별 묶음에 이름순으로 표시
function buildStationMenu() {
    const favorites = getFavorites();
    const selected = document.getElementById('station').value;
    const query = document.getElementById('stationFilter').value.replace(/\s/g, '');
    const matches = code => stationNames[code].includes(query);
    const byName = codes => codes.sort((a, b) => stationNames[a].localeCompare(stationNames[b], 'ko'));
    // 검색 중에는 일부만 보이므로 순서 변경 손잡이를 숨긴다
    const group = (label, codes, draggable) => (codes = codes.filter(matches)).length === 0 ? '' :
        `<div class="station-group">${label}</div>` + codes.map(code =>
            `<div class="station-option${code === selected ? ' selected' : ''}${draggable ? ' favorite' : ''}" data-code="${code}">` +
            `<input type="checkbox" title="즐겨찾기"${favorites.includes(code) ? ' checked' : ''}>` +
            `<span>${stationNames[code]}</span>` +
            (draggable && !query ? '<span class="drag-handle" title="끌어서 순서 변경"></span>' : '') + `</div>`).join('');

    document.getElementById('stationList').innerHTML = (group('★ 즐겨찾기', favorites, true) +
        Object.entries(stationRegions).map(([region, stations]) =>
            group(region, byName(Object.keys(stations).filter(code => !favorites.includes(code))))).join('')) ||
        '<div class="station-empty">일치하는 관측소가 없습니다</div>';
}

function selectStation(code) {
    document.getElementById('station').value = code;
    document.getElementById('stationButtonText').textContent = stationNames[code];
    buildStationMenu();
    // 구글 캘린더 구독 링크 (webcal 주소를 cid로 넘기면 '캘린더 추가' 화면이 열림)
    const webcal = icsUrl(code).replace(/^https?:/, 'webcal:');
    document.getElementById('subscribeLink').href = `https://calendar.google.com/calendar/r?cid=${encodeURIComponent(webcal)}`;
}

function icsUrl(code) {
    return new URL(`ics/${code}.ics`, location.href).href;
}

function setupStationPicker() {
    const button = document.getElementById('stationButton');
    const menu = document.getElementById('stationMenu');
    const filter = document.getElementById('stationFilter');
    const setOpen = open => {
        menu.classList.toggle('hidden', !open);
        button.setAttribute('aria-expanded', open);
        if (open) {
            filter.value = '';
            buildStationMenu();
            menu.querySelector('.selected')?.scrollIntoView({ block: 'nearest' });
            filter.focus();
        }
    };
    const choose = code => {
        selectStation(code);
        setOpen(false);
        document.getElementById('station').dispatchEvent(new Event('change'));  // 달력 다시 그리기
    };

    // 입력한 글자가 이름에 들어간 관측소만 보여 주고, Enter는 첫 번째 결과 선택
    filter.addEventListener('input', () => {
        buildStationMenu();
        menu.scrollTop = 0;
    });
    filter.addEventListener('keydown', e => {
        if (e.key !== 'Enter') return;
        e.preventDefault();
        const first = menu.querySelector('.station-option');
        if (first) choose(first.dataset.code);
    });

    button.addEventListener('click', () => setOpen(menu.classList.contains('hidden')));
    setupFavoriteDrag();
    menu.addEventListener('click', e => {
        const option = e.target.closest('.station-option');
        if (!option || e.target.closest('.drag-handle')) return;
        if (e.target.matches('input[type="checkbox"]')) {
            // 체크하면 즐겨찾기에 추가(맨 위로), 해제하면 빼서 원래 지역 묶음으로
            const favorites = getFavorites().filter(code => code !== option.dataset.code);
            if (e.target.checked) favorites.push(option.dataset.code);
            localStorage.setItem(FAVORITES_KEY, JSON.stringify(favorites));
            e.stopPropagation();  // 목록을 다시 그려도 바깥 클릭으로 보고 닫지 않도록
            buildStationMenu();
            return;
        }
        choose(option.dataset.code);
    });
    document.addEventListener('click', e => {
        if (!e.target.closest('#stationPicker')) setOpen(false);
    });
    document.addEventListener('keydown', e => {
        if (e.key === 'Escape') setOpen(false);
    });
}

// 즐겨찾기 손잡이를 끌어 순서를 바꾸고, 놓으면 그 순서를 저장 (마우스·터치 공통)
function setupFavoriteDrag() {
    const list = document.getElementById('stationList');
    let dragging = null;
    list.addEventListener('pointerdown', e => {
        if (!e.target.closest('.drag-handle')) return;
        e.preventDefault();
        dragging = e.target.closest('.station-option');
        dragging.classList.add('dragging');
    });
    document.addEventListener('pointermove', e => {
        if (!dragging) return;
        const over = document.elementFromPoint(e.clientX, e.clientY)?.closest('.station-option.favorite');
        if (!over || over === dragging) return;
        const rect = over.getBoundingClientRect();
        list.insertBefore(dragging, e.clientY < rect.top + rect.height / 2 ? over : over.nextSibling);
    });
    const drop = () => {
        if (!dragging) return;
        dragging.classList.remove('dragging');
        dragging = null;
        const order = [...list.querySelectorAll('.station-option.favorite')].map(option => option.dataset.code);
        localStorage.setItem(FAVORITES_KEY, JSON.stringify(order));
    };
    document.addEventListener('pointerup', drop);
    document.addEventListener('pointercancel', drop);
}

// 애플·아웃룩 등에서 'URL로 구독'할 때 쓸 주소 복사
document.getElementById('copyIcsLink').addEventListener('click', async e => {
    const url = icsUrl(document.getElementById('station').value);
    try {
        await navigator.clipboard.writeText(url);
        e.target.textContent = '주소를 복사했습니다';
    } catch {
        prompt('아래 주소를 복사하세요', url);
    }
    setTimeout(() => { e.target.textContent = '다른 캘린더 앱용 주소 복사'; }, 2000);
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
    document.getElementById('manual_input').classList.toggle('hidden', selectedMethod !== 'manual');
}

// 폼에서 선택값 읽기
function readFormSelection() {
    const year = document.getElementById('year').value;
    const stationCode = document.getElementById('station').value;
    const method = document.querySelector('input[name="calculation_method"]:checked').value;

    if (!year || !stationCode) {
        throw new Error('연도와 관측소를 모두 선택해주세요.');
    }
    return { year: Number(year), stationCode, method };
}

// 데이터가 준비되지 않았을 때의 안내 문구
function notReadyMessage(year, stationCode) {
    return `${year}년 ${stationNames[stationCode]} 물때 데이터가 바다타임에 아직 준비되지 않았습니다.`;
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
        const { year, stationCode, method } = readFormSelection();

        let csvData;
        if (method === 'manual') {
            const baseTide = parseInt(document.getElementById('baseTide').value);
            csvData = await generateTideCalendarManual(year, stationCode, baseTide, progressText);
        } else {
            const yearData = await loadYearData(year, stationCode, progressText);
            if (!yearData) {
                loadingDiv.style.display = 'none';
                alert(notReadyMessage(year, stationCode));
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

// 1년치 날짜별 조석 데이터 조회 (미리 받아 둔 바다타임 데이터)
// → { source, days: [{ date, lunar, tide, flow(%), flowText, highs, lows }] }, 준비되지 않았으면 null
async function loadYearData(year, stationCode, progressText) {
    return fetchBadatimeYear(year, stationCode, progressText);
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
function getDaysInYear(year) {
    const isLeapYear = (year % 4 === 0 && year % 100 !== 0) || (year % 400 === 0);
    return isLeapYear ? 366 : 365;
}

function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}
