// 물때 달력 보기 — 날짜 칸 배경에 하루(0~24시) 조위 변화를 사인 곡선으로 그린다
// 만조/간조 사이는 코사인 보간: h(t) = h1 + (h2 - h1) * (1 - cos(π·(t - t1)/(t2 - t1))) / 2

const calendarState = {
    stationCode: null,
    year: null, month: null,  // month: 1~12
    years: {}                 // 연도 → loadYearData 결과
};

// 달력은 항상 바다타임 데이터로 그린다. 관측소·연도를 바꾸면 바로 다시 그림
function openCalendar(stationCode, year, month) {
    if (stationCode !== calendarState.stationCode) {
        Object.assign(calendarState, { stationCode, years: {} });
    }
    return showMonth(year, month);
}

// 연도의 첫 화면: 올해면 이번 달, 아니면 1월
function startMonth(year) {
    const today = new Date();
    return today.getFullYear() === year ? today.getMonth() + 1 : 1;
}

// 관측소를 바꾸면 보던 달 그대로, 연도를 바꾸면 그 연도의 첫 화면
document.getElementById('station').addEventListener('change', e => {
    const year = calendarState.year || Number(document.getElementById('year').value);
    openCalendar(e.target.value, year, calendarState.month || startMonth(year));
});
document.getElementById('year').addEventListener('change', e => {
    const year = Number(e.target.value);
    if (year) openCalendar(document.getElementById('station').value, year, startMonth(year));
});

document.getElementById('calPrev').addEventListener('click', () => moveMonth(-1));
document.getElementById('calNext').addEventListener('click', () => moveMonth(1));

// 모바일: 달력을 좌우로 스와이프하면 월 이동 (버튼이 비활성화된 경우는 무시)
let swipeStart = null;
const calGridEl = document.getElementById('calGrid');
calGridEl.addEventListener('touchstart', e => {
    swipeStart = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null;
}, { passive: true });
calGridEl.addEventListener('touchend', e => {
    if (!swipeStart) return;
    const dx = e.changedTouches[0].clientX - swipeStart.x;
    const dy = e.changedTouches[0].clientY - swipeStart.y;
    swipeStart = null;
    if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    document.getElementById(dx < 0 ? 'calNext' : 'calPrev').click();
});

function moveMonth(delta) {
    const index = calendarState.year * 12 + (calendarState.month - 1) + delta;
    showMonth(Math.floor(index / 12), index % 12 + 1);
}

// 해당 월을 표시 (필요하면 그 해 데이터를 불러옴). 표시하면 true
async function showMonth(year, month) {
    if (year < FIRST_YEAR || year > LAST_YEAR) return false;

    if (!calendarState.years[year]) {
        const loadingDiv = document.getElementById('loading');
        const buttons = [document.getElementById('calPrev'), document.getElementById('calNext')];
        loadingDiv.style.display = 'block';
        buttons.forEach(b => { b.disabled = true; });
        try {
            const { stationCode } = calendarState;
            const yearData = await loadYearData(year, stationCode, document.getElementById('progressText'));
            if (!yearData) {
                alert(notReadyMessage(year, stationCode));
                return false;
            }
            calendarState.years[year] = yearData;
        } catch (error) {
            console.error('Error:', error);
            alert('오류가 발생했습니다: ' + error.message);
            return false;
        } finally {
            loadingDiv.style.display = 'none';
            buttons.forEach(b => { b.disabled = false; });
            updateNavButtons();
        }
    }

    calendarState.year = year;
    calendarState.month = month;
    renderCalendar();
    // 새로고침해도 보던 달력을 다시 열 수 있게 주소 #에 저장
    history.replaceState(null, '', `#badatime/${calendarState.stationCode}/${year}-${String(month).padStart(2, '0')}`);
    return true;
}

