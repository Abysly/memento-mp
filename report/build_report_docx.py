"""Build an editable academic DOCX from the report Markdown."""
from pathlib import Path
import re
from docx import Document
from docx.shared import Inches, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_CELL_VERTICAL_ALIGNMENT
from docx.oxml import OxmlElement
from docx.oxml.ns import qn

ROOT = Path(__file__).resolve().parent
SOURCE = ROOT / "Memento_Mini_Project_Report.md"
OUTPUT = ROOT / "Memento_Mini_Project_Report.docx"
doc = Document()
sec = doc.sections[0]
sec.page_width, sec.page_height = Inches(8.27), Inches(11.69)
sec.top_margin, sec.bottom_margin = Inches(.75), Inches(.72)
sec.left_margin, sec.right_margin = Inches(.78), Inches(.78)

styles = doc.styles
normal = styles["Normal"]
normal.font.name = "Cambria"
normal.font.size = Pt(10.5)
normal.font.color.rgb = RGBColor(44, 52, 61)
normal.paragraph_format.space_after = Pt(5)
normal.paragraph_format.line_spacing = 1.12
for name, size, color in [("Title", 26, "346D45"), ("Heading 1", 17, "346D45"), ("Heading 2", 13, "263C56"), ("Heading 3", 11, "346D45")]:
    st = styles[name]
    st.font.name = "Cambria" if name == "Title" else "Aptos Display"
    st.font.size = Pt(size)
    st.font.bold = True
    st.font.color.rgb = RGBColor.from_string(color)
    st.paragraph_format.keep_with_next = True
styles["Heading 1"].paragraph_format.page_break_before = True

def field(run, instruction):
    begin = OxmlElement("w:fldChar"); begin.set(qn("w:fldCharType"), "begin")
    instr = OxmlElement("w:instrText"); instr.set(qn("xml:space"), "preserve"); instr.text = instruction
    separate = OxmlElement("w:fldChar"); separate.set(qn("w:fldCharType"), "separate")
    text = OxmlElement("w:t"); text.text = ""
    end = OxmlElement("w:fldChar"); end.set(qn("w:fldCharType"), "end")
    for x in (begin, instr, separate, text, end): run._r.append(x)

header = sec.header.paragraphs[0]
header.text = "MEMENTO  |  MCA MINI-PROJECT REPORT"
header.style = styles["Caption"]
header.alignment = WD_ALIGN_PARAGRAPH.RIGHT
footer = sec.footer.paragraphs[0]
footer.alignment = WD_ALIGN_PARAGRAPH.CENTER
footer.add_run("Memento Technical Report  |  Page ")
field(footer.add_run(), "PAGE")

def set_cell_shading(cell, fill):
    pr = cell._tc.get_or_add_tcPr(); shd = OxmlElement("w:shd"); shd.set(qn("w:fill"), fill); pr.append(shd)

def add_rich(p, text):
    # Minimal inline Markdown for emphasis and code spans.
    pattern = re.compile(r"(\*\*.*?\*\*|`[^`]+`|\*[^*]+\*)")
    pos = 0
    for m in pattern.finditer(text):
        if m.start() > pos: p.add_run(text[pos:m.start()])
        token = m.group()
        if token.startswith("**"):
            p.add_run(token[2:-2]).bold = True
        elif token.startswith("`"):
            r = p.add_run(token[1:-1]); r.font.name = "Consolas"; r.font.size = Pt(9)
        else:
            p.add_run(token[1:-1]).italic = True
        pos = m.end()
    if pos < len(text): p.add_run(text[pos:])

def add_table(rows):
    if not rows: return
    table = doc.add_table(rows=1, cols=len(rows[0]))
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    table.style = "Table Grid"
    header_props = table.rows[0]._tr.get_or_add_trPr()
    repeat_header = OxmlElement("w:tblHeader")
    repeat_header.set(qn("w:val"), "true")
    header_props.append(repeat_header)
    for ri, row in enumerate(rows):
        cells = table.rows[0].cells if ri == 0 else table.add_row().cells
        for ci, value in enumerate(row):
            cell = cells[ci]; cell.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.CENTER
            cell.text = ""
            p = cell.paragraphs[0]; p.paragraph_format.space_after = Pt(2)
            p.paragraph_format.line_spacing = 1.0
            add_rich(p, value.strip())
            for run in p.runs:
                run.font.name = "Cambria"; run.font.size = Pt(6.8 if len(rows[0]) >= 7 else (7.5 if len(rows[0]) >= 5 else 8.2))
                if ri == 0: run.bold = True; run.font.color.rgb = RGBColor(255,255,255)
            if ri == 0: set_cell_shading(cell, "346D45")
            elif ri % 2 == 0: set_cell_shading(cell, "F1F5F2")

def exclude_from_toc(paragraph):
    ppr = paragraph._p.get_or_add_pPr()
    outline = OxmlElement("w:outlineLvl")
    outline.set(qn("w:val"), "9")
    ppr.append(outline)

