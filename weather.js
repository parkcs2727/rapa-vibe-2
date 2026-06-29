const SEOUL_WEATHER_APP = (() => {
  const REFRESH_MS = 5 * 60 * 1000;

  // 서울 25개 구청 인근 대표 좌표 + 지도 배치 좌표
  const districts = [
    { name: "종로구", lat: 37.5735, lon: 126.9789, x: 372, y: 205 },
    { name: "중구", lat: 37.5636, lon: 126.9976, x: 390, y: 255 },
    { name: "용산구", lat: 37.5326, lon: 126.9905, x: 385, y: 325 },
    { name: "성동구", lat: 37.5633, lon: 127.0369, x: 475, y: 285 },
    { name: "광진구", lat: 37.5384, lon: 127.0823, x: 570, y: 310 },
    { name: "동대문구", lat: 37.5744, lon: 127.0396, x: 495, y: 215 },
    { name: "중랑구", lat: 37.6063, lon: 127.0925, x: 600, y: 170 },
    { name: "성북구", lat: 37.5894, lon: 127.0167, x: 445, y: 150 },
    { name: "강북구", lat: 37.6396, lon: 127.0257, x: 450, y: 80 },
    { name: "도봉구", lat: 37.6688, lon: 127.0471, x: 505, y: 50 },
    { name: "노원구", lat: 37.6542, lon: 127.0568, x: 575, y: 85 },
    { name: "은평구", lat: 37.6027, lon: 126.9291, x: 260, y: 130 },
    { name: "서대문구", lat: 37.5791, lon: 126.9368, x: 285, y: 215 },
    { name: "마포구", lat: 37.5663, lon: 126.9019, x: 210, y: 285 },
    { name: "양천구", lat: 37.5169, lon: 126.8664, x: 145, y: 370 },
    { name: "강서구", lat: 37.5509, lon: 126.8495, x: 105, y: 300 },
    { name: "구로구", lat: 37.4955, lon: 126.8877, x: 205, y: 420 },
    { name: "금천구", lat: 37.4569, lon: 126.8955, x: 250, y: 475 },
    { name: "영등포구", lat: 37.5264, lon: 126.8963, x: 255, y: 360 },
    { name: "동작구", lat: 37.5124, lon: 126.9393, x: 330, y: 405 },
    { name: "관악구", lat: 37.4784, lon: 126.9516, x: 350, y: 475 },
    { name: "서초구", lat: 37.4836, lon: 127.0327, x: 475, y: 430 },
    { name: "강남구", lat: 37.5172, lon: 127.0473, x: 525, y: 390 },
    { name: "송파구", lat: 37.5145, lon: 127.1059, x: 630, y: 390 },
    { name: "강동구", lat: 37.5301, lon: 127.1238, x: 675, y: 315 }
  ];

  const weatherCodes = {
    0: "맑음", 1: "대체로 맑음", 2: "부분 흐림", 3: "흐림",
    45: "안개", 48: "서리 안개",
    51: "약한 이슬비", 53: "이슬비", 55: "강한 이슬비",
    61: "약한 비", 63: "비", 65: "강한 비",
    71: "약한 눈", 73: "눈", 75: "강한 눈",
    80: "약한 소나기", 81: "소나기", 82: "강한 소나기",
    95: "뇌우", 96: "우박 동반 뇌우", 99: "강한 우박 뇌우"
  };

  const state = {
    selected: "종로구",
    data: {},
    lastUpdated: null,
    timer: null
  };

  const $ = (id) => document.getElementById(id);

  function init() {
    if (!$("weatherSection")) return;
    renderOptions();
    $("districtSelect").addEventListener("change", (event) => {
      state.selected = event.target.value;
      renderAll();
    });
    $("weatherRefreshBtn").addEventListener("click", refreshWeather);
    refreshWeather();
    state.timer = setInterval(refreshWeather, REFRESH_MS);
  }

  function renderOptions() {
    const select = $("districtSelect");
    select.innerHTML = districts.map((d) => `<option value="${d.name}">${d.name}</option>`).join("");
    select.value = state.selected;
  }

  async function refreshWeather() {
    setStatus("날씨와 미세먼지 데이터를 불러오는 중입니다...");
    try {
      const results = await Promise.all(districts.map(loadDistrictWeather));
      state.data = {};
      results.forEach((item) => {
        state.data[item.name] = item;
      });
      state.lastUpdated = new Date();
      renderAll();
      setStatus(`최근 갱신: ${formatTime(state.lastUpdated)} · 5분마다 자동 갱신`);
    } catch (error) {
      console.error(error);
      setStatus("데이터를 불러오지 못했습니다. 네트워크 연결 또는 Open-Meteo API 응답을 확인하세요.");
      renderAll();
    }
  }

  async function loadDistrictWeather(district) {
    const common = `latitude=${district.lat}&longitude=${district.lon}&timezone=Asia%2FSeoul`;
    const weatherUrl = `https://api.open-meteo.com/v1/forecast?${common}&current=temperature_2m,weather_code`;
    const airUrl = `https://air-quality-api.open-meteo.com/v1/air-quality?${common}&current=pm10,pm2_5`;

    const [weatherRes, airRes] = await Promise.all([fetch(weatherUrl), fetch(airUrl)]);
    if (!weatherRes.ok || !airRes.ok) throw new Error("Open-Meteo API error");

    const weather = await weatherRes.json();
    const air = await airRes.json();

    const currentWeather = weather.current || {};
    const currentAir = air.current || {};

    return {
      ...district,
      temperature: currentWeather.temperature_2m,
      weatherCode: currentWeather.weather_code,
      weatherText: weatherCodes[currentWeather.weather_code] || "정보 없음",
      pm25: currentAir.pm2_5,
      pm10: currentAir.pm10,
      time: currentWeather.time || currentAir.time || ""
    };
  }

  function renderAll() {
    renderMap();
    renderSelectedCard();
    renderTable();
  }

  function renderMap() {
    const svg = $("seoulWeatherMap");
    const selectedName = state.selected;

    svg.innerHTML = `
      <defs>
        <linearGradient id="seoulBg" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0%" stop-color="#fff8d9"></stop>
          <stop offset="100%" stop-color="#ffe8a3"></stop>
        </linearGradient>
      </defs>
      <rect x="22" y="22" width="716" height="476" rx="42" fill="url(#seoulBg)" stroke="#f1df9a" stroke-width="2"></rect>
      <path d="M80 310 C150 250, 190 280, 245 245 C310 200, 355 220, 410 195 C485 160, 550 180, 635 130"
        fill="none" stroke="#e7c95f" stroke-width="18" stroke-linecap="round" opacity="0.28"></path>
      <text x="42" y="64" fill="#4c3f24" font-size="20" font-weight="700">서울시 구별 실시간 날씨·미세먼지</text>
      <text x="42" y="92" fill="#9a8652" font-size="13">원은 PM2.5 상태를 나타냅니다. 클릭하면 상세 정보가 표시됩니다.</text>
      ${districts.map((d) => districtNode(d, selectedName)).join("")}
      <g transform="translate(42 450)">
        <circle cx="0" cy="0" r="8" fill="#8fd19e"></circle><text x="14" y="5" font-size="12" fill="#4c3f24">좋음</text>
        <circle cx="74" cy="0" r="8" fill="#f7d774"></circle><text x="88" y="5" font-size="12" fill="#4c3f24">보통</text>
        <circle cx="148" cy="0" r="8" fill="#f0a15f"></circle><text x="162" y="5" font-size="12" fill="#4c3f24">나쁨</text>
        <circle cx="222" cy="0" r="8" fill="#cf7a58"></circle><text x="236" y="5" font-size="12" fill="#4c3f24">매우 나쁨</text>
      </g>
    `;

    svg.querySelectorAll("[data-district]").forEach((node) => {
      node.addEventListener("click", () => {
        state.selected = node.dataset.district;
        $("districtSelect").value = state.selected;
        renderAll();
      });
      node.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          state.selected = node.dataset.district;
          $("districtSelect").value = state.selected;
          renderAll();
        }
      });
    });
  }

  function districtNode(district, selectedName) {
    const item = state.data[district.name];
    const pm25 = item?.pm25;
    const temp = item?.temperature;
    const fill = getPmColor(pm25);
    const stroke = district.name === selectedName ? "#4c3f24" : "#fffdf1";
    const strokeWidth = district.name === selectedName ? 4 : 2;
    const label = `${district.name} ${temp ?? "-"}도 PM2.5 ${pm25 ?? "-"}㎍/㎥`;
    return `
      <g data-district="${district.name}" role="button" tabindex="0" aria-label="${label}" style="cursor:pointer">
        <circle cx="${district.x}" cy="${district.y}" r="30" fill="${fill}" stroke="${stroke}" stroke-width="${strokeWidth}"></circle>
        <text x="${district.x}" y="${district.y - 5}" text-anchor="middle" font-size="12" font-weight="700" fill="#4c3f24">${district.name.replace("구", "")}</text>
        <text x="${district.x}" y="${district.y + 13}" text-anchor="middle" font-size="12" fill="#4c3f24">${formatNumber(temp)}℃</text>
      </g>
    `;
  }

  function renderSelectedCard() {
    const item = state.data[state.selected];
    const card = $("selectedWeatherCard");
    if (!item) {
      card.innerHTML = `<p class="empty-cell" style="margin:0">선택한 동네의 데이터를 불러오는 중입니다.</p>`;
      return;
    }
    const pmState = getPmState(item.pm25);
    card.innerHTML = `
      <h3 class="mini-title">${item.name} 상세 정보</h3>
      <div class="calendar-grid" style="grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:10px">
        <div class="day-card" style="min-height:auto"><strong>날씨</strong><span>${item.weatherText}</span></div>
        <div class="day-card" style="min-height:auto"><strong>기온</strong><span>${formatNumber(item.temperature)}℃</span></div>
        <div class="day-card" style="min-height:auto"><strong>초미세먼지 PM2.5</strong><span>${formatNumber(item.pm25)}㎍/㎥ · ${pmState}</span></div>
        <div class="day-card" style="min-height:auto"><strong>미세먼지 PM10</strong><span>${formatNumber(item.pm10)}㎍/㎥</span></div>
      </div>
      <p class="hint">기준 시각: ${formatApiTime(item.time)} · 데이터 출처: Open-Meteo Weather API / Air Quality API</p>
    `;
  }

  function renderTable() {
    const body = $("weatherTableBody");
    const rows = districts.map((district) => {
      const item = state.data[district.name];
      if (!item) {
        return `<tr><td>${district.name}</td><td colspan="6" class="empty-cell">데이터 로딩 중</td></tr>`;
      }
      return `
        <tr>
          <td><button type="button" class="ghost" data-table-district="${item.name}">${item.name}</button></td>
          <td>${item.weatherText}</td>
          <td>${formatNumber(item.temperature)}℃</td>
          <td>${formatNumber(item.pm25)}㎍/㎥</td>
          <td>${formatNumber(item.pm10)}㎍/㎥</td>
          <td>${getPmState(item.pm25)}</td>
          <td>${formatApiTime(item.time)}</td>
        </tr>
      `;
    }).join("");

    body.innerHTML = rows;
    body.querySelectorAll("[data-table-district]").forEach((button) => {
      button.addEventListener("click", () => {
        state.selected = button.dataset.tableDistrict;
        $("districtSelect").value = state.selected;
        renderAll();
        $("weatherSection").scrollIntoView({ behavior: "smooth", block: "start" });
      });
    });
  }

  function getPmColor(pm25) {
    if (pm25 === undefined || pm25 === null || Number.isNaN(Number(pm25))) return "#f1df9a";
    if (pm25 <= 15) return "#8fd19e";
    if (pm25 <= 35) return "#f7d774";
    if (pm25 <= 75) return "#f0a15f";
    return "#cf7a58";
  }

  function getPmState(pm25) {
    if (pm25 === undefined || pm25 === null || Number.isNaN(Number(pm25))) return "정보 없음";
    if (pm25 <= 15) return "좋음";
    if (pm25 <= 35) return "보통";
    if (pm25 <= 75) return "나쁨";
    return "매우 나쁨";
  }

  function formatNumber(value) {
    if (value === undefined || value === null || value === "") return "-";
    const num = Number(value);
    if (Number.isNaN(num)) return "-";
    return num.toFixed(1);
  }

  function formatTime(date) {
    return date.toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit" });
  }

  function formatApiTime(value) {
    if (!value) return "-";
    return String(value).replace("T", " ");
  }

  function setStatus(message) {
    const status = $("weatherStatus");
    if (status) status.textContent = message;
  }

  document.addEventListener("DOMContentLoaded", init);

  return { refreshWeather };
})();
