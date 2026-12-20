import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';

export function formatDateDisplay(dateStr) {
  if (!dateStr) return '-';
  const clean = String(dateStr).slice(0, 10);
  const parts = clean.split('-');
  if (parts.length !== 3) return clean;
  return `${parts[2]}-${parts[1]}-${parts[0]}`;
}

export function formatDateTimeDisplay(dtStr) {
  if (!dtStr) return '-';
  const date = new Date(dtStr);
  if (Number.isNaN(date.getTime())) return String(dtStr);
  return date.toLocaleString();
}

export function exportReportToPDF({ title, subtitle, columns, rows, filename = 'hostel-report.pdf' }) {
  const doc = new jsPDF({ orientation: columns.length > 6 ? 'landscape' : 'portrait' });

  doc.setFontSize(15);
  doc.text('Hostel Attendance Management System', 14, 15);
  doc.setFontSize(12);
  doc.text(title, 14, 22);

  if (subtitle) {
    doc.setFontSize(9);
    doc.setTextColor(90);
    doc.text(subtitle, 14, 28);
  }

  autoTable(doc, {
    startY: subtitle ? 33 : 28,
    head: [columns.map((c) => c.header)],
    body: rows.map((row) => columns.map((c) => String(row[c.key] ?? '-'))),
    styles: { fontSize: 8.5, cellPadding: 2.5 },
    headStyles: { fillColor: [15, 41, 66] }
  });

  doc.save(filename);
}

export function exportReportToExcel({ title, columns, rows, filename = 'hostel-report.xlsx' }) {
  const formattedRows = rows.map((row) => {
    const obj = {};
    for (const col of columns) {
      obj[col.header] = row[col.key] ?? '';
    }
    return obj;
  });

  const worksheet = XLSX.utils.json_to_sheet(formattedRows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, title.slice(0, 31));
  XLSX.writeFile(workbook, filename);
}