def add_toc_field():
    p = doc.add_paragraph()
    field(p.add_run(), 'TOC \\o "1-3" \\h \\z')

lines = SOURCE.read_text(encoding="utf-8-sig").splitlines()
i = 0
in_fence = False
fence = []
seen_main = False
in_manual_toc = False
while i < len(lines):
    line = lines[i].rstrip()
    if in_manual_toc:
        if line.startswith("## "):
            in_manual_toc = False
        else:
            i += 1
            continue
    if line.startswith("```"):
        if in_fence:
            p = doc.add_paragraph()
            p.paragraph_format.left_indent = Inches(.25)
            p.paragraph_format.space_after = Pt(6)
            r = p.add_run("\n".join(fence)); r.font.name = "Consolas"; r.font.size = Pt(8)
            fence = []; in_fence = False
        else: in_fence = True
        i += 1; continue
    if in_fence:
        fence.append(line); i += 1; continue
    if line.startswith("|") and i + 1 < len(lines) and re.match(r"\|[-: |]+\|?$", lines[i+1].strip()):
        block = []
        while i < len(lines) and lines[i].startswith("|"):
            vals = [x.strip() for x in lines[i].strip().strip("|").split("|")]
            if not all(re.fullmatch(r"[-: ]+", x or " ") for x in vals): block.append(vals)
            i += 1
        add_table(block); continue
    if line.startswith("# "):
        title = line[2:].strip()
        if title == "MEMENTO":
            p = doc.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.CENTER
            p.paragraph_format.space_before = Pt(95)
            r = p.add_run("MEMENTO"); r.bold = True; r.font.name = "Aptos Display"; r.font.size = Pt(30); r.font.color.rgb = RGBColor.from_string("346D45")
        elif title == "Certificate":
            p = doc.add_heading(title, level=1); p.paragraph_format.page_break_before = True
        elif title == "Table of Contents":
            p = doc.add_heading(title, level=1); p.paragraph_format.page_break_before = True; add_toc_field(); in_manual_toc = True
        elif title in ("List of Figures", "List of Tables", "List of Abbreviations"):
            p = doc.add_heading(title, level=1); p.paragraph_format.page_break_before = True
        elif re.match(r"^(?:[1-9]|Appendix)", title):
            doc.add_heading(title, level=1); seen_main = True
        else:
            doc.add_heading(title, level=1)
        i += 1; continue
    if line.startswith("## "):
        title = line[3:].strip()
        front_titles = {"Certificate", "Declaration", "Acknowledgement", "Abstract", "Table of Contents", "List of Figures", "List of Tables", "List of Abbreviations", "A Memory-Assistance Application for Patients and Caregivers"}
        if title in front_titles:
            p = doc.add_paragraph()
            p.paragraph_format.keep_with_next = True
            r = p.add_run(title); r.bold = True; r.font.name = "Aptos Display"; r.font.size = Pt(14); r.font.color.rgb = RGBColor.from_string("263C56")
        else:
            p = doc.add_heading(title, level=2)
        if title in {"Certificate", "Declaration", "Acknowledgement", "Abstract", "Table of Contents", "List of Figures", "List of Tables", "List of Abbreviations"}:
            p.paragraph_format.page_break_before = True
        if title == "Table of Contents":
            add_toc_field()
            in_manual_toc = True
        i += 1; continue
    if line.startswith("### "):
        title = line[4:].strip()
        if title == "MCA Mini-Project Report":
            p = doc.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.CENTER
            r = p.add_run(title); r.bold = True; r.font.name = "Aptos Display"; r.font.size = Pt(16); r.font.color.rgb = RGBColor.from_string("263C56")
        else:
            doc.add_heading(title, level=3)
        i += 1; continue
    if line.startswith("---") or not line:
        i += 1; continue
    if line.startswith("| "): i += 1; continue
    if line.startswith("- ") or line.startswith("* "):
        p = doc.add_paragraph(style="List Bullet"); add_rich(p, line[2:]); i += 1; continue
    m = re.match(r"^(\d+)\.\s+(.*)$", line)
    if m:
        p = doc.add_paragraph()
        p.paragraph_format.left_indent = Inches(.28)
        p.paragraph_format.first_line_indent = Inches(-.22)
        add_rich(p, f"{m.group(1)}. {m.group(2)}")
        i += 1; continue
    if line.startswith("**Figure "):
        p = doc.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.CENTER; add_rich(p, line); p.paragraph_format.keep_with_next = True; i += 1; continue
    p = doc.add_paragraph(); add_rich(p, line)
    if line.startswith("**Submitted by:"):
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    i += 1

# Make the first-page title area concise and centered.
for p in doc.paragraphs[:5]:
    if p.text.startswith("A Memory") or p.text.startswith("MCA Mini"):
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
doc.core_properties.title = "Memento MCA Mini-Project Report"
doc.core_properties.subject = "Evidence-based academic documentation of the Memento application"
doc.core_properties.author = "[Student Name]"
doc.save(OUTPUT)
print(OUTPUT)
