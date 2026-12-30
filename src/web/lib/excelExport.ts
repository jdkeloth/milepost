import type {
  PortfolioSummary,
  UserProfile,
  WorkspaceState,
} from "../../shared/types.ts";
import { COUNTRIES, type CountryCode } from "../../shared/countries.ts";
import { formatMoney } from "../../shared/engine.ts";

type CellValue = string | number | boolean | null | undefined;

interface ExcelSheet {
  name: string;
  headers: string[];
  rows: CellValue[][];
  colWidths?: number[];
}

/**
 * OWASP Spreadsheet Formula Injection (DDE / CSV Injection) neutralization + XML 1.0 sanitization.
 * Prevents untrusted merchant names, notes, or card labels from executing formulas in Excel.
 */
export function sanitizeExcelText(raw: string): string {
  // Remove XML 1.0 illegal control characters
  let cleaned = raw.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, "");
  // Neutralize leading spreadsheet formula triggers (=, +, -, @, tab, CR)
  if (/^[=+\-@\t\r]/.test(cleaned.trimStart())) {
    cleaned = `'${cleaned}`;
  }
  return cleaned;
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function colIndexToLetter(index: number): string {
  let n = index + 1;
  let out = "";
  while (n > 0) {
    const rem = (n - 1) % 26;
    out = String.fromCharCode(65 + rem) + out;
    n = Math.floor((n - 1) / 26);
  }
  return out;
}

