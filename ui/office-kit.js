// Cypher Office export: Word (.docx) from Docs, PowerPoint (.pptx) from Slides.
// Files are built here on the computer (no upload, no outside service). Google Docs and
// Google Slides open both formats when the file is uploaded to Drive.
(() => {
  const O = (window.OK = {});

  // ---------- zip (stored, no compression: every Office app and Google Drive reads it) ----------
  const CRC = new Uint32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc32 = (u8) => { let c = 0xffffffff; for (let i = 0; i < u8.length; i++) c = CRC[(c ^ u8[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const te = new TextEncoder();
  O.zip = (files) => {
    const parts = [], central = []; let off = 0;
    for (const [name, data] of files) {
      const nm = te.encode(name), body = typeof data === "string" ? te.encode(data) : data, crc = crc32(body);
      const h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true);
      h.setUint16(10, 0, true); h.setUint16(12, 0x21, true); h.setUint32(14, crc, true); h.setUint32(18, body.length, true);
      h.setUint32(22, body.length, true); h.setUint16(26, nm.length, true); h.setUint16(28, 0, true);
      parts.push(new Uint8Array(h.buffer), nm, body);
      const c = new DataView(new ArrayBuffer(46));
      c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(10, 0, true);
      c.setUint16(12, 0, true); c.setUint16(14, 0x21, true); c.setUint32(16, crc, true); c.setUint32(20, body.length, true); c.setUint32(24, body.length, true);
      c.setUint16(28, nm.length, true); c.setUint32(42, off, true);
      central.push(new Uint8Array(c.buffer), nm);
      off += 30 + nm.length + body.length;
    }
    const csize = central.reduce((a, b) => a + b.length, 0);
    const e = new DataView(new ArrayBuffer(22));
    e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, csize, true); e.setUint32(16, off, true);
    const all = [...parts, ...central, new Uint8Array(e.buffer)], out = new Uint8Array(all.reduce((a, b) => a + b.length, 0));
    let p = 0; for (const a of all) { out.set(a, p); p += a.length; }
    return out;
  };
  O.b64 = (u8) => { let s = ""; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); };

  const x = (s) => String(s ?? "").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const dataUrl = (src) => { const m = /^data:image\/(png|jpe?g|gif|webp);base64,(.+)$/i.exec(src || ""); if (!m) return null; const bin = atob(m[2]); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return { ext: m[1].toLowerCase().replace("jpeg", "jpg"), bytes: u }; };
  const hex = (c) => { const m = /rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(c || ""); if (m) return [m[1], m[2], m[3]].map((n) => (+n).toString(16).padStart(2, "0")).join("").toUpperCase(); const h = /^#([0-9a-f]{6})/i.exec(c || ""); return h ? h[1].toUpperCase() : ""; };

  // ---------- Word ----------
  // root: the Docs editor element (#ed); title: the doc title. Returns the .docx bytes.
  O.docx = (root, title, opts = {}) => {
    const rels = [], media = []; let relN = 10, numN = 0; const nums = []; let imgN = 0, chgN = 1;
    const cmIds = {}, cmLast = {}; for (const el of root.querySelectorAll(".cmt[data-c]")) cmLast[el.dataset.c] = el;
    const cmUsed = []; const cmNum = (id) => (id in cmIds ? cmIds[id] : (cmUsed.push(id), (cmIds[id] = cmUsed.length - 1)));
    const wdate = (a) => (/^\d{4}-\d\d-\d\dT\d\d:\d\d/.test(a || "") ? new Date(/Z$/.test(a) ? a : a + "Z").toISOString().slice(0, 19) + "Z" : new Date().toISOString().slice(0, 19) + "Z");
    const rel = (type, target, ext) => { const id = "rId" + relN++; rels.push(`<Relationship Id="${id}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/${type}" Target="${x(target)}"${ext ? ' TargetMode="External"' : ""}/>`); return id; };
    const body = [];
    const para = (runs, { style, num, lvl = 0, jc, shade, border, pageBreak } = {}) => {
      const pPr = [style ? `<w:pStyle w:val="${style}"/>` : "", num ? `<w:numPr><w:ilvl w:val="${lvl}"/><w:numId w:val="${num}"/></w:numPr>` : "",
        border ? `<w:pBdr><w:bottom w:val="single" w:sz="6" w:space="1" w:color="BFBFBF"/></w:pBdr>` : "", shade ? `<w:shd w:val="clear" w:color="auto" w:fill="${shade}"/>` : "",
        jc ? `<w:jc w:val="${jc}"/>` : "", pageBreak ? "<w:pageBreakBefore/>" : ""].join("");
      body.push(`<w:p>${pPr ? `<w:pPr>${pPr}</w:pPr>` : ""}${runs}</w:p>`);
    };
    const run = (text, f) => {
      if (!text) return "";
      const rPr = [f.b ? "<w:b/>" : "", f.i ? "<w:i/>" : "", f.u ? '<w:u w:val="single"/>' : "", f.s ? "<w:strike/>" : "", f.code ? '<w:rFonts w:ascii="Consolas" w:hAnsi="Consolas"/>' : "",
        f.font ? `<w:rFonts w:ascii="${x(f.font)}" w:hAnsi="${x(f.font)}" w:cs="${x(f.font)}"/>` : "", f.sz ? `<w:sz w:val="${f.sz}"/><w:szCs w:val="${f.sz}"/>` : "",
        f.sup ? '<w:vertAlign w:val="superscript"/>' : "", f.link ? '<w:rStyle w:val="Hyperlink"/>' : "", f.color ? `<w:color w:val="${f.color}"/>` : "", f.hl ? `<w:shd w:val="clear" w:color="auto" w:fill="${f.hl}"/>` : ""].join("");
      const tt = f.del ? "w:delText" : "w:t";
      return text.split("\n").map((t, i) => `${i ? "<w:r><w:br/></w:r>" : ""}<w:r>${rPr ? `<w:rPr>${rPr}</w:rPr>` : ""}<${tt} xml:space="preserve">${x(t)}</${tt}></w:r>`).join("");
    };
    const image = (img) => {
      const d = dataUrl(img.getAttribute("src")); if (!d) return "";
      const id = rel("image", `media/img${++imgN}.${d.ext}`); media.push([`word/media/img${imgN}.${d.ext}`, d.bytes]);
      let w = img.naturalWidth || img.width || 600, h = img.naturalHeight || img.height || 400; const max = 600; if (w > max) { h = (h * max) / w; w = max; }
      const cx = Math.round(w * 9525), cy = Math.round(h * 9525);
      return `<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${imgN}" name="Picture ${imgN}"/><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="${imgN}" name="img${imgN}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${id}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`;
    };
    // inline content of one block → runs
    const inline = (node, f = {}) => {
      let out = "";
      for (const n of node.childNodes) {
        if (n.nodeType === 3) { out += run(n.textContent.replace(/\s+/g, " "), f); continue; }
        if (n.nodeType !== 1) continue;
        const t = n.tagName.toLowerCase(), st = n.style || {};
        if (t === "br") { out += "<w:r><w:br/></w:r>"; continue; }
        if (t === "img") { out += image(n); continue; }
        if (n.getAttribute("contenteditable") === "false" && n.classList.contains("ci")) continue; // callout emoji
        if (["ul", "ol", "div", "p", "h1", "h2", "h3", "blockquote"].includes(t)) continue; // handled as blocks
        const g = { ...f };
        if (t === "b" || t === "strong" || /bold|[6-9]00/.test(st.fontWeight || "")) g.b = true;
        if (t === "i" || t === "em" || st.fontStyle === "italic") g.i = true;
        if (t === "u" || /underline/.test(st.textDecoration || "")) g.u = true;
        if (t === "s" || t === "strike" || t === "del" || /line-through/.test(st.textDecoration || "")) g.s = true;
        if (t === "code") g.code = true;
        if (t === "sup") g.sup = true;
        if (st.color) { const c = hex(st.color); if (c) g.color = c; }
        const fam = (st.fontFamily || (t === "font" && n.getAttribute("face")) || "").split(",")[0].replace(/["']/g, "").trim(); if (fam && !g.code) g.font = fam;
        const fs = /([\d.]+)(pt|px)/.exec(st.fontSize || ""); if (fs) g.sz = Math.round((fs[2] === "px" ? +fs[1] * 0.75 : +fs[1]) * 2);
        if (st.backgroundColor && !/transparent|rgba\(0, 0, 0, 0\)/.test(st.backgroundColor)) { const c = hex(st.backgroundColor); if (c) g.hl = c; }
        if ((t === "ins" || t === "del") && n.classList.contains("sg")) { out += `<w:${t} w:id="${chgN++}" w:author="${x(n.dataset.by || "Cypher")}" w:date="${wdate(n.dataset.at)}">${inline(n, t === "del" ? { ...g, del: true } : g)}</w:${t}>`; continue; }
        if (t === "span" && n.classList.contains("cmt") && n.dataset.c && opts.comments && opts.comments[n.dataset.c]) {
          const id = n.dataset.c, first = !(id in cmIds), num = cmNum(id);
          out += `${first ? `<w:commentRangeStart w:id="${num}"/>` : ""}${inline(n, g)}${cmLast[id] === n ? `<w:commentRangeEnd w:id="${num}"/><w:r><w:rPr><w:rStyle w:val="CommentReference"/></w:rPr><w:commentReference w:id="${num}"/></w:r>` : ""}`; continue;
        }
        if (t === "a" && /^https?:/.test(n.getAttribute("href") || "")) { const id = rel("hyperlink", n.getAttribute("href"), true); out += `<w:hyperlink r:id="${id}">${inline(n, { ...g, link: true })}</w:hyperlink>`; continue; }
        out += inline(n, g);
      }
      return out;
    };
    const jcOf = (el) => { const a = (el.style && el.style.textAlign) || el.getAttribute("align") || ""; return a === "center" ? "center" : a === "right" ? "right" : a === "justify" ? "both" : ""; };
    const list = (el, lvl, numId) => {
      for (const li of el.children) {
        if (li.tagName !== "LI") continue;
        para(inline(li), { style: "ListParagraph", num: numId, lvl, jc: jcOf(li) });
        for (const sub of li.children) if (sub.tagName === "UL" || sub.tagName === "OL") list(sub, Math.min(lvl + 1, 8), sub.tagName === "OL" ? newNum("ol") : numId);
      }
    };
    const newNum = (kind) => { numN++; nums.push({ id: numN, kind }); return numN; };
    const block = (el) => {
      if (el.nodeType === 3) { if (el.textContent.trim()) para(run(el.textContent, {})); return; }
      if (el.nodeType !== 1) return;
      const t = el.tagName.toLowerCase(), cl = el.classList;
      if (t === "h1" || t === "h2" || t === "h3") return para(inline(el), { style: "Heading" + t[1], jc: jcOf(el) });
      if (t === "p") return para(inline(el), { jc: jcOf(el) });
      if (t === "blockquote") return para(inline(el), { style: "Quote" });
      if (t === "ul" || t === "ol") return list(el, 0, newNum(t));
      if (t === "hr") return para("", { border: true });
      if (t === "pre") return para(run(el.textContent, { code: true }), { shade: "F2F2F2" });
      if (t === "img") return para(image(el));
      if (cl.contains("pagebreak")) return para("", { pageBreak: true });
      if (cl.contains("todo")) { const done = cl.contains("done") || el.querySelector(".cb.on,.cb.done"); const tx = el.querySelector(".tx") || el; return para(run(done ? "☑ " : "☐ ", {}) + inline(tx)); }
      if (cl.contains("callout")) { const tx = el.querySelector(":scope > .tx") || el; const kids = [...tx.childNodes]; let runs = ""; for (const k of kids) { if (k.nodeType === 1 && /^(P|UL|OL|DIV)$/.test(k.tagName)) { if (runs) para(runs, { shade: "F3F1EC" }), (runs = ""); if (k.classList?.contains("srcs")) { block(k); continue; } if (k.tagName === "P") para(inline(k), { shade: "F3F1EC" }); else block(k); } else runs += k.nodeType === 3 ? run(k.textContent, {}) : inline({ childNodes: [k] }); } if (runs) para(runs, { shade: "F3F1EC" }); return; }
      if (cl.contains("srcs")) { const b = el.querySelector(":scope > b"); if (b) para(run(b.textContent, { b: true })); const ol = el.querySelector("ol"); if (ol) list(ol, 0, newNum("ol")); return; }
      if (t === "table") {
        const trs = [...el.querySelectorAll("tr")], cols = Math.max(1, ...trs.map((tr) => tr.children.length)), colW = Math.floor(9360 / cols); // 6.5 in of text width
        const rows = trs.map((tr) => `<w:tr>${[...tr.children].map((td) => `<w:tc><w:tcPr><w:tcW w:w="${colW}" w:type="dxa"/>${td.tagName === "TH" ? '<w:shd w:val="clear" w:color="auto" w:fill="F3F1EC"/>' : ""}</w:tcPr><w:p>${inline(td, td.tagName === "TH" ? { b: true } : {})}</w:p></w:tc>`).join("")}</w:tr>`).join("");
        body.push(`<w:tbl><w:tblPr><w:tblStyle w:val="TableGrid"/><w:tblW w:w="${colW * cols}" w:type="dxa"/><w:tblLayout w:type="fixed"/></w:tblPr><w:tblGrid>${`<w:gridCol w:w="${colW}"/>`.repeat(cols)}</w:tblGrid>${rows}</w:tbl><w:p/>`); return;
      }
      // anything else (div, figure, …): its blocks in order
      const hasBlocks = [...el.children].some((c) => /^(P|H1|H2|H3|UL|OL|DIV|BLOCKQUOTE|HR|TABLE|PRE|FIGURE)$/.test(c.tagName));
      if (hasBlocks) { for (const c of el.childNodes) block(c); } else if (el.textContent.trim() || el.querySelector("img")) para(inline(el), { jc: jcOf(el) });
    };
    if (title) para(run(title, {}), { style: "Title" });
    for (const c of root.childNodes) block(c);
    if (!body.length) para("");

    const NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"';
    const page = opts.a4 ? '<w:pgSz w:w="11906" w:h="16838"/>' : '<w:pgSz w:w="12240" w:h="15840"/>';
    // header and footer (optional): text, plus "Page N" in the footer when page numbers are on
    const hdrText = String(opts.header || "").trim(), ftrText = String(opts.footer || "").trim(), pageNums = !!opts.pageNumbers;
    const hasHdr = !!hdrText, hasFtr = !!ftrText || pageNums;
    const hfPara = (text, num) => `<w:p><w:pPr><w:jc w:val="${num && !text ? "center" : "left"}"/></w:pPr>${text ? `<w:r><w:rPr><w:color w:val="666666"/><w:sz w:val="18"/></w:rPr><w:t xml:space="preserve">${x(text)}${num ? "    " : ""}</w:t></w:r>` : ""}${num ? `<w:r><w:rPr><w:color w:val="666666"/><w:sz w:val="18"/></w:rPr><w:t xml:space="preserve">Page </w:t></w:r><w:fldSimple w:instr=" PAGE "><w:r><w:rPr><w:color w:val="666666"/><w:sz w:val="18"/></w:rPr><w:t>1</w:t></w:r></w:fldSimple>` : ""}</w:p>`;
    const headerXml = hasHdr ? `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:hdr ${NS}>${hfPara(hdrText, false)}</w:hdr>` : "";
    const footerXml = hasFtr ? `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:ftr ${NS}>${hfPara(ftrText, pageNums)}</w:ftr>` : "";
    const hfRefs = (hasHdr ? '<w:headerReference w:type="default" r:id="rIdHdr1"/>' : "") + (hasFtr ? '<w:footerReference w:type="default" r:id="rIdFtr1"/>' : "");
    const doc = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document ${NS}><w:body>${body.join("")}<w:sectPr>${hfRefs}${page}<w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="720" w:footer="720" w:gutter="0"/></w:sectPr></w:body></w:document>`;
    const font = opts.font === "serif" ? "Georgia" : opts.font === "mono" ? "Consolas" : "Calibri";
    const head = opts.font === "mono" ? "Consolas" : "Georgia";
    const styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
<w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="${font}" w:hAnsi="${font}" w:cs="${font}" w:eastAsia="${font}"/><w:sz w:val="22"/><w:szCs w:val="22"/><w:lang w:val="en-US"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="140" w:line="300" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>
<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>
<w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:spacing w:after="240"/></w:pPr><w:rPr><w:rFonts w:ascii="${head}" w:hAnsi="${head}"/><w:sz w:val="52"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/><w:spacing w:before="360" w:after="120"/><w:outlineLvl w:val="0"/></w:pPr><w:rPr><w:b/><w:sz w:val="36"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/><w:spacing w:before="300" w:after="100"/><w:outlineLvl w:val="1"/></w:pPr><w:rPr><w:b/><w:sz w:val="30"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Heading3"><w:name w:val="heading 3"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/><w:spacing w:before="240" w:after="80"/><w:outlineLvl w:val="2"/></w:pPr><w:rPr><w:b/><w:sz w:val="26"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Quote"><w:name w:val="Quote"/><w:basedOn w:val="Normal"/><w:qFormat/><w:pPr><w:ind w:left="567"/><w:pBdr><w:left w:val="single" w:sz="18" w:space="8" w:color="E0863C"/></w:pBdr></w:pPr><w:rPr><w:i/><w:color w:val="555555"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="ListParagraph"><w:name w:val="List Paragraph"/><w:basedOn w:val="Normal"/><w:qFormat/><w:pPr><w:spacing w:after="60"/><w:contextualSpacing/></w:pPr></w:style>
<w:style w:type="character" w:styleId="Hyperlink"><w:name w:val="Hyperlink"/><w:rPr><w:color w:val="1F5FBF"/><w:u w:val="single"/></w:rPr></w:style>
<w:style w:type="table" w:styleId="TableGrid"><w:name w:val="Table Grid"/><w:tblPr><w:tblBorders><w:top w:val="single" w:sz="4" w:color="BFBFBF"/><w:left w:val="single" w:sz="4" w:color="BFBFBF"/><w:bottom w:val="single" w:sz="4" w:color="BFBFBF"/><w:right w:val="single" w:sz="4" w:color="BFBFBF"/><w:insideH w:val="single" w:sz="4" w:color="BFBFBF"/><w:insideV w:val="single" w:sz="4" w:color="BFBFBF"/></w:tblBorders><w:tblCellMar><w:left w:w="108" w:type="dxa"/><w:right w:w="108" w:type="dxa"/></w:tblCellMar></w:tblPr></w:style>
</w:styles>`;
    const lvls = (kind) => Array.from({ length: 9 }, (_, i) => kind === "ol"
      ? `<w:lvl w:ilvl="${i}"><w:start w:val="1"/><w:numFmt w:val="${["decimal", "lowerLetter", "lowerRoman"][i % 3]}"/><w:lvlText w:val="%${i + 1}."/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="${720 + i * 360}" w:hanging="360"/></w:pPr></w:lvl>`
      : `<w:lvl w:ilvl="${i}"><w:start w:val="1"/><w:numFmt w:val="bullet"/><w:lvlText w:val="${["•", "◦", "▪"][i % 3]}"/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="${720 + i * 360}" w:hanging="360"/></w:pPr></w:lvl>`).join("");
    const numbering = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:numbering xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">${nums.map((n) => `<w:abstractNum w:abstractNumId="${n.id}"><w:multiLevelType w:val="hybridMultilevel"/>${lvls(n.kind)}</w:abstractNum>`).join("")}${nums.map((n) => `<w:num w:numId="${n.id}"><w:abstractNumId w:val="${n.id}"/></w:num>`).join("")}</w:numbering>`;
    const hasCm = cmUsed.length > 0;
    const commentsXml = hasCm ? `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:comments xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">${cmUsed.map((id, i) => { const c = opts.comments[id]; const msgs = (c.thread && c.thread.length ? c.thread : [{ by: "Cypher", at: c.at, text: "(no text)" }]); const m0 = msgs[0];
      // one Word comment per thread: the first message, then each reply as "Name: text"
      return `<w:comment w:id="${i}" w:author="${x(m0.by || "Cypher")}" w:date="${wdate(m0.at)}" w:initials="${x(String(m0.by || "C").slice(0, 2))}">${msgs.map((m, j) => `<w:p><w:r><w:t xml:space="preserve">${x(j ? `${m.by || "Someone"}: ${m.text}` : m.text)}</w:t></w:r></w:p>`).join("")}</w:comment>`; }).join("")}</w:comments>` : "";
    const docRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/numbering" Target="numbering.xml"/>${hasCm ? '<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/comments" Target="comments.xml"/>' : ""}${hasHdr ? '<Relationship Id="rIdHdr1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/header" Target="header1.xml"/>' : ""}${hasFtr ? '<Relationship Id="rIdFtr1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/>' : ""}${rels.join("")}</Relationships>`;
    const exts = [...new Set(media.map(([n]) => n.split(".").pop()))];
    const types = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${exts.map((e) => `<Default Extension="${e}" ContentType="image/${e === "jpg" ? "jpeg" : e}"/>`).join("")}<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/numbering.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml"/>${hasHdr ? '<Override PartName="/word/header1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/>' : ""}${hasFtr ? '<Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/>' : ""}<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>${hasCm ? '<Override PartName="/word/comments.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.comments+xml"/>' : ""}</Types>`;
    const now = new Date().toISOString().replace(/\.\d+Z$/, "Z");
    const core = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${x(title || "")}</dc:title><dc:creator>Cypher Docs</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">${now}</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">${now}</dcterms:modified></cp:coreProperties>`;
    const rootRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>`;
    return O.zip([["[Content_Types].xml", types], ["_rels/.rels", rootRels], ["docProps/core.xml", core], ["word/document.xml", doc], ["word/styles.xml", styles], ["word/numbering.xml", numbering], ["word/_rels/document.xml.rels", docRels], ...(hasCm ? [["word/comments.xml", commentsXml]] : []), ...(hasHdr ? [["word/header1.xml", headerXml]] : []), ...(hasFtr ? [["word/footer1.xml", footerXml]] : []), ...media]);
  };

  // ---------- PowerPoint ----------
  // deck: a Cypher Slides deck; K: the Cloud kit (renders slides). Text stays editable text boxes, photos stay
  // pictures; each slide's background, shapes, charts and icons are drawn into one picture behind them.
  const EMU = 9525; // per CSS pixel; a 1280x720 slide is exactly a 16:9 PowerPoint slide
  const svgToPng = (node, W, H, scale) => new Promise((res) => {
    const xml = new XMLSerializer().serializeToString(node);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W * scale}" height="${H * scale}"><foreignObject width="100%" height="100%"><div xmlns="http://www.w3.org/1999/xhtml" style="transform:scale(${scale});transform-origin:0 0;width:${W}px;height:${H}px">${xml}</div></foreignObject></svg>`;
    const img = new Image();
    img.onload = () => { const c = document.createElement("canvas"); c.width = W * scale; c.height = H * scale; const g = c.getContext("2d"); try { g.drawImage(img, 0, 0); c.toBlob(async (b) => res(b ? new Uint8Array(await b.arrayBuffer()) : null), "image/png"); } catch { res(null); } };
    img.onerror = () => res(null);
    img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  });
  const imgSize = (src) => new Promise((res) => { const i = new Image(); i.onload = () => res([i.naturalWidth, i.naturalHeight]); i.onerror = () => res([0, 0]); i.src = src; });
  const paras = (html) => {
    const d = document.createElement("div"); d.innerHTML = String(html || "");
    const out = []; let cur = { bullet: false, runs: [] };
    const push = () => { out.push(cur); cur = { bullet: false, runs: [] }; };
    const walk = (n, f) => {
      for (const c of n.childNodes) {
        if (c.nodeType === 3) { if (c.textContent) cur.runs.push({ t: c.textContent.replace(/\s+/g, " "), ...f }); continue; }
        if (c.nodeType !== 1) continue;
        const t = c.tagName.toLowerCase();
        if (t === "br") { push(); continue; }
        if (t === "li") { if (cur.runs.length) push(); cur.bullet = true; walk(c, f); push(); continue; }
        if (t === "div" || t === "p") { if (cur.runs.length) push(); walk(c, f); push(); continue; }
        const g = { ...f }; if (t === "b" || t === "strong") g.b = 1; if (t === "i" || t === "em") g.i = 1; if (t === "u") g.u = 1;
        walk(c, g);
      }
    };
    walk(d, {}); if (cur.runs.length || !out.length) push();
    return out.filter((p, i) => p.runs.some((r) => r.t.trim()) || (i && i < out.length - 1));
  };
  O.pptx = async (deck, K, onStep = () => {}) => {
    const W = K.W, H = K.H, slidesXml = [], media = []; let mediaN = 0;
    for (let si = 0; si < deck.slides.length; si++) {
      onStep(si + 1, deck.slides.length);
      const slide = deck.slides[si], rels = [], shapes = []; let id = 2, rN = 2;
      const addMedia = (bytes, ext) => { const name = `img${++mediaN}.${ext}`; media.push([`ppt/media/${name}`, bytes]); const rid = "rId" + rN++; rels.push(`<Relationship Id="${rid}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/${name}"/>`); return rid; };
      const pic = (rid, xx, yy, ww, hh, rot = 0, crop = "") => `<p:pic><p:nvPicPr><p:cNvPr id="${id++}" name="Picture ${id}"/><p:cNvPicPr><a:picLocks noChangeAspect="1"/></p:cNvPicPr><p:nvPr/></p:nvPicPr><p:blipFill><a:blip r:embed="${rid}"/>${crop}<a:stretch><a:fillRect/></a:stretch></p:blipFill><p:spPr><a:xfrm${rot ? ` rot="${Math.round(rot * 60000)}"` : ""}><a:off x="${Math.round(xx * EMU)}" y="${Math.round(yy * EMU)}"/><a:ext cx="${Math.round(ww * EMU)}" cy="${Math.round(hh * EMU)}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr></p:pic>`;
      // 1. background picture: everything except text, photos and video
      const bgSlide = { ...slide, els: (slide.els || []).filter((e) => !["text", "image", "video"].includes(e.type)) };
      K.thumbMode = true; const node = K.renderSlide(bgSlide, { scale: 1 }); K.thumbMode = false;
      node.style.transform = "none";
      const png = await svgToPng(node, W, H, 1.5);
      if (png) shapes.push(pic(addMedia(png, "png"), 0, 0, W, H));
      // 2. photos and video posters, in their stacking order with text
      for (const e of [...(slide.els || [])].sort((a, b) => (a.z || 1) - (b.z || 1))) {
        if ((e.type === "image" && e.src) || (e.type === "video" && e.poster)) {
          const d = dataUrl(e.type === "image" ? e.src : e.poster); if (!d) continue;
          let crop = "";
          if ((e.fit || "cover") === "cover") { const [nw, nh] = await imgSize(e.type === "image" ? e.src : e.poster); if (nw && nh) { const fr = e.w / e.h, ir = nw / nh; if (ir > fr) { const c = Math.round(((1 - fr / ir) / 2) * 100000); crop = `<a:srcRect l="${c}" r="${c}"/>`; } else if (ir < fr) { const c = Math.round(((1 - ir / fr) / 2) * 100000); crop = `<a:srcRect t="${c}" b="${c}"/>`; } } }
          shapes.push(pic(addMedia(d.bytes, d.ext), e.x, e.y, e.w, e.h, e.rot, crop));
        } else if (e.type === "text") {
          const col = hex(e.color) || "FFFFFF", sz = Math.max(100, Math.round((e.size || 24) * 75)), bold = (e.weight || 400) >= 600;
          const algn = { center: "ctr", right: "r", justify: "just" }[e.align] || "l", anchor = { middle: "ctr", center: "ctr", bottom: "b" }[e.valign] || "t";
          const face = x(String(e.font || "Calibri").split(",")[0].replace(/["']/g, ""));
          const ps = paras(e.html).map((p) => `<a:p><a:pPr algn="${algn}"${p.bullet ? ' marL="342900" indent="-342900"' : ""}>${e.lh ? `<a:lnSpc><a:spcPct val="${Math.round(e.lh * 100000)}"/></a:lnSpc>` : ""}${p.bullet ? '<a:buChar char="•"/>' : "<a:buNone/>"}</a:pPr>${p.runs.map((r) => `<a:r><a:rPr lang="en-US" sz="${sz}" b="${bold || r.b ? 1 : 0}" i="${r.i ? 1 : 0}"${r.u ? ' u="sng"' : ""}${e.upper ? ' cap="all"' : ""}${e.ls ? ` spc="${Math.round(e.ls * (e.size || 24) * 75)}"` : ""} dirty="0"><a:solidFill><a:srgbClr val="${col}"/></a:solidFill><a:latin typeface="${face}"/><a:cs typeface="${face}"/></a:rPr><a:t>${x(r.t)}</a:t></a:r>`).join("")}</a:p>`).join("") || "<a:p/>";
          shapes.push(`<p:sp><p:nvSpPr><p:cNvPr id="${id++}" name="Text ${id}"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm${e.rot ? ` rot="${Math.round(e.rot * 60000)}"` : ""}><a:off x="${Math.round(e.x * EMU)}" y="${Math.round(e.y * EMU)}"/><a:ext cx="${Math.round(e.w * EMU)}" cy="${Math.round(e.h * EMU)}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:noFill/></p:spPr><p:txBody><a:bodyPr wrap="square" lIns="0" tIns="0" rIns="0" bIns="0" anchor="${anchor}"><a:normAutofit/></a:bodyPr><a:lstStyle/>${ps}</p:txBody></p:sp>`);
        }
      }
      slidesXml.push({
        xml: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"><p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/>${shapes.join("")}</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>`,
        rels: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>${rels.join("")}</Relationships>`,
      });
    }
    const n = slidesXml.length, cx = W * EMU, cy = H * EMU;
    const NSP = 'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"';
    const pres = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><p:presentation ${NSP} saveSubsetFonts="1"><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst><p:sldIdLst>${slidesXml.map((_, i) => `<p:sldId id="${256 + i}" r:id="rId${i + 3}"/>`).join("")}</p:sldIdLst><p:sldSz cx="${cx}" cy="${cy}"/><p:notesSz cx="6858000" cy="9144000"/><p:defaultTextStyle><a:defPPr><a:defRPr lang="en-US"/></a:defPPr></p:defaultTextStyle></p:presentation>`;
    const presRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="slideMasters/slideMaster1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="theme/theme1.xml"/>${slidesXml.map((_, i) => `<Relationship Id="rId${i + 3}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide${i + 1}.xml"/>`).join("")}</Relationships>`;
    const spTree = '<p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/></p:spTree>';
    const master = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><p:sldMaster ${NSP}><p:cSld><p:bg><p:bgRef idx="1001"><a:schemeClr val="bg1"/></p:bgRef></p:bg>${spTree}</p:cSld><p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/><p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst><p:txStyles><p:titleStyle><a:lvl1pPr><a:defRPr sz="4400"/></a:lvl1pPr></p:titleStyle><p:bodyStyle><a:lvl1pPr><a:defRPr sz="2400"/></a:lvl1pPr></p:bodyStyle><p:otherStyle><a:lvl1pPr><a:defRPr sz="1800"/></a:lvl1pPr></p:otherStyle></p:txStyles></p:sldMaster>`;
    const masterRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="../theme/theme1.xml"/></Relationships>`;
    const layout = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><p:sldLayout ${NSP} type="blank" preserve="1"><p:cSld name="Blank">${spTree}</p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sldLayout>`;
    const layoutRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="../slideMasters/slideMaster1.xml"/></Relationships>`;
    const clr = (n2, v) => `<a:${n2}><a:srgbClr val="${v}"/></a:${n2}>`;
    const fontScheme = '<a:fontScheme name="Cypher"><a:majorFont><a:latin typeface="Georgia"/><a:ea typeface=""/><a:cs typeface=""/></a:majorFont><a:minorFont><a:latin typeface="Calibri"/><a:ea typeface=""/><a:cs typeface=""/></a:minorFont></a:fontScheme>';
    const fill3 = '<a:solidFill><a:schemeClr val="phClr"/></a:solidFill>';
    const ln = '<a:ln w="9525"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln>';
    const theme = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="Cypher"><a:themeElements><a:clrScheme name="Cypher">${clr("dk1", "000000")}${clr("lt1", "FFFFFF")}${clr("dk2", "1F1F24")}${clr("lt2", "EEEAE2")}${clr("accent1", "E0863C")}${clr("accent2", "4F7CFF")}${clr("accent3", "2FB27A")}${clr("accent4", "C3A6FF")}${clr("accent5", "FF4FA1")}${clr("accent6", "FFD34D")}${clr("hlink", "1F5FBF")}${clr("folHlink", "7A5CFF")}</a:clrScheme>${fontScheme}<a:fmtScheme name="Cypher"><a:fillStyleLst>${fill3}${fill3}${fill3}</a:fillStyleLst><a:lnStyleLst>${ln}${ln}${ln}</a:lnStyleLst><a:effectStyleLst><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle></a:effectStyleLst><a:bgFillStyleLst>${fill3}${fill3}${fill3}</a:bgFillStyleLst></a:fmtScheme></a:themeElements></a:theme>`;
    const exts = [...new Set(media.map(([nm]) => nm.split(".").pop()))];
    const types = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${exts.map((e) => `<Default Extension="${e}" ContentType="image/${e === "jpg" ? "jpeg" : e}"/>`).join("")}<Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/><Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideMaster+xml"/><Override PartName="/ppt/slideLayouts/slideLayout1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideLayout+xml"/><Override PartName="/ppt/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/>${slidesXml.map((_, i) => `<Override PartName="/ppt/slides/slide${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>`).join("")}</Types>`;
    const rootRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="ppt/presentation.xml"/></Relationships>`;
    return O.zip([["[Content_Types].xml", types], ["_rels/.rels", rootRels], ["ppt/presentation.xml", pres], ["ppt/_rels/presentation.xml.rels", presRels],
      ["ppt/slideMasters/slideMaster1.xml", master], ["ppt/slideMasters/_rels/slideMaster1.xml.rels", masterRels], ["ppt/slideLayouts/slideLayout1.xml", layout], ["ppt/slideLayouts/_rels/slideLayout1.xml.rels", layoutRels], ["ppt/theme/theme1.xml", theme],
      ...slidesXml.flatMap((sx, i) => [[`ppt/slides/slide${i + 1}.xml`, sx.xml], [`ppt/slides/_rels/slide${i + 1}.xml.rels`, sx.rels]]), ...media]);
  };

  // ---------- open a Word file ----------
  const unzip = async (u8) => {
    const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength); let e = u8.length - 22;
    while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--;
    if (e < 0) throw new Error("not a Word file");
    const count = dv.getUint16(e + 10, true); let p = dv.getUint32(e + 16, true); const out = {};
    for (let i = 0; i < count; i++) {
      const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true), nlen = dv.getUint16(p + 28, true), xlen = dv.getUint16(p + 30, true), clen = dv.getUint16(p + 32, true), loc = dv.getUint32(p + 42, true);
      const name = new TextDecoder().decode(u8.subarray(p + 46, p + 46 + nlen)); p += 46 + nlen + xlen + clen;
      const start = loc + 30 + dv.getUint16(loc + 26, true) + dv.getUint16(loc + 28, true), raw = u8.subarray(start, start + csize);
      out[name] = method === 0 ? raw : method === 8 ? raw : null; out[name] && (out[name].method = method);
    }
    const read = async (name) => { const r = out[name]; if (!r) return null; if (r.method === 0) return r; const s = new Blob([r]).stream().pipeThrough(new DecompressionStream("deflate-raw")); return new Uint8Array(await new Response(s).arrayBuffer()); };
    return { names: Object.keys(out), read };
  };
  const W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
  O.fromDocx = async (u8) => {
    const z = await unzip(u8); const txt = async (n) => { const b = await z.read(n); return b ? new TextDecoder().decode(b) : ""; };
    const xml = (s) => new DOMParser().parseFromString(s, "application/xml");
    const docX = xml(await txt("word/document.xml")); if (!docX.getElementsByTagNameNS(W, "body")[0]) throw new Error("no document inside");
    const rels = {}; for (const r of xml(await txt("word/_rels/document.xml.rels") || "<r/>").getElementsByTagName("Relationship")) rels[r.getAttribute("Id")] = { target: r.getAttribute("Target"), ext: r.getAttribute("TargetMode") === "External" };
    const stX = xml(await txt("word/styles.xml") || "<r/>"), styleName = {}, styleNum = {};
    for (const st of stX.getElementsByTagNameNS(W, "style")) { const sid = st.getAttributeNS(W, "styleId"); const nm = st.getElementsByTagNameNS(W, "name")[0]; styleName[sid] = (nm && nm.getAttributeNS(W, "val") || "").toLowerCase(); const np = st.getElementsByTagNameNS(W, "numPr")[0]; if (np) styleNum[sid] = np; }
    const dRpr = stX.getElementsByTagNameNS(W, "rPrDefault")[0]; const dSz = dRpr && dRpr.getElementsByTagNameNS(W, "sz")[0]; const defSz = dSz ? dSz.getAttributeNS(W, "val") : "22";
    const dFont = dRpr && dRpr.getElementsByTagNameNS(W, "rFonts")[0]; const defFont = dFont ? (dFont.getAttributeNS(W, "ascii") || "") : "";
    // numId → is it a numbered (not bullet) list, per level
    const numX = xml(await txt("word/numbering.xml") || "<r/>"), absFmt = {}, numAbs = {};
    for (const a of numX.getElementsByTagNameNS(W, "abstractNum")) { const id = a.getAttributeNS(W, "abstractNumId"); absFmt[id] = {}; for (const l of a.getElementsByTagNameNS(W, "lvl")) { const f = l.getElementsByTagNameNS(W, "numFmt")[0]; absFmt[id][l.getAttributeNS(W, "ilvl")] = f ? f.getAttributeNS(W, "val") : "bullet"; } }
    for (const n of numX.getElementsByTagNameNS(W, "num")) { const a = n.getElementsByTagNameNS(W, "abstractNumId")[0]; numAbs[n.getAttributeNS(W, "numId")] = a && a.getAttributeNS(W, "val"); }
    const ordered = (numId, lvl) => { const f = (absFmt[numAbs[numId]] || {})[lvl] || "bullet"; return f !== "bullet" && f !== "none"; };
    const kid = (el, tag) => { for (const c of el.children) if (c.localName === tag) return c; return null; };
    const val = (el, tag) => { const k = el && kid(el, tag); return k ? k.getAttributeNS(W, "val") ?? "" : null; };
    const media = {};
    // Word comments → Cypher comment threads
    const comments = {}, openCm = [];
    for (const c of xml(await txt("word/comments.xml") || "<r/>").getElementsByTagNameNS(W, "comment")) {
      const id = "wc" + c.getAttributeNS(W, "id"), by = (c.getAttributeNS(W, "author") || "Someone").slice(0, 60), at = (c.getAttributeNS(W, "date") || "").slice(0, 20);
      const paras = [...c.getElementsByTagNameNS(W, "p")].map((pp) => [...pp.getElementsByTagNameNS(W, "t")].map((t) => t.textContent).join("")).filter((t) => t.trim());
      const thread = paras.map((t, j) => { const m = j ? /^([^:]{1,40}):\s+([\s\S]+)$/.exec(t) : null; return m ? { by: m[1], at, text: m[2].slice(0, 2000) } : { by, at, text: t.slice(0, 2000) }; });
      comments[id] = { id, quote: "", thread, resolved: false, at };
    }
    const imgData = async (rid) => { const r = rels[rid]; if (!r) return ""; const path = "word/" + r.target.replace(/^\/?word\//, "").replace(/^\.\//, ""); if (media[path]) return media[path]; const b = await z.read(path); if (!b) return ""; const ext = path.split(".").pop().toLowerCase(); const mime = { png: "png", jpg: "jpeg", jpeg: "jpeg", gif: "gif", webp: "webp" }[ext]; if (!mime) return ""; return (media[path] = `data:image/${mime};base64,` + O.b64(b)); };
    const k_text = (h) => h.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&emsp;/g, " ");
    const e = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
    const runsOf = async (p) => {
      let h = "";
      for (const c of p.children) {
        if (c.localName === "commentRangeStart") { const id = "wc" + c.getAttributeNS(W, "id"); if (comments[id]) openCm.push(id); continue; }
        if (c.localName === "commentRangeEnd") { const id = "wc" + c.getAttributeNS(W, "id"); const i = openCm.indexOf(id); if (i >= 0) openCm.splice(i, 1); continue; }
        if (c.localName === "hyperlink") { const r = rels[c.getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships", "id")]; const inner = await runsOf(c); h += r && r.ext && /^https?:/.test(r.target) ? `<a href="${e(r.target)}">${inner}</a>` : inner; continue; }
        if ((c.localName === "ins" || c.localName === "del") && c.namespaceURI === W) { const inner = await runsOf(c); if (!inner) continue; const by = e((c.getAttributeNS(W, "author") || "Someone").slice(0, 60)), at = (c.getAttributeNS(W, "date") || "").slice(0, 20).replace(/[^\w:.-]/g, ""); h += `<${c.localName} class="sg" data-s="w${c.getAttributeNS(W, "id") || Math.random().toString(36).slice(2, 8)}" data-by="${by}" data-at="${at}">${inner}</${c.localName}>`; continue; }
        if (c.localName === "smartTag" || c.localName === "sdt" || c.localName === "sdtContent") { h += await runsOf(c.localName === "sdt" ? kid(c, "sdtContent") || c : c); continue; }
        if (c.localName !== "r") continue;
        const pr = kid(c, "rPr"); let t = "";
        for (const k of c.children) {
          if (k.localName === "t" || k.localName === "delText") t += e(k.textContent);
          else if (k.localName === "tab") t += "&emsp;";
          else if (k.localName === "noBreakHyphen") t += "‑";
          else if (k.localName === "sym") { const ch = k.getAttributeNS(W, "char"); if (ch) t += e(String.fromCharCode(parseInt(ch, 16) & 0xffff)); }
          else if (k.localName === "br") t += k.getAttributeNS(W, "type") === "page" ? "\u0000PB\u0000" : "<br>";
          else if (k.localName === "drawing" || k.localName === "pict") { const bl = k.getElementsByTagNameNS("*", "blip")[0] || k.getElementsByTagNameNS("*", "imagedata")[0]; const rid = bl && (bl.getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships", "embed") || bl.getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships", "id")); const src = rid && (await imgData(rid)); if (src) t += `<img alt="" src="${src}">`; }
        }
        if (!t) continue;
        if (pr) {
          const st = []; const font = kid(pr, "rFonts"); const fam = font && (font.getAttributeNS(W, "ascii") || font.getAttributeNS(W, "hAnsi")); if (fam && fam !== defFont) st.push(`font-family:'${e(fam)}'`);
          const sz = val(pr, "sz"); if (sz && sz !== defSz) st.push(`font-size:${+sz / 2}pt`);
          const col = val(pr, "color"); if (col && /^[0-9A-F]{6}$/i.test(col) && col.toUpperCase() !== "000000") st.push(`color:#${col}`);
          const hl = val(pr, "highlight"); if (hl && hl !== "none") st.push(`background-color:${{ yellow: "#ffd34d77", green: "#7ee08a77", cyan: "#7cc4ff77", magenta: "#ff9ccf77" }[hl] || "#ffd34d77"}`);
          if (st.length) t = `<span style="${st.join(";")}">${t}</span>`;
          const on = (tag) => { const v = val(pr, tag); return v !== null && v !== "0" && v !== "false" && v !== "none"; };
          if (on("b")) t = `<b>${t}</b>`; if (on("i")) t = `<i>${t}</i>`; if (on("u")) t = `<u>${t}</u>`; if (on("strike")) t = `<s>${t}</s>`;
          if (val(pr, "vertAlign") === "superscript") t = `<sup>${t}</sup>`; if (val(pr, "vertAlign") === "subscript") t = `<sub>${t}</sub>`;
        }
        for (const id of openCm) { t = `<span class="cmt" data-c="${id}">${t}</span>`; comments[id].quote = (comments[id].quote + k_text(t)).slice(0, 300); }
        h += t;
      }
      return h;
    };
    let html = "", title = "", listStack = [];
    const closeLists = (to = 0) => { while (listStack.length > to) html += `</li></${listStack.pop().tag}>`; };
    const body = docX.getElementsByTagNameNS(W, "body")[0];
    for (const el of body.children) {
      if (el.localName === "tbl") {
        closeLists();
        let t = "<table><tbody>";
        for (const tr of el.children) { if (tr.localName !== "tr") continue; t += "<tr>"; for (const tc of tr.children) { if (tc.localName !== "tc") continue; const cells = []; for (const p of tc.children) if (p.localName === "p") cells.push(await runsOf(p)); t += `<td>${cells.join("<br>") || "<br>"}</td>`; } t += "</tr>"; }
        html += t + "</tbody></table>"; continue;
      }
      if (el.localName !== "p") continue;
      const pPr = kid(el, "pPr"); const sid = val(pPr, "pStyle") || ""; const sname = styleName[sid] || sid.toLowerCase();
      let inner = await runsOf(el);
      const pbBefore = pPr && kid(pPr, "pageBreakBefore");
      const parts = inner.split("\u0000PB\u0000");
      const jc = val(pPr, "jc"); const align = jc === "center" ? "center" : jc === "right" || jc === "end" ? "right" : jc === "both" ? "justify" : "";
      const sty = align ? ` style="text-align:${align}"` : "";
      let numPr = pPr && kid(pPr, "numPr");
      if (!numPr && styleNum[sid]) numPr = styleNum[sid];
      const styleList = !numPr && /^list (bullet|number)/.exec(sname);
      if (pbBefore) { closeLists(); html += '<div class="pagebreak" contenteditable="false"></div>'; }
      for (let pi = 0; pi < parts.length; pi++) {
        if (pi) { closeLists(); html += '<div class="pagebreak" contenteditable="false"></div>'; }
        inner = parts[pi];
        if ((numPr || styleList) && !/^\s*$/.test(inner)) {
          if (styleList) { const tag = styleList[1] === "number" ? "ol" : "ul"; if (listStack.length && listStack[0].tag !== tag) closeLists(); if (listStack.length) html += `</li><li${sty}>${inner}`; else { html += `<${tag}><li${sty}>${inner}`; listStack.push({ tag }); } continue; }
          const lvl = +(val(numPr, "ilvl") || 0), numId = val(numPr, "numId") || "0", tag = ordered(numId, lvl) ? "ol" : "ul";
          if (listStack.length > lvl + 1) closeLists(lvl + 1);
          if (listStack.length === lvl + 1 && listStack[lvl].tag !== tag) closeLists(lvl);
          if (listStack.length === lvl + 1) html += `</li><li${sty}>${inner}`;
          else { while (listStack.length < lvl + 1) { html += `<${tag}><li${listStack.length === lvl ? sty : ""}>`; listStack.push({ tag }); } html += inner; }
          continue;
        }
        closeLists();
        if (/^title$/.test(sname) && !title && !html) { title = inner.replace(/<[^>]+>/g, "").trim(); continue; }
        if (/^heading 1$|^title$/.test(sname)) html += `<h1${sty}>${inner || "<br>"}</h1>`;
        else if (/^heading 2$|^subtitle$/.test(sname)) html += `<h2${sty}>${inner || "<br>"}</h2>`;
        else if (/^heading [3-9]$/.test(sname)) html += `<h3${sty}>${inner || "<br>"}</h3>`;
        else if (/quote/.test(sname)) html += `<blockquote>${inner || "<br>"}</blockquote>`;
        else if (inner.trim()) html += `<p${sty}>${inner}</p>`;
      }
    }
    closeLists();
    for (const id of Object.keys(comments)) if (!html.includes(`data-c="${id}"`)) delete comments[id];
    return { title, html, comments };
  };
})();
