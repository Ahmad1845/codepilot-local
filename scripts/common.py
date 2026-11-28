import json


def read_rows(file_path):
    rows = []
    with open(file_path, "r", encoding="utf-8") as f:
        for line in f:
            if line.strip():
                rows.append(json.loads(line))
    return rows


def cell(text):
    # Helper to clean text for markdown tables
    return str(text).replace("|", "\\|").replace("\n", "<br>")
