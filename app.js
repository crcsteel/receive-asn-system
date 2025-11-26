// ★★★ ใส่ Web App URL ของ Google Apps Script ที่ Deploy แล้ว ★★★
const API_URL = "https://script.google.com/macros/s/AKfycbyEa-mUgWcp-58zTuxDWWDoBfV6Lbrc0Gw5Mf79cER2HdgFlZS-x9w83ftSBBYkSeHy/exec";


let currentEditingId = null;

document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("asnForm");
  const btnClear = document.getElementById("btnClear");
  const btnDelete = document.getElementById("btnDelete");
  const btnSearch = document.getElementById("btnSearch");
  const fileInput = document.getElementById("myFile");
  const fileNameLabel = document.getElementById("file-name");

  // === Event หลัก ===
  form.addEventListener("submit", handleSubmit);
  btnClear.addEventListener("click", handleClear);
  btnDelete.addEventListener("click", handleDelete);
  btnSearch.addEventListener("click", searchById);

  // === อัปเดตชื่อไฟล์เมื่อเลือกไฟล์ ===
  if (fileInput) {
    fileInput.addEventListener("change", () => {
      if (fileInput.files.length > 0) {
        fileNameLabel.textContent = fileInput.files[0].name;
      } else {
        fileNameLabel.textContent = "ไม่ได้เลือกไฟล์ใด";
      }
    });
  }

  // โหลดข้อมูลล่าสุด
  loadLastRows();
});

// -------- Helper แสดงสถานะ --------
function setStatus(message, type) {
  const el = document.getElementById("status");
  if (!el) return;

  if (!message) {
    el.textContent = "";
    el.className = "status hidden";
    return;
  }

  el.textContent = message;
  el.className = "status " + (type || "info");
}

