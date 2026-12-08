const REGULAR_BACHELOR_LEVEL = 'ปริญญาตรี หลักสูตรปกติ';
const YEARS_ORDER = ['2567', '2568', '2569', '2570'];
const YEAR_DATE_LABELS = {
  '2567': 'ไม่ระบุวันที่',
  '2568': 'ณ 27 มิ.ย. 2568',
  '2569': 'ณ 30 มิ.ย. 2569',
  '2570': 'ณ 4 ธ.ค. 2569 (ยังเปิดรับอยู่)',
};

let allRows = [];
let yearChartInstance = null;
let facultyChartInstance = null;

const el = {
  errorBanner: document.getElementById('errorBanner'),
  facultyFilter: document.getElementById('facultyFilter'),
  levelFilter: document.getElementById('levelFilter'),
  resetFilters: document.getElementById('resetFilters'),
  filterStatus: document.getElementById('filterStatus'),
  kpiTotalStudents: document.getElementById('kpiTotalStudents'),
  kpiTotalMeta: document.getElementById('kpiTotalMeta'),
  kpi2569Students: document.getElementById('kpi2569Students'),
  kpi2569Meta: document.getElementById('kpi2569Meta'),
  kpiYoYChange: document.getElementById('kpiYoYChange'),
  kpiYoYMeta: document.getElementById('kpiYoYMeta'),
  kpiRegularBachShare: document.getElementById('kpiRegularBachShare'),
  kpiRegularBachMeta: document.getElementById('kpiRegularBachMeta'),
  programSearch: document.getElementById('programSearch'),
  tableCountText: document.getElementById('tableCountText'),
  dataTableBody: document.getElementById('dataTableBody'),
};

function formatInt(num) {
  return Number(num || 0).toLocaleString('th-TH');
}

function showError(message) {
  el.errorBanner.textContent = message;
  el.errorBanner.classList.remove('hidden');
}

function populateSelect(selectEl, values, defaultLabel) {
  selectEl.innerHTML = '';
  const defaultOpt = document.createElement('option');
  defaultOpt.value = '';
  defaultOpt.textContent = defaultLabel;
  selectEl.appendChild(defaultOpt);

  values.forEach((val) => {
    const opt = document.createElement('option');
    opt.value = val;
    opt.textContent = val;
    selectEl.appendChild(opt);
  });
}

function getFilteredRows() {
  const selectedFaculty = el.facultyFilter.value;
  const selectedLevel = el.levelFilter.value;

  return allRows.filter((row) => {
    if (selectedFaculty && row.faculty !== selectedFaculty) return false;
    if (selectedLevel && row.level !== selectedLevel) return false;
    return true;
  });
}

function sumStudents(rows) {
  return rows.reduce((acc, row) => acc + row.students, 0);
}

function updateKPIs(filteredRows) {
  const totalStudents = sumStudents(filteredRows);
  const rows2569 = filteredRows.filter((r) => r.academic_year === '2569');
  const rows2568 = filteredRows.filter((r) => r.academic_year === '2568');

  const sum2569 = sumStudents(rows2569);
  const sum2568 = sumStudents(rows2568);
  const sum2569RegBach = sumStudents(
    rows2569.filter((r) => r.level === REGULAR_BACHELOR_LEVEL)
  );

  // 1. ผู้รายงานตัวรวมจากผลรวมคอลัมน์ students
  el.kpiTotalStudents.textContent = `${formatInt(totalStudents)} คน`;
  const hasFilter = Boolean(el.facultyFilter.value || el.levelFilter.value);
  el.kpiTotalMeta.textContent = hasFilter
    ? `ผลรวมตามตัวกรอง (${formatInt(filteredRows.length)} รายการ)`
    : `รวมปีการศึกษา 2567–2570 (${formatInt(filteredRows.length)} รายการ)`;

  // 2. ผู้รายงานตัวปีการศึกษา 2569
  el.kpi2569Students.textContent = `${formatInt(sum2569)} คน`;
  el.kpi2569Meta.textContent = `ข้อมูล ณ 30 มิ.ย. 2569 (${formatInt(rows2569.length)} รายการ)`;

  // 3. ร้อยละการเปลี่ยนแปลงจากปี 2568
  el.kpiYoYChange.classList.remove('is-positive', 'is-negative');
  if (sum2568 > 0) {
    const pctChange = ((sum2569 - sum2568) / sum2568) * 100;
    const sign = pctChange > 0 ? '+' : '';
    el.kpiYoYChange.textContent = `${sign}${pctChange.toFixed(1)}%`;
    if (pctChange > 0) el.kpiYoYChange.classList.add('is-positive');
    else if (pctChange < 0) el.kpiYoYChange.classList.add('is-negative');

    const diff = sum2569 - sum2568;
    const diffSign = diff > 0 ? '+' : '';
    el.kpiYoYMeta.textContent = `เทียบปี 2568 (${formatInt(sum2568)} คน, ${diffSign}${formatInt(diff)} คน)`;
  } else {
    el.kpiYoYChange.textContent = '—';
    el.kpiYoYMeta.textContent = 'ไม่มีข้อมูลปี 2568 ในเงื่อนไขที่เลือก';
  }

  // 4. สัดส่วนปริญญาตรีหลักสูตรปกติของปี 2569
  if (sum2569 > 0) {
    const share = (sum2569RegBach / sum2569) * 100;
    el.kpiRegularBachShare.textContent = `${share.toFixed(1)}%`;
    el.kpiRegularBachMeta.textContent = `${formatInt(sum2569RegBach)} จาก ${formatInt(sum2569)} คน (ปี 2569)`;
  } else {
    el.kpiRegularBachShare.textContent = '—';
    el.kpiRegularBachMeta.textContent = 'ไม่มีข้อมูลปี 2569 ในเงื่อนไขที่เลือก';
  }
}

