// Minimal text-only PDF writer (Helvetica, A4, automatic wrapping and paging).
// Characters outside printable ASCII are replaced with "?" because the
// standard Type 1 fonts carry no Unicode mapping.

export interface PdfLine {
  text: string;
  bold?: boolean;
  size?: number;
}

const PAGE_WIDTH = 595;
const PAGE_HEIGHT = 842;
const MARGIN = 56;
const DEFAULT_SIZE = 11;

export function buildTextPdf(lines: PdfLine[]): Buffer {
  const pages = layout(lines);
  const objects: string[] = [];
  const add = (body: string) => {
    objects.push(body);
    return objects.length;
  };

  const catalogId = add("");
  const pagesId = add("");
  const regularFontId = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>");
  const boldFontId = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>");

  const pageIds = pages.map((ops) => {
    const content = ops.join("\n");
    const contentId = add(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
    return add(
      `<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${PAGE_WIDTH} ${PAGE_HEIGHT}] ` +
        `/Resources << /Font << /F1 ${regularFontId} 0 R /F2 ${boldFontId} 0 R >> >> ` +
        `/Contents ${contentId} 0 R >>`,
    );
  });

  objects[catalogId - 1] = `<< /Type /Catalog /Pages ${pagesId} 0 R >>`;
  objects[pagesId - 1] =
    `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pageIds.length} >>`;

  let output = "%PDF-1.4\n";
  const offsets: number[] = [];
  objects.forEach((body, index) => {
    offsets.push(output.length);
    output += `${index + 1} 0 obj\n${body}\nendobj\n`;
  });
  const xrefOffset = output.length;
  output += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  output += offsets.map((offset) => `${String(offset).padStart(10, "0")} 00000 n \n`).join("");
  output += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  return Buffer.from(output, "latin1");
}

function layout(lines: PdfLine[]): string[][] {
  const pages: string[][] = [[]];
  let y = PAGE_HEIGHT - MARGIN;

  for (const line of lines) {
    const size = line.size ?? DEFAULT_SIZE;
    const leading = size * 1.4;
    // Helvetica averages about half the font size per character.
    const maxChars = Math.max(Math.floor((PAGE_WIDTH - 2 * MARGIN) / (size * 0.5)), 10);
    const wrapped = wrap(sanitize(line.text), maxChars);

    for (const segment of wrapped) {
      if (y - leading < MARGIN) {
        pages.push([]);
        y = PAGE_HEIGHT - MARGIN;
      }
      y -= leading;
      pages[pages.length - 1].push(
        `BT /${line.bold ? "F2" : "F1"} ${size} Tf ${MARGIN} ${y.toFixed(1)} Td (${escape(segment)}) Tj ET`,
      );
    }
  }
  return pages;
}

function wrap(text: string, maxChars: number): string[] {
  if (text === "") return [""];
  const result: string[] = [];
  for (const paragraph of text.split("\n")) {
    let current = "";
    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
      let remaining = word;
      while (remaining.length > maxChars) {
        if (current) {
          result.push(current);
          current = "";
        }
        result.push(remaining.slice(0, maxChars));
        remaining = remaining.slice(maxChars);
      }
      const candidate = current ? `${current} ${remaining}` : remaining;
      if (candidate.length > maxChars) {
        result.push(current);
        current = remaining;
      } else {
        current = candidate;
      }
    }
    result.push(current);
  }
  return result;
}

function sanitize(text: string): string {
  return text
    .replace(/\r/g, "")
    .replace(/\t/g, "  ")
    .replace(/[^\x20-\x7E\n]/g, "?");
}

function escape(text: string): string {
  return text.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
}