function sanitizeSheetName(name: string): string {
  return name.replace(/[\\/*?:[\]]/g, " ").trim().slice(0, 31) || "Sheet";
}

function buildWorksheetXml(sheet: ExcelSheet): string {
  const widths =
    sheet.colWidths ??
    sheet.headers.map((h, i) => {
      let maxLen = h.length;
      for (const row of sheet.rows) {
        const val = row[i];
        const len = val == null ? 0 : String(val).length;
        if (len > maxLen) maxLen = len;
      }
      return Math.min(48, Math.max(12, maxLen + 4));
    });

  const colsXml = widths
    .map(
      (w, idx) =>
        `<col min="${idx + 1}" max="${idx + 1}" width="${w}" customWidth="1"/>`
    )
    .join("");

  const renderCell = (colIdx: number, rowNum: number, val: CellValue, styleId: number): string => {
    const ref = `${colIndexToLetter(colIdx)}${rowNum}`;
    if (val === null || val === undefined || val === "") {
      return `<c r="${ref}" s="${styleId}"/>`;
    }
    if (typeof val === "number" && Number.isFinite(val)) {
      return `<c r="${ref}" s="${styleId}" t="n"><v>${val}</v></c>`;
    }
    if (typeof val === "boolean") {
      const label = val ? "Yes" : "No";
      return `<c r="${ref}" s="${styleId}" t="inlineStr"><is><t>${label}</t></is></c>`;
    }
    const safe = escapeXml(sanitizeExcelText(String(val)));
    return `<c r="${ref}" s="${styleId}" t="inlineStr"><is><t xml:space="preserve">${safe}</t></is></c>`;
  };

  const headerCells = sheet.headers
    .map((h, cIdx) => renderCell(cIdx, 1, h, 1))
    .join("");

  const bodyRows = sheet.rows
    .map((row, rIdx) => {
      const rowNum = rIdx + 2;
      const cells = sheet.headers
        .map((_, cIdx) => renderCell(cIdx, rowNum, row[cIdx], 0))
        .join("");
      return `<row r="${rowNum}">${cells}</row>`;
    })
    .join("");

  const lastCol = colIndexToLetter(Math.max(0, sheet.headers.length - 1));
  const lastRow = sheet.rows.length + 1;

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <dimension ref="A1:${lastCol}${lastRow}"/>
  <sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>
  <cols>${colsXml}</cols>
  <sheetData>
    <row r="1" ht="24" customHeight="1">${headerCells}</row>
    ${bodyRows}
  </sheetData>
</worksheet>`;
}

// ---------- Standards-Compliant Minimal ZIP Container (CRC-32 + STORE Method 0) ----------

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC32_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function buildZipBytes(files: Array<{ name: string; content: string }>): Uint8Array {
  const encoder = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  const now = new Date();
  const dosTime =
    ((now.getHours() & 0x1f) << 11) |
    ((now.getMinutes() & 0x3f) << 5) |
    ((now.getSeconds() >> 1) & 0x1f);
  const dosDate =
    (((Math.max(1980, now.getFullYear()) - 1980) & 0x7f) << 9) |
    (((now.getMonth() + 1) & 0x0f) << 5) |
    (now.getDate() & 0x1f);

  for (const file of files) {
    const nameBytes = encoder.encode(file.name);
    const dataBytes = encoder.encode(file.content);
    const checksum = crc32(dataBytes);

    // Local File Header (30 bytes + name)
    const localHeader = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(localHeader.buffer);
    lv.setUint32(0, 0x04034b50, true); // signature
    lv.setUint16(4, 20, true); // version needed
    lv.setUint16(6, 0x0800, true); // UTF-8 filename flag
    lv.setUint16(8, 0, true); // STORE (uncompressed)
    lv.setUint16(10, dosTime, true);
    lv.setUint16(12, dosDate, true);
    lv.setUint32(14, checksum, true);
    lv.setUint32(18, dataBytes.length, true);
    lv.setUint32(22, dataBytes.length, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true); // extra length
    localHeader.set(nameBytes, 30);

    localParts.push(localHeader, dataBytes);

    // Central Directory Header (46 bytes + name)
    const centralHeader = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(centralHeader.buffer);
    cv.setUint32(0, 0x02014b50, true); // signature
    cv.setUint16(4, 20, true); // version made by
    cv.setUint16(6, 20, true); // version needed
    cv.setUint16(8, 0x0800, true); // UTF-8 flag
    cv.setUint16(10, 0, true); // STORE
    cv.setUint16(12, dosTime, true);
    cv.setUint16(14, dosDate, true);
    cv.setUint32(16, checksum, true);
    cv.setUint32(20, dataBytes.length, true);
    cv.setUint32(24, dataBytes.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true); // extra
    cv.setUint16(32, 0, true); // comment
    cv.setUint16(34, 0, true); // disk start
    cv.setUint16(36, 0, true); // internal attrs
    cv.setUint32(38, 0, true); // external attrs
    cv.setUint32(42, offset, true); // local header offset
    centralHeader.set(nameBytes, 46);

    centralParts.push(centralHeader);
    offset += localHeader.length + dataBytes.length;
  }

  const centralSize = centralParts.reduce((sum, p) => sum + p.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true); // End of Central Directory
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  const totalLength = offset + centralSize + eocd.length;
  const result = new Uint8Array(totalLength);
  let cursor = 0;
  for (const part of [...localParts, ...centralParts, eocd]) {
    result.set(part, cursor);
    cursor += part.length;
  }
  return result;
}

export function buildWorkbookXlsxBytes(sheets: ExcelSheet[]): Uint8Array {
  const safeSheets = sheets.map((s) => ({ ...s, name: sanitizeSheetName(s.name) }));

  const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
  ${safeSheets
    .map(
      (_, i) =>
        `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`
    )
    .join("\n  ")}
</Types>`;

  const rootRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;

  const workbookXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    ${safeSheets
      .map(
        (s, i) =>
          `<sheet name="${escapeXml(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`
      )
      .join("\n    ")}
  </sheets>
</workbook>`;

  const workbookRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  ${safeSheets
    .map(
      (_, i) =>
        `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`
    )
    .join("\n  ")}
  <Relationship Id="rId${safeSheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;

  const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <fonts count="2">
    <font><sz val="11"/><color rgb="FF11100E"/><name val="Calibri"/></font>
    <font><b/><sz val="11"/><color rgb="FFFAF7F2"/><name val="Calibri"/></font>
  </fonts>
  <fills count="3">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF171614"/><bgColor indexed="64"/></patternFill></fill>
  </fills>
  <borders count="1">
    <border><left/><right/><top/><bottom/><diagonal/></border>
  </borders>
  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
  <cellXfs count="2">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/>
  </cellXfs>
</styleSheet>`;

  const zipFiles: Array<{ name: string; content: string }> = [
    { name: "[Content_Types].xml", content: contentTypes },
    { name: "_rels/.rels", content: rootRels },
    { name: "xl/workbook.xml", content: workbookXml },
    { name: "xl/_rels/workbook.xml.rels", content: workbookRels },
    { name: "xl/styles.xml", content: stylesXml },
    ...safeSheets.map((sheet, i) => ({
      name: `xl/worksheets/sheet${i + 1}.xml`,
      content: buildWorksheetXml(sheet),
    })),
  ];

  return buildZipBytes(zipFiles);
}

/**
 * Generates and downloads a clean, multi-tab Excel workbook (.xlsx)
 * containing the user's Milepost profile preferences, cards, loyalty programs,
 * purchases, and trip goals — with zero third-party packages and OWASP formula protection.
 */
export function exportMilepostExcelWorkbook(params: {
  user: UserProfile;
  countryCode: CountryCode;
  homeCurrency: string;
  workspace: WorkspaceState;
  summary?: PortfolioSummary;
}): void {
  const { user, countryCode, homeCurrency, workspace, summary } = params;
  const countryName = COUNTRIES[countryCode]?.name ?? countryCode.toUpperCase();
  const exportedDate = new Date().toISOString().slice(0, 10);

  const progMap = new Map(workspace.programs.map((p) => [p.id, p]));
  const cardMap = new Map(workspace.cards.map((c) => [c.id, c]));

  const overviewSheet: ExcelSheet = {
    name: "Profile & Summary",
    headers: ["Field", "Value"],
    rows: [
      ["Account Holder", user.displayName],
      ["Email", user.email],
      ["Home Country / Region", countryName],
      ["Preferred Currency", homeCurrency],
      ["Export Date", exportedDate],
      ["Saved Cards", workspace.cards.length],
      ["Loyalty Programs", workspace.programs.length],
      ["Logged Purchases", workspace.transactions.length],
      ["Trip Goals", workspace.goals.length],
      [
        "Total Miles & Points",
        summary ? Math.round(summary.totalPointsAcrossPrograms) : 0,
      ],
      [
        `Estimated Portfolio Value (${homeCurrency})`,
        summary
          ? formatMoney(summary.totalEstimatedValue, homeCurrency)
          : formatMoney(0, homeCurrency),
      ],
    ],
    colWidths: [34, 38],
  };

  const cardsSheet: ExcelSheet = {
    name: "My Cards",
    headers: [
      "Card Name",
      "Issuer",
      "Type",
      "Rewards Program",
      "Currency",
      "Rounding Block",
      "Top Earn Rule",
    ],
    rows: workspace.cards.map((c) => {
      const prog = progMap.get(c.programId);
      const topCat = [...c.categories].sort(
        (a, b) => b.rate + b.deferredRate - (a.rate + a.deferredRate)
      )[0];
      return [
        c.name,
        c.issuer,
        c.cardCategory ?? "credit",
        prog?.name ?? "Points",
        c.currency,
        c.roundingMode === "exact" ? "Exact (no rounding)" : `${c.blockSize} ${c.currency} (${c.roundingMode})`,
        topCat
          ? `${topCat.label}: ${topCat.rate}x${topCat.deferredRate > 0 ? ` + ${topCat.deferredRate}x bonus` : ""}`
          : "",
      ];
    }),
  };

  const programsSheet: ExcelSheet = {
    name: "Loyalty Programs",
    headers: [
      "Program Name",
      "Short Name",
      "Category",
      "Unit",
      "Starting Balance",
      "Current Total Balance",
      "Valuation (cents/pt)",
      "Transfer Partners",
    ],
    rows: workspace.programs.map((p) => {
      const pm = summary?.programMetricsMap[p.id];
      return [
        p.name,
        p.shortName,
        p.programType,
        p.unitName,
        p.startingBalance,
        pm ? Math.round(pm.totalCurrentBalance) : p.startingBalance,
        p.valuationCpp,
        p.transferPartners.join(", "),
      ];
    }),
  };

  const purchasesSheet: ExcelSheet = {
    name: "Purchases",
    headers: [
      "Date",
      "Merchant",
      "Card Used",
      "Category",
      "Amount",
      "Currency",
      "Partner App",
      "Partner App Bonus Rate",
      "Notes",
    ],
    rows: workspace.transactions.map((tx) => {
      const card = cardMap.get(tx.cardId);
      const cat = card?.categories.find((c) => c.key === tx.categoryKey);
      return [
        tx.txDate,
        tx.merchant,
        card?.name ?? tx.cardId,
        cat?.label ?? tx.categoryKey,
        tx.amount,
        card?.currency ?? homeCurrency,
        tx.stackSource || "",
        tx.stackRate || 0,
        tx.notes || "",
      ];
    }),
  };

  const goalsSheet: ExcelSheet = {
    name: "Trip Goals",
    headers: ["Goal Name", "Program", "Target Points", "Target Date", "Notes"],
    rows: workspace.goals.map((g) => {
      const prog = progMap.get(g.programId);
      return [
        g.title,
        prog?.shortName ?? g.programId,
        g.targetPoints,
        g.targetDate || "",
        g.notes || "",
      ];
    }),
  };

  const bytes = buildWorkbookXlsxBytes([
    overviewSheet,
    cardsSheet,
    programsSheet,
    purchasesSheet,
    goalsSheet,
  ]);

  const blob = new Blob([bytes.buffer as ArrayBuffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `milepost-portfolio-${exportedDate}.xlsx`;
  a.click();
  URL.revokeObjectURL(url);
}
