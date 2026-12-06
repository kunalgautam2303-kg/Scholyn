import json
import re
import sys
import urllib.request
from pathlib import Path

import pdfplumber


ROOT = Path(__file__).resolve().parents[1]
PDF_PATH = ROOT / "data" / "source-aicte-groupwise-2025-26.pdf"
OUT_PATH = ROOT / "data" / "source-aicte-institutions.json"
SOURCE_URL = "https://www.aicte.gov.in/sites/default/files/approval/2025-26/Groupwise-List%20of%20Institutions_compressed.pdf"

def normalize(value):
    return re.sub(r"\s+", " ", value or "").strip()


def extract_table_rows(pdf_path):
    institutions = []
    skipped = []

    with pdfplumber.open(str(pdf_path)) as pdf:
        for page in pdf.pages:
            for table in page.extract_tables() or []:
                for row in table:
                    cells = [normalize(cell) for cell in row]
                    if len(cells) < 8:
                        skipped.append(cells)
                        continue
                    sr_no, permanent_id, name, region, state, district, city, group = cells[:8]
                    if not sr_no.isdigit() or not re.match(r"^1-\d+$", permanent_id or ""):
                        continue
                    if not name or not state or not group:
                        skipped.append(cells)
                        continue

                    institutions.append(
                        {
                            "srNo": int(sr_no),
                            "aictePermanentId": permanent_id,
                            "name": normalize(name),
                            "region": normalize(region),
                            "state": normalize(state),
                            "district": normalize(district),
                            "city": normalize(city),
                            "userGroup": normalize(group),
                        }
                    )

    return institutions, skipped


def main():
    pdf_path = Path(sys.argv[1]) if len(sys.argv) > 1 else PDF_PATH
    out_path = Path(sys.argv[2]) if len(sys.argv) > 2 else OUT_PATH

    if not pdf_path.exists():
        pdf_path.parent.mkdir(parents=True, exist_ok=True)
        print(f"Downloading AICTE PDF: {SOURCE_URL}")
        urllib.request.urlretrieve(SOURCE_URL, pdf_path)

    institutions, skipped = extract_table_rows(pdf_path)

    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(
        json.dumps(
            {
                "source": "AICTE Groupwise Bifurcation of Institutions for Approval Process 2025-26",
                "sourceUrl": SOURCE_URL,
                "parsedRows": len(institutions),
                "skippedRows": len(skipped),
                "institutions": institutions,
                "skippedSample": skipped[:25],
            },
            indent=2,
        )
        + "\n",
        encoding="utf-8",
    )

    print(
        json.dumps(
            {
                "parsedRows": len(institutions),
                "skippedRows": len(skipped),
                "output": str(out_path),
            },
            indent=2,
        )
    )


if __name__ == "__main__":
    main()