function renderYearChart(filteredRows) {
  const totalsByYear = YEARS_ORDER.map((yr) =>
    sumStudents(filteredRows.filter((r) => r.academic_year === yr))
  );

  const labels = YEARS_ORDER.map((yr) => (yr === '2570' ? `ปี ${yr}*` : `ปี ${yr}`));
  const bgColors = YEARS_ORDER.map((yr) =>
    yr === '2570' ? 'rgba(13, 148, 136, 0.82)' : 'rgba(106, 63, 212, 0.86)'
  );
  const borderColors = YEARS_ORDER.map((yr) =>
    yr === '2570' ? '#0d9488' : '#532bb4'
  );

  const ctx = document.getElementById('yearChart').getContext('2d');
  if (yearChartInstance) {
    yearChartInstance.destroy();
  }

  yearChartInstance = new Chart(ctx, {
    type: 'bar',
    data: {
      labels,
      datasets: [
        {
          label: 'ผู้รายงานตัว (คน)',
          data: totalsByYear,
          backgroundColor: bgColors,
          borderColor: borderColors,
          borderWidth: 1,
          borderRadius: 8,
          maxBarThickness: 64,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            title: (items) => {
              const idx = items[0].dataIndex;
              const yr = YEARS_ORDER[idx];
              return `ปีการศึกษา ${yr} (${YEAR_DATE_LABELS[yr]})`;
            },
            label: (ctxItem) => ` ผู้รายงานตัว: ${formatInt(ctxItem.raw)} คน`,
          },
        },
      },
      scales: {
        y: {
          beginAtZero: true,
          ticks: {
            callback: (value) => formatInt(value),
            font: { family: "'Noto Sans Thai', sans-serif" },
          },
          grid: { color: '#eef2f6' },
        },
        x: {
          ticks: {
            font: { family: "'Noto Sans Thai', sans-serif", weight: '600' },
          },
          grid: { display: false },
        },
      },
    },
  });
}

function renderFacultyChart(filteredRows) {
  const facultyMap = new Map();
  filteredRows.forEach((row) => {
    facultyMap.set(row.faculty, (facultyMap.get(row.faculty) || 0) + row.students);
  });

  const sorted = Array.from(facultyMap.entries()).sort((a, b) => b[1] - a[1]);
  const labels = sorted.map(([faculty]) => faculty);
  const values = sorted.map(([, count]) => count);
  const grandTotal = values.reduce((a, b) => a + b, 0);

  const ctx = document.getElementById('facultyChart').getContext('2d');
  if (facultyChartInstance) {
    facultyChartInstance.destroy();
  }

  facultyChartInstance = new Chart(ctx, {
    type: 'bar',
    data: {
      labels,
      datasets: [
        {
          label: 'ผู้รายงานตัวรวม (คน)',
          data: values,
          backgroundColor: 'rgba(106, 63, 212, 0.82)',
          borderColor: '#532bb4',
          borderWidth: 1,
          borderRadius: 6,
          barThickness: 24,
        },
      ],
    },
    options: {
      indexAxis: 'y',
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: (ctxItem) => {
              const val = Number(ctxItem.raw || 0);
              const pct = grandTotal > 0 ? ((val / grandTotal) * 100).toFixed(1) : '0.0';
              return ` ${formatInt(val)} คน (${pct}%)`;
            },
          },
        },
      },
      scales: {
        x: {
          beginAtZero: true,
          ticks: {
            callback: (value) => formatInt(value),
            font: { family: "'Noto Sans Thai', sans-serif" },
          },
          grid: { color: '#eef2f6' },
        },
        y: {
          ticks: {
            font: { family: "'Noto Sans Thai', sans-serif", size: 12 },
          },
          grid: { display: false },
        },
      },
    },
  });
}

