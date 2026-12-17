import { jsPDF } from "jspdf";
import "jspdf-autotable";

export function exportTableToPdf(title, headers, rows, filename) {
  const doc = new jsPDF({ orientation: "landscape" });
  doc.setFillColor(52, 69, 53);
  doc.rect(0, 0, doc.internal.pageSize.getWidth(), 24, "F");
  doc.setTextColor(246, 248, 244);
  doc.setFontSize(15);
  doc.text(`Hillsinai Finishing School — ${title}`, 14, 15);
  doc.autoTable({
    startY: 32,
    head: [headers],
    body: rows,
    headStyles: { fillColor: [52, 69, 53], textColor: [246, 248, 244] },
    alternateRowStyles: { fillColor: [246, 248, 244] }
  });
  doc.save(filename);
}
