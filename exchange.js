const EXCHANGE_CALCULATOR_APP = (() => {
  const API_BASE = "https://oapi.koreaexim.go.kr/site/program/financial/exchangeJSON";
  const TARGETS = ["USD", "JPY(100)", "CNH", "EUR"];
  const CURRENCY_LABELS = {
    "USD": "미국 달러",
    "JPY(100)": "일본 엔화(100엔)",
    "CNH": "중국 위안화",
    "EUR": "유로"
  };

  const state = {
    baseRates: {},
    compareRates: {},
    loaded: false
  };

  const $ = (id) => document.getElementById(id);

  function init() {
    if (!$("exchangeSection")) return;
    setDefaultDates();
    $("exchangeLoadBtn").addEventListener("click", loadRates);
    $("exchangeCalcBtn").addEventListener("click", renderResults);
    ["exchangeCurrency", "exchangeAmount", "exchangeDirection"].forEach((id) => {
      $(id).addEventListener("change", renderResults);
      $(id).addEventListener("input", renderResults);
    });
  }

  function setDefaultDates() {
    const today = new Date();
    const yesterday = addDays(today, -1);
    $("exchangeBaseDate").value = toDateInput(yesterday);
    $("exchangeCompareDate").value = toDateInput(today);
  }

  async function loadRates() {
    const apiKey = $("exchangeApiKey").value.trim();
    const baseDate = $("exchangeBaseDate").value;
    const compareDate = $("exchangeCompareDate").value;

    if (!apiKey) {
      setStatus("한국수출입은행 API KEY를 입력하세요.");
      return;
    }
    if (!baseDate || !compareDate) {
      setStatus("기준 날짜와 비교 날짜를 모두 선택하세요.");
      return;
    }

    setStatus("환율 데이터를 조회하는 중입니다...");
    try {
      const [baseRows, compareRows] = await Promise.all([
        fetchRates(apiKey, baseDate),
        fetchRates(apiKey, compareDate)
      ]);

      state.baseRates = pickTargetRates(baseRows);
      state.compareRates = pickTargetRates(compareRows);
      state.loaded = true;

      const missingBase = TARGETS.filter((code) => !state.baseRates[code]);
      const missingCompare = TARGETS.filter((code) => !state.compareRates[code]);
      if (missingBase.length || missingCompare.length) {
        setStatus("일부 통화 데이터가 없습니다. 비영업일 또는 고시 전 날짜인지 확인하세요.");
      } else {
        setStatus("환율 조회가 완료되었습니다.");
      }
      renderResults();
    } catch (error) {
      console.error(error);
      setStatus("환율 데이터를 불러오지 못했습니다. API KEY, 날짜, 네트워크 또는 CORS 허용 여부를 확인하세요.");
      state.loaded = false;
      renderEmpty();
    }
  }

  async function fetchRates(apiKey, dateValue) {
    const searchDate = dateValue.replaceAll("-", "");
    const params = new URLSearchParams({
      authkey: apiKey,
      searchdate: searchDate,
      data: "AP01"
    });
    const response = await fetch(`${API_BASE}?${params.toString()}`);
    if (!response.ok) throw new Error(`API HTTP ${response.status}`);

    const json = await response.json();
    if (!Array.isArray(json)) {
      throw new Error("Unexpected API response");
    }

    const errorRow = json.find((row) => row.result && String(row.result) !== "1");
    if (errorRow && json.length === 1) {
      throw new Error(`API result code ${errorRow.result}`);
    }

    return json;
  }

  function pickTargetRates(rows) {
    const result = {};
    rows.forEach((row) => {
      if (!TARGETS.includes(row.cur_unit)) return;
      result[row.cur_unit] = {
        unit: row.cur_unit,
        name: row.cur_nm || CURRENCY_LABELS[row.cur_unit],
        dealBasRate: parseRate(row.deal_bas_r),
        rawRate: row.deal_bas_r,
        bkpr: row.bkpr,
        result: row.result
      };
    });
    return result;
  }

  function renderResults() {
    if (!state.loaded) {
      renderEmpty();
      return;
    }

    const currency = $("exchangeCurrency").value;
    const amount = Number($("exchangeAmount").value || 0);
    const direction = $("exchangeDirection").value;
    const baseDate = $("exchangeBaseDate").value;
    const compareDate = $("exchangeCompareDate").value;
    const baseRate = state.baseRates[currency];
    const compareRate = state.compareRates[currency];

    const baseCalc = calculate(amount, currency, baseRate?.dealBasRate, direction);
    const compareCalc = calculate(amount, currency, compareRate?.dealBasRate, direction);
    const diff = compareCalc.value - baseCalc.value;
    const diffRate = baseCalc.value ? (diff / baseCalc.value) * 100 : 0;

    renderCard({
      currency,
      amount,
      direction,
      baseDate,
      compareDate,
      baseRate,
      compareRate,
      baseCalc,
      compareCalc,
      diff,
      diffRate
    });
    renderTable({
      currency,
      amount,
      direction,
      baseDate,
      compareDate,
      baseRate,
      compareRate,
      baseCalc,
      compareCalc
    });
  }

  function renderCard(data) {
    const card = $("exchangeResultCard");
    if (!data.baseRate || !data.compareRate) {
      card.innerHTML = `<p class="empty-cell" style="margin:0">선택한 통화의 환율 데이터가 부족합니다. 날짜를 다시 선택해 주세요.</p>`;
      return;
    }

    const foreignUnit = data.currency === "JPY(100)" ? "100 JPY" : data.currency;
    const amountLabel = data.direction === "foreignToKrw"
      ? `${formatNumber(data.amount)} ${foreignUnit}`
      : `${formatWon(data.amount)} KRW`;

    card.innerHTML = `
      <h3 class="mini-title">${CURRENCY_LABELS[data.currency]} 환율 비교</h3>
      <div class="calendar-grid" style="grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px">
        <div class="day-card" style="min-height:auto">
          <strong>입력 금액</strong>
          <span>${amountLabel}</span>
        </div>
        <div class="day-card" style="min-height:auto">
          <strong>${data.baseDate} 결과</strong>
          <span>${data.baseCalc.label}</span>
        </div>
        <div class="day-card" style="min-height:auto">
          <strong>${data.compareDate} 결과</strong>
          <span>${data.compareCalc.label}</span>
        </div>
        <div class="day-card" style="min-height:auto">
          <strong>차이</strong>
          <span>${formatSigned(data.diff, data.direction)} (${data.diffRate.toFixed(2)}%)</span>
        </div>
      </div>
      <p class="hint">매매기준율: ${data.baseDate} ${data.baseRate.rawRate} → ${data.compareDate} ${data.compareRate.rawRate}</p>
    `;
  }

  function renderTable(data) {
    const body = $("exchangeTableBody");
    const rows = [
      makeRateRow(data.baseDate, data.currency, data.baseRate, data.baseCalc, "기준 날짜"),
      makeRateRow(data.compareDate, data.currency, data.compareRate, data.compareCalc, "비교 날짜")
    ];
    body.innerHTML = rows.join("");
  }

  function makeRateRow(date, currency, rate, calc, memo) {
    if (!rate) {
      return `<tr><td>${date}</td><td>${currency}</td><td colspan="4" class="empty-cell">데이터 없음</td></tr>`;
    }
    return `
      <tr>
        <td>${date}</td>
        <td>${rate.unit}</td>
        <td>${rate.name}</td>
        <td>${rate.rawRate}</td>
        <td>${calc.label}</td>
        <td>${memo}</td>
      </tr>
    `;
  }

  function renderEmpty() {
    $("exchangeResultCard").innerHTML = `<p class="empty-cell" style="margin:0">API KEY와 날짜를 입력한 뒤 환율 조회를 누르세요.</p>`;
    $("exchangeTableBody").innerHTML = `<tr><td colspan="6" class="empty-cell">조회된 환율 데이터가 없습니다.</td></tr>`;
  }

  function calculate(amount, currency, rate, direction) {
    if (!rate || !amount) return { value: 0, label: "-" };

    // 한국수출입은행 JPY(100)은 100엔 기준 KRW 환율입니다.
    const unitAmount = currency === "JPY(100)" ? amount / 100 : amount;

    if (direction === "foreignToKrw") {
      const krw = unitAmount * rate;
      return { value: krw, label: `${formatWon(krw)} KRW` };
    }

    const foreign = currency === "JPY(100)" ? (amount / rate) * 100 : amount / rate;
    const unit = currency === "JPY(100)" ? "JPY" : currency;
    return { value: foreign, label: `${formatNumber(foreign)} ${unit}` };
  }

  function parseRate(value) {
    if (value === undefined || value === null) return 0;
    return Number(String(value).replaceAll(",", ""));
  }

  function formatWon(value) {
    return Math.round(Number(value || 0)).toLocaleString("ko-KR");
  }

  function formatNumber(value) {
    return Number(value || 0).toLocaleString("ko-KR", {
      maximumFractionDigits: 2
    });
  }

  function formatSigned(value, direction) {
    const sign = value > 0 ? "+" : "";
    if (direction === "foreignToKrw") {
      return `${sign}${formatWon(value)} KRW`;
    }
    return `${sign}${formatNumber(value)}`;
  }

  function setStatus(message) {
    $("exchangeStatus").textContent = message;
  }

  function addDays(date, days) {
    const next = new Date(date);
    next.setDate(next.getDate() + days);
    return next;
  }

  function toDateInput(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  document.addEventListener("DOMContentLoaded", init);

  return { loadRates };
})();