function renderTable(filteredRows) {
  const query = el.programSearch.value.trim().toLowerCase();
  const matched = query
    ? filteredRows.filter(
        (r) =>
          r.program.toLowerCase().includes(query) ||
          r.faculty.toLowerCase().includes(query) ||
          r.level.toLowerCase().includes(query)
      )
    : filteredRows;

  const sorted = [...matched].sort((a, b) => {
    if (b.academic_year !== a.academic_year) {
      return Number(b.academic_year) - Number(a.academic_year);
    }
    return b.students - a.students;
  });

  el.tableCountText.textContent = `แสดง ${formatInt(sorted.length)} รายการ (รวม ${formatInt(sumStudents(sorted))} คน)`;

  if (sorted.length === 0) {
    el.dataTableBody.innerHTML =
      '<tr><td colspan="6" class="empty-cell">ไม่พบข้อมูลที่ตรงกับเงื่อนไข</td></tr>';
    return;
  }

  const fragment = document.createDocumentFragment();
  sorted.forEach((row) => {
    const tr = document.createElement('tr');

    const tdYear = document.createElement('td');
    tdYear.textContent = row.academic_year;

    const tdFaculty = document.createElement('td');
    tdFaculty.textContent = row.faculty;

    const tdLevel = document.createElement('td');
    tdLevel.textContent = row.level;

    const tdSession = document.createElement('td');
    if (row.session) {
      const pill = document.createElement('span');
      pill.className = `session-pill ${
        row.session === 'พิเศษ' ? 'session-special' : 'session-normal'
      }`;
      pill.textContent = row.session;
      tdSession.appendChild(pill);
    } else {
      const span = document.createElement('span');
      span.className = 'session-empty';
      span.textContent = '—';
      tdSession.appendChild(span);
    }

    const tdProgram = document.createElement('td');
    tdProgram.textContent = row.program;

    const tdStudents = document.createElement('td');
    tdStudents.className = 'num-col';
    tdStudents.textContent = formatInt(row.students);

    tr.append(tdYear, tdFaculty, tdLevel, tdSession, tdProgram, tdStudents);
    fragment.appendChild(tr);
  });

  el.dataTableBody.innerHTML = '';
  el.dataTableBody.appendChild(fragment);
}

function updateDashboard() {
  const filteredRows = getFilteredRows();
  el.filterStatus.textContent = `แสดง ${formatInt(filteredRows.length)} จาก ${formatInt(allRows.length)} รายการ`;

  updateKPIs(filteredRows);
  renderYearChart(filteredRows);
  renderFacultyChart(filteredRows);
  renderTable(filteredRows);
}

function initDashboard(rows) {
  allRows = rows
    .filter((r) => r.academic_year && r.faculty && r.students !== undefined && r.students !== '')
    .map((r) => ({
      academic_year: String(r.academic_year).trim(),
      as_of_date: String(r.as_of_date || '').trim(),
      faculty: String(r.faculty).trim(),
      level: String(r.level).trim(),
      session: String(r.session || '').trim(),
      program: String(r.program).trim(),
      students: Number(r.students) || 0,
    }));

  const faculties = Array.from(new Set(allRows.map((r) => r.faculty))).sort((a, b) =>
    a.localeCompare(b, 'th')
  );
  const levels = Array.from(new Set(allRows.map((r) => r.level))).sort((a, b) =>
    a.localeCompare(b, 'th')
  );

  populateSelect(el.facultyFilter, faculties, 'ทั้งหมด (ทุกคณะ)');
  populateSelect(el.levelFilter, levels, 'ทั้งหมด (ทุกระดับการศึกษา)');

  el.facultyFilter.addEventListener('change', updateDashboard);
  el.levelFilter.addEventListener('change', updateDashboard);
  el.programSearch.addEventListener('input', () => renderTable(getFilteredRows()));
  el.resetFilters.addEventListener('click', () => {
    el.facultyFilter.value = '';
    el.levelFilter.value = '';
    el.programSearch.value = '';
    updateDashboard();
  });

  updateDashboard();
}

function loadCSV() {
  Papa.parse('enrollment.csv', {
    download: true,
    header: true,
    skipEmptyLines: true,
    complete: (results) => {
      if (!results.data || results.data.length === 0) {
        showError('ไม่พบข้อมูลในไฟล์ enrollment.csv');
        return;
      }
      initDashboard(results.data);
    },
    error: (err) => {
      showError(
        `ไม่สามารถโหลดไฟล์ enrollment.csv ได้ (${err?.message || 'โปรดเปิดผ่านเว็บเซิร์ฟเวอร์ท้องถิ่น เช่น http://localhost'})`
      );
    },
  });
}

document.addEventListener('DOMContentLoaded', loadCSV);