function escapeHtml(str) {
  if (str === null || str === undefined) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function toDateInputValue(value) {
  if (!value) return "";
  const str = String(value).trim();

  // yyyy-mm-dd
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;

  // dd/mm/yyyy
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(str);
  if (m) {
    const d = m[1].padStart(2, "0");
    const mo = m[2].padStart(2, "0");
    const y = m[3];
    return `${y}-${mo}-${d}`;
  }
  return "";
}

function toggleDeleteButton(enabled) {
  const btnDelete = document.getElementById("btnDelete");
  if (btnDelete) btnDelete.disabled = !enabled;
}

// -------- API Call Helpers --------
async function apiGet(params = {}) {
  const query = new URLSearchParams(params).toString();
  const url = `${API_URL}?${query}`;
  const res = await fetch(url);
  const data = await res.json();
  return data;
}

async function apiPost(formData) {
  const res = await fetch(API_URL, {
    method: "POST",
    body: formData,
    cache: "no-store",  // สำคัญมาก!
    mode: "no-cors"     // เพิ่มอันนี้สำหรับ GitHub Pages
  });
  return res.json();
}

// -------- Load Last Rows --------
async function loadLastRows() {
  try {
    setStatus("กำลังโหลดข้อมูลล่าสุด...", "info");
    const data = await apiGet({ action: "list" });
    renderTable(data.data || []);
    setStatus("", "info");
  } catch (err) {
    console.error(err);
    setStatus("ไม่สามารถโหลดข้อมูลได้: " + err.message, "error");
  }
}

// -------- Submit Form --------
async function handleSubmit(e) {
  e.preventDefault();

  const form = document.getElementById("asnForm");
  const formData = new FormData(form);
  formData.append("action", "save");

  try {
    setStatus("กำลังบันทึกข้อมูล...", "info");
    const data = await apiPost(formData);

    // data.data = last 10 rows
    const rows = data.data || [];
    renderTable(rows);

    // ใช้แถวสุดท้ายเป็น record ล่าสุด
    if (rows.length > 0) {
      const last = rows[rows.length - 1];
      if (last && last[0]) {
        document.getElementById("RecId").value = last[0];
        currentEditingId = last[0];
        toggleDeleteButton(true);
      }
    }

    setStatus("บันทึกข้อมูลเรียบร้อย", "success");
  } catch (err) {
    console.error(err);
    setStatus("เกิดข้อผิดพลาดในการบันทึก: " + err.message, "error");
  }
}

// -------- Render Table --------
function renderTable(rows) {
  const tbody = document.getElementById("tableBody");
  if (!tbody) return;

  if (!rows || rows.length === 0) {
    tbody.innerHTML =
      '<tr><td colspan="10" class="empty-row">ยังไม่มีข้อมูลในระบบ</td></tr>';
    return;
  }

  let html = "";
  rows.forEach((row, idx) => {
    const recId = row[0] || "";
    const name = row[1] || "";
    const supplierName = row[2] || "";
    const dateStr = row[3] || "";
    const requester = row[4] || "";
    const country = row[5] || "";
    const fileUrl = row[6] || "";
    const employee = row[7] || "";

    const fileLink = fileUrl
      ? `<a href="${escapeHtml(fileUrl)}" target="_blank" class="nowrap">เปิดไฟล์</a>`
      : '<span class="text-center">-</span>';

    html += `
      <tr>
        <td class="text-right">${idx + 1}</td>
        <td class="nowrap">${escapeHtml(recId)}</td>
        <td>${escapeHtml(name)}</td>
        <td>${escapeHtml(supplierName)}</td>
        <td class="nowrap">${escapeHtml(dateStr)}</td>
        <td>${escapeHtml(requester)}</td>
        <td>${escapeHtml(country)}</td>
        <td>${escapeHtml(employee)}</td>
        <td class="text-center">${fileLink}</td>
        <td class="text-center">
            <button type="button" class="tag-btn icon-only" onclick="editRecord('${recId}')">
            <i class="fa-solid fa-pen-to-square"></i>
            </button>
      </tr>
    `;
  });

  tbody.innerHTML = html;
}

// -------- Fill Form from Row --------
function fillFormFromRow(row) {
  if (!row) return;
  document.getElementById("RecId").value = row[0] || "";
  document.getElementById("name").value = row[1] || "";
  document.getElementById("supplierName").value = row[2] || "";
  document.getElementById("dateOfBirth").value = toDateInputValue(row[3]);
  document.getElementById("requester").value = row[4] || "";
  document.getElementById("country").value = row[5] || "";
  document.getElementById("employee").value = row[7] || "";

  // reset file input
  const fileInput = document.getElementById("myFile");
  if (fileInput) fileInput.value = "";

  currentEditingId = row[0] || null;
  toggleDeleteButton(!!currentEditingId);
}

// -------- Edit Record --------
async function editRecord(id) {
  if (!id) return;
  try {
    setStatus("กำลังโหลดข้อมูล RecId: " + id + "...", "info");
    const data = await apiGet({ action: "get", id });
    if (!data.data) {
      setStatus("ไม่พบข้อมูลสำหรับ RecId: " + id, "error");
      return;
    }
    fillFormFromRow(data.data);
    setStatus("โหลดข้อมูลเรียบร้อย", "success");
  } catch (err) {
    console.error(err);
    setStatus("เกิดข้อผิดพลาดในการดึงข้อมูล: " + err.message, "error");
  }
}

// -------- Clear Form --------
function clearForm() {
  const form = document.getElementById("asnForm");
  if (!form) return;
  form.reset();
  document.getElementById("RecId").value = "";
  currentEditingId = null;
  toggleDeleteButton(false);
}

function handleClear() {
  clearForm();
  setStatus("", "info");
}

// -------- Delete --------
async function handleDelete() {
  const id =
    currentEditingId ||
    (document.getElementById("RecId") &&
      document.getElementById("RecId").value.trim());

  if (!id) {
    setStatus("ยังไม่ได้เลือกข้อมูลที่ต้องการลบ", "error");
    return;
  }

  if (!confirm("ต้องการลบรายการ RecId: " + id + " หรือไม่ ?")) return;

  try {
    setStatus("กำลังลบข้อมูล...", "info");

    const fd = new FormData();
    fd.append("action", "delete");
    fd.append("id", id);

    const data = await apiPost(fd);
    renderTable(data.data || []);
    clearForm();
    setStatus("ลบข้อมูลเรียบร้อย", "success");
  } catch (err) {
    console.error(err);
    setStatus("เกิดข้อผิดพลาดในการลบ: " + err.message, "error");
  }
}

// -------- Search by RecId --------
function searchById() {
  const input = document.getElementById("searchId");
  if (!input) return;
  const id = input.value.trim();
  if (!id) {
    setStatus("กรุณากรอก RecId ก่อนค้นหา", "error");
    return;
  }
  editRecord(id);
}