// 처음 열 때 달력 표시. 주소에 #badatime/관측소/연-월 이 있으면 그 달력을 다시 연다
document.addEventListener('DOMContentLoaded', () => {
    const match = location.hash.match(/^#badatime\/(\d+)\/(\d{4})-(\d{2})$/);
    if (match) {
        const [, stationCode, yearText, monthText] = match;
        const year = Number(yearText), month = Number(monthText);
        if (stationNames[stationCode] && year >= FIRST_YEAR && year <= LAST_YEAR && month >= 1 && month <= 12) {
            selectStation(stationCode);
            document.getElementById('year').value = year;
            openCalendar(stationCode, year, month);
            return;
        }
    }
    const year = Number(document.getElementById('year').value);
    if (year) openCalendar(document.getElementById('station').value, year, startMonth(year));
});

function updateNavButtons() {
    const { year, month } = calendarState;
    document.getElementById('calPrev').disabled = year === FIRST_YEAR && month === 1;
    document.getElementById('calNext').disabled = year === LAST_YEAR && month === 12;
}

function renderCalendar() {
    const { year, month, stationCode } = calendarState;
    const yearData = calendarState.years[year];
    const daysByDate = new Map(yearData.days.map(day => [day.date, day]));
    const extremes = collectExtremes();
    const levels = yearData.days.flatMap(day => [...day.highs, ...day.lows].map(e => e.level));
    const range = { min: Math.min(...levels), max: Math.max(...levels) };
    const todayStr = toDateStr(new Date());

    document.getElementById('calTitle').textContent = `${stationNames[stationCode]} · ${year}년 ${month}월`;
    updateNavButtons();

    hideDayPopover();
    const grid = document.getElementById('calGrid');
    grid.innerHTML = ['일', '월', '화', '수', '목', '금', '토']
        .map(w => `<div class="cal-weekday">${w}</div>`).join('');

    const firstWeekday = new Date(year, month - 1, 1).getDay();
    const lastDate = new Date(year, month, 0).getDate();
    for (let i = 0; i < firstWeekday; i++) {
        grid.insertAdjacentHTML('beforeend', '<div class="cal-day empty"></div>');
    }
    for (let d = 1; d <= lastDate; d++) {
        const dateStr = toDateStr(new Date(year, month - 1, d));
        const day = daysByDate.get(dateStr);
        const weekday = (firstWeekday + d - 1) % 7;
        const classes = ['cal-day', weekday === 0 ? 'sun' : weekday === 6 ? 'sat' : '', dateStr === todayStr ? 'today' : ''];
        grid.insertAdjacentHTML('beforeend', `
            <div class="${classes.join(' ').trim()}" title="${escapeHtml(dayTooltip(day))}"${day ? ` data-date="${dateStr}"` : ''}>
                ${day ? waveSvg(dateStr, extremes, range) : ''}
                <div class="cal-top"><span class="cal-date">${d}</span><span class="cal-tide">${day ? day.tide : ''}</span></div>
                ${day ? `<div class="cal-flow" title="물흐름 ${day.flow}%"><span class="cal-flow-bar"><i style="width:${Math.min(100, Math.max(0, day.flow))}%"></i></span><span class="cal-flow-text">${day.flow}%</span></div>` : ''}
                ${day ? sortedExtremes(day).map(e =>
                    `<div class="cal-ext ${e.isHigh ? 'high' : 'low'}">${e.isHigh ? '▲' : '▼'}${e.time} <b>${e.level}</b>${formatDiff(e) ? ` <span class="cal-diff">${formatDiff(e)}</span>` : ''}</div>`).join('') : ''}
            </div>`);
    }
    for (let i = (firstWeekday + lastDate) % 7; i > 0 && i < 7; i++) {
        grid.insertAdjacentHTML('beforeend', '<div class="cal-day empty"></div>');
    }

    document.getElementById('calendar').classList.remove('hidden');
}

// 불러온 모든 연도의 만조/간조를 시간순으로 (연도 경계에서도 곡선이 이어지도록)
function collectExtremes() {
    return Object.values(calendarState.years)
        .flatMap(yearData => yearData.days.flatMap(day => sortedExtremes(day).map(e => ({
            t: toMinutes(day.date, e.time),
            level: e.level
        }))))
        .sort((a, b) => a.t - b.t);
}

// 하루치 조위 곡선 SVG (가로 0~1440분, 세로 0~100)
function waveSvg(dateStr, extremes, range) {
    const start = toMinutes(dateStr, '00:00');
    const span = Math.max(1, range.max - range.min);
    const points = [];
    let i = 0;
    for (let m = 0; m <= 1440; m += 10) {
        const t = start + m;
        while (i < extremes.length - 2 && extremes[i + 1].t <= t) i++;
        const y = 95 - (levelAt(extremes, i, t) - range.min) / span * 85;
        points.push(`${m},${y.toFixed(1)}`);
    }
    const line = `M${points.join(' L')}`;
    return `<svg class="cal-wave" viewBox="0 0 1440 100" preserveAspectRatio="none" aria-hidden="true">
        <path class="area" d="${line} L1440,100 L0,100 Z"/>
        <path class="line" d="${line}"/>
    </svg>`;
}

// extremes[i] ~ extremes[i+1] 구간에서 시각 t의 조위 (범위 밖이면 가장 가까운 극치 높이)
function levelAt(extremes, i, t) {
    const a = extremes[i], b = extremes[i + 1];
    if (!b || t <= a.t) return a.level;
    if (t >= b.t) return b.level;
    const ratio = (t - a.t) / (b.t - a.t);
    return a.level + (b.level - a.level) * (1 - Math.cos(Math.PI * ratio)) / 2;
}

function sortedExtremes(day) {
    return [
        ...day.highs.map(e => ({ ...e, isHigh: true })),
        ...day.lows.map(e => ({ ...e, isHigh: false }))
    ].sort((a, b) => a.time.localeCompare(b.time));
}

// 직전 만조·간조와의 고저차 (바다타임 값, 예: +373 / -400)
function formatDiff(e) {
    return e.diff == null ? '' : `${e.diff > 0 ? '+' : ''}${e.diff}`;
}

// 휴대폰: 날짜 칸을 누르면 상세 팝업을 띄우고, 팝업 밖 아무 곳이나 누르면 닫는다
const isMobile = window.matchMedia('(max-width: 600px)');
document.addEventListener('click', e => {
    if (e.target.closest('#dayPopover')) return;
    const cell = isMobile.matches && e.target.closest('#calGrid .cal-day[data-date]');
    if (cell && !cell.classList.contains('active')) showDayPopover(cell);
    else hideDayPopover();
});
window.addEventListener('resize', () => hideDayPopover());

function showDayPopover(cell) {
    const dateStr = cell.dataset.date;
    const day = calendarState.years[Number(dateStr.slice(0, 4))].days.find(d => d.date === dateStr);
    const [, m, d] = dateStr.split('-').map(Number);
    const weekday = '일월화수목금토'[new Date(dateStr + 'T00:00').getDay()];
    const popover = document.getElementById('dayPopover');
    popover.innerHTML = `
        <div class="pop-head"><b>${m}월 ${d}일 (${weekday})</b><span class="cal-tide">${day.tide}</span></div>
        <div class="pop-sub">음력 ${day.lunar}</div>
        <div class="pop-flow"><span>물흐름</span><span class="cal-flow-bar"><i style="width:${Math.min(100, Math.max(0, day.flow))}%"></i></span><span>${day.flow}%</span></div>
        ${sortedExtremes(day).map(e => `<div class="pop-ext ${e.isHigh ? 'high' : 'low'}">` +
            `<span>${e.isHigh ? '▲ 만조' : '▼ 간조'}</span><span>${e.time}</span><b>${e.level}cm</b><span class="cal-diff">${formatDiff(e)}</span></div>`).join('')}`;
    popover.classList.remove('hidden');
    document.querySelectorAll('.cal-day.active').forEach(c => c.classList.remove('active'));
    cell.classList.add('active');

    // 칸 아래에 두되, 화면 아래가 모자라면 위로. 좌우는 화면 안에 들어오게
    const rect = cell.getBoundingClientRect();
    const width = popover.offsetWidth, height = popover.offsetHeight;
    const left = Math.min(Math.max(8, rect.left + rect.width / 2 - width / 2), innerWidth - width - 8);
    let top = rect.bottom + 6;
    if (top + height > innerHeight - 8 && rect.top - height - 6 > 8) top = rect.top - height - 6;
    popover.style.left = `${left + scrollX}px`;
    popover.style.top = `${top + scrollY}px`;
}

function hideDayPopover() {
    document.getElementById('dayPopover').classList.add('hidden');
    document.querySelectorAll('.cal-day.active').forEach(c => c.classList.remove('active'));
}

function dayTooltip(day) {
    if (!day) return '데이터 없음';
    const ext = sortedExtremes(day).map(e => `${e.isHigh ? '만조' : '간조'} ${e.time} ${e.level}cm ${formatDiff(e)}`.trim()).join('\n');
    return `${day.tide} (음력 ${day.lunar})\n물흐름 ${day.flowText}\n${ext}`;
}

function toMinutes(dateStr, time) {
    const [y, m, d] = dateStr.split('-').map(Number);
    const [hh, mm] = time.split(':').map(Number);
    return Date.UTC(y, m - 1, d, hh, mm) / 60000;
}

function toDateStr(date) {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function escapeHtml(text) {
    return text.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
}
