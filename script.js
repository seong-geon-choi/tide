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
    // 연도 옵션 생성 (현재 기준 이전 3년, 이후 10년)
    const currentYear = new Date().getFullYear();
    const yearSelect = document.getElementById('year');
    
    for (let year = currentYear - 3; year <= currentYear + 10; year++) {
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
    if (selectedMethod === 'api') {
        document.getElementById('api_input').classList.remove('hidden');
        document.getElementById('manual_input').classList.add('hidden');
    } else {
        document.getElementById('api_input').classList.add('hidden');
        document.getElementById('manual_input').classList.remove('hidden');
    }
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
        if (method === 'api') {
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

// API 방식으로 물때 캘린더 생성
async function generateTideCalendarWithAPI(year, stationCode, apiKey, progressText) {
    progressText.textContent = `${stationNames[stationCode]} 관측소 API 데이터 조회 중...`;
    
    // 1월 1일 기준 물때 API로 조회
    const baseDate = new Date(year, 0, 1);
    let baseTideNumber;
    
    try {
        baseTideNumber = await fetchTideNumberFromAPI(apiKey, stationCode, baseDate);
    } catch (error) {
        throw new Error('API 조회 실패: ' + error.message);
    }
    
    return generateCalendarFromBase(year, stationCode, baseTideNumber, progressText, true);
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

// API에서 물때 번호 조회
async function fetchTideNumberFromAPI(apiKey, stationCode, date) {
    const dateStr = formatDateForAPI(date);
    const apiUrl = `http://www.khoa.go.kr/api/oceangrid/tidePredLLWS/search.do`;
    const params = new URLSearchParams({
        ServiceKey: apiKey,
        ObsCode: stationCode,
        PredDate: dateStr,
        ResultType: 'json'
    });

    try {
        const response = await fetch(`${apiUrl}?${params}`, {
            method: 'GET',
            mode: 'cors',
        });

        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }

        const data = await response.json();
        
        if (data.result && data.result.data && data.result.data.length > 0) {
            // 조석 데이터에서 물때 추정
            return estimateTideNumberFromAPI(data.result.data, date);
        } else {
            throw new Error('API 응답 데이터가 없습니다.');
        }
        
    } catch (error) {
        throw new Error('API 호출 실패: ' + error.message);
    }
}

// API 데이터에서 물때 번호 추정
function estimateTideNumberFromAPI(tideData, date) {
    // 간단한 추정 로직 (실제로는 더 복잡한 계산 필요)
    const levels = tideData.map(item => parseFloat(item.tph_level || item.level || 0));
    const maxLevel = Math.max(...levels);
    const minLevel = Math.min(...levels);
    const tideRange = maxLevel - minLevel;
    
    // 조차 기준으로 물때 추정 (간소화된 버전)
    if (tideRange > 500) return 8; // 사리
    if (tideRange < 200) return 15; // 조금
    return Math.round(1 + (tideRange / 600) * 14); // 중간값들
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