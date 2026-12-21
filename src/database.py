# -*- coding: utf-8 -*-
"""
============================================================================
LỚP TRUY CẬP SQLITE — FingerprintPlagiarism
============================================================================
Trước đây mỗi lần phân tích xong, app.py ghi thêm 1 file
`data/results_YYYYMMDD_HHMMSS.json` và mọi API đều đọc/ghi file JSON:
    - Liệt kê lịch sử: quét os.listdir + parse tên file
    - Lấy kết quả: mở file, json.load
    - AI chấm mức độ: đọc file, sửa dict, ghi đè lại cả file
Cách làm đó có 3 nhược điểm:
    1. Không truy vấn được (muốn "các cặp đạo văn confidence > 90%" phải
       nạp toàn bộ file vào RAM).
    2. Ghi đè nguyên file khi chỉ thêm 1 assessment -> dễ hỏng dữ liệu
       nếu tiến trình chết giữa chừng.
    3. Không có ràng buộc toàn vẹn (file thiếu, trùng tên, JSON hỏng).

Module này thay thế bằng SQLite với schema chuẩn hóa:

    analyses      1 dòng  = 1 lần phân tích (tương đương 1 file JSON cũ)
    raw_codes     n dòng  = mã nguồn gốc của từng chương trình
    pair_results  n dòng  = kết quả từng cặp (feature + KNN)
    ai_assessments n dòng = kết quả AI chấm mức độ nghiêm trọng

Mọi hàm đều NHẬN/TRẢ về đúng cấu trúc dict mà app.py và frontend đang
dùng, nên tầng API không phải thay đổi hợp đồng:

    get_analysis("results_20261105_193913.json")
    {
      "total_programs": 4,
      "results": [
        {"program_a": ..., "program_b": ...,
         "features": {"cosine_similarity": ..., ...},
         "knn": {"k": 3, "is_plagiarism": true, ...}}
      ],
      "raw_codes": {"programA.cpp": "..."},
      "ai_assessments": {"programA.cpp_vs_programB.cpp": {...}}
    }

DÙNG TRONG CODE:
    import database
    database.init_db()
    database.save_analysis(filename, detector_json)
    database.list_analyses()
    database.get_analysis(filename)

DÙNG TỪ DÒNG LỆNH:
    python src/database.py --stats
    python src/database.py --list
    python src/database.py --import-json          # migrate JSON cũ
    python src/database.py --export results_20261105_193913.json
============================================================================
"""

import argparse
import contextlib
import datetime
import glob
import json
import os
import re
import sqlite3
import sys
import threading

# Console Windows mặc định cp1252 -> in tiếng Việt/emoji bị crash.
try:
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    sys.stderr.reconfigure(encoding='utf-8', errors='replace')
except Exception:
    pass


# ============================================================
# ĐƯỜNG DẪN
# ============================================================

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.abspath(os.path.join(BASE_DIR, '..', 'data'))
DB_PATH = os.path.join(DATA_DIR, 'plagiarism.db')

# JSON cũ sau khi migrate sẽ được chuyển vào đây (không xoá dữ liệu)
LEGACY_JSON_DIR = os.path.join(DATA_DIR, 'legacy_json')

# Tên file lịch sử chuẩn: results_20261105_193913.json
HISTORY_FILENAME_RE = re.compile(r'^results_(\d{8})_(\d{6})\.json$')


# ============================================================
# SCHEMA
# ============================================================
# - FOREIGN KEY ... ON DELETE CASCADE: xoá 1 analysis là xoá sạch dữ liệu con
# - UNIQUE(analysis_id, program_a, program_b): mỗi cặp chỉ có 1 kết quả
# - structure_similarity để NULL được (kết quả cũ chỉ có 3 feature)
# ============================================================

SCHEMA_SQL = """
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS meta (
    key    TEXT PRIMARY KEY,      -- cờ trạng thái (vd migrate JSON cũ)
    value  TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS analyses (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    filename        TEXT    NOT NULL UNIQUE,
    display_time    TEXT    NOT NULL,              -- "2026-11-05 19:39:13"
    created_at      TEXT    NOT NULL,              -- ISO 8601
    total_programs  INTEGER NOT NULL DEFAULT 0,
    schema_version  INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS raw_codes (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    analysis_id  INTEGER NOT NULL
                 REFERENCES analyses(id) ON DELETE CASCADE,
    filename     TEXT    NOT NULL,
    content      TEXT    NOT NULL,
    UNIQUE(analysis_id, filename)
);

CREATE TABLE IF NOT EXISTS pair_results (
    id                    INTEGER PRIMARY KEY AUTOINCREMENT,
    analysis_id           INTEGER NOT NULL
                          REFERENCES analyses(id) ON DELETE CASCADE,
    program_a             TEXT    NOT NULL,
    program_b             TEXT    NOT NULL,
    cosine_similarity     REAL    NOT NULL DEFAULT 0,
    fingerprint_overlap   REAL    NOT NULL DEFAULT 0,
    token_similarity      REAL    NOT NULL DEFAULT 0,
    structure_similarity  REAL,                    -- NULL nếu kết quả cũ
    knn_k                 INTEGER,
    is_plagiarism         INTEGER NOT NULL DEFAULT 0,  -- 0/1
    knn_label             TEXT,
    confidence            REAL,
    UNIQUE(analysis_id, program_a, program_b)
);

CREATE TABLE IF NOT EXISTS ai_assessments (
    id                INTEGER PRIMARY KEY AUTOINCREMENT,
    analysis_id       INTEGER NOT NULL
                      REFERENCES analyses(id) ON DELETE CASCADE,
    pair_key          TEXT    NOT NULL,           -- "a.cpp_vs_b.cpp"
    severity          TEXT,
    confidence_1_10   INTEGER,
    explanation       TEXT,
    evidence_summary  TEXT,
    features_json     TEXT,
    assessed_at       TEXT,
    UNIQUE(analysis_id, pair_key)
);

CREATE TABLE IF NOT EXISTS ai_summaries (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    analysis_id  INTEGER NOT NULL
                 REFERENCES analyses(id) ON DELETE CASCADE,
    summary      TEXT    NOT NULL,
    source       TEXT    NOT NULL DEFAULT 'ai',   -- 'ai' | 'heuristic'
    model        TEXT,
    created_at   TEXT,
    UNIQUE(analysis_id)
);

CREATE INDEX IF NOT EXISTS idx_pair_analysis
    ON pair_results(analysis_id);

CREATE INDEX IF NOT EXISTS idx_pair_plag
    ON pair_results(analysis_id, is_plagiarism);

CREATE INDEX IF NOT EXISTS idx_assessment_analysis
    ON ai_assessments(analysis_id);

CREATE INDEX IF NOT EXISTS idx_summary_analysis
    ON ai_summaries(analysis_id);
"""

# SQLite chỉ cho 1 writer tại một thời điểm -> tự serialize ghi trong process
_WRITE_LOCK = threading.Lock()


# ============================================================
# KẾT NỐI
# ============================================================

def get_connection():
    """Mở kết nối SQLite mới (thread-safe: mỗi thao tác 1 connection)."""
    os.makedirs(DATA_DIR, exist_ok=True)
    conn = sqlite3.connect(DB_PATH, timeout=30)
    conn.row_factory = sqlite3.Row
    conn.execute('PRAGMA foreign_keys = ON')
    return conn


@contextlib.contextmanager
def connect():
    """Context manager: commit khi thành công, rollback khi lỗi, luôn close."""
    conn = get_connection()
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def init_db():
    """Tạo file DB + toàn bộ bảng nếu chưa có (an toàn khi gọi nhiều lần)."""
    with connect() as conn:
        conn.executescript(SCHEMA_SQL)
        # WAL giúp đọc không bị chặn khi đang ghi (job nền + request API)
        conn.execute('PRAGMA journal_mode = WAL')
    return DB_PATH


def db_exists():
    return os.path.exists(DB_PATH)


# ============================================================
# CỜ TRẠNG THÁI (meta)
# ============================================================

def get_meta(key, default=None):
    try:
        with connect() as conn:
            row = conn.execute(
                'SELECT value FROM meta WHERE key = ?', (key,)
            ).fetchone()
            return row['value'] if row else default
    except sqlite3.Error:
        return default


def set_meta(key, value):
    with connect() as conn:
        conn.execute(
            """
            INSERT INTO meta (key, value) VALUES (?, ?)
            ON CONFLICT(key) DO UPDATE SET value = excluded.value
            """,
            (key, str(value))
        )


def legacy_import_done():
    """Đã migrate JSON cũ vào DB chưa? (tránh import lặp mỗi lần khởi động)"""
    return get_meta('legacy_import_done') == '1'


# ============================================================
# HÀM PHỤ
# ============================================================

def _to_float(value, default=0.0):
    try:
        if value is None:
            return default
        return float(value)
    except (TypeError, ValueError):
        return default


def _to_int(value, default=0):
    try:
        if value is None:
            return default
        return int(value)
    except (TypeError, ValueError):
        return default


def _derive_is_plagiarism(knn):
    """JSON mới có is_plagiarism (bool); JSON rất cũ chỉ có label tiếng Việt."""
    if isinstance(knn, dict):
        value = knn.get('is_plagiarism')
        if isinstance(value, bool):
            return 1 if value else 0
        if isinstance(value, (int, float)):
            return 1 if value else 0

        label = str(knn.get('label', ''))
        # "KHONG CO DAU HIEU DAO VAN" cũng chứa "CO DAU HIEU" nên phải
        # kiểm tra từ khoá phủ định trước.
        if 'KHONG' in label.upper():
            return 0
        if 'DAO VAN' in label.upper():
            return 1

    return 0


def parse_filename_time(filename):
    """Lấy datetime từ tên results_YYYYMMDD_HHMMSS.json (None nếu sai)."""
    match = HISTORY_FILENAME_RE.match(os.path.basename(filename))
    if not match:
        return None
    try:
        return datetime.datetime.strptime(
            match.group(1) + match.group(2), '%Y%m%d%H%M%S')
    except ValueError:
        return None


def format_display_time(moment):
    return moment.strftime('%Y-%m-%d %H:%M:%S')


def next_history_filename(moment=None):
    """Sinh tên file lịch sử chưa tồn tại (chống trùng trong cùng 1 giây)."""
    moment = moment or datetime.datetime.now()
    base = moment.strftime('results_%Y%m%d_%H%M%S')

    candidate = base + '.json'
    counter = 1

    with connect() as conn:
        while True:
            row = conn.execute(
                'SELECT 1 FROM analyses WHERE filename = ?', (candidate,)
            ).fetchone()
            if row is None:
                return candidate
            counter += 1
            candidate = f'{base}_{counter}.json'
            # tên có hậu tố vẫn được chấp nhận làm khoá, chỉ display_time
            # lấy theo moment truyền vào.


# ============================================================
# GHI DỮ LIỆU
# ============================================================

def analysis_exists(filename):
    with connect() as conn:
        row = conn.execute(
            'SELECT 1 FROM analyses WHERE filename = ?',
            (os.path.basename(filename),)
        ).fetchone()
        return row is not None


def save_analysis(filename, data, created_at=None, replace=False):
    """
    Lưu 1 kết quả phân tích (dict y như JSON cũ) vào SQLite.

    filename   : khoá duy nhất, vd "results_20261105_193913.json"
    data       : dict {"total_programs", "results", "raw_codes",
                       "ai_assessments"} hoặc list results (JSON cũ)
    created_at : datetime tuỳ chọn (mặc định lấy từ tên file / now)
    replace    : True -> xoá bản ghi cũ cùng tên rồi ghi lại

    Trả về True nếu ghi, False nếu bỏ qua vì đã tồn tại.
    """
    filename = os.path.basename(str(filename))

    if isinstance(data, list):
        data = {'results': data}

    if not isinstance(data, dict):
        raise ValueError('data phải là dict hoặc list kết quả')

    # Chuẩn hoá thời gian
    moment = created_at or parse_filename_time(filename) \
        or datetime.datetime.now()

    if isinstance(moment, str):
        try:
            moment = datetime.datetime.fromisoformat(moment)
        except ValueError:
            moment = datetime.datetime.now()

    display_time = format_display_time(moment)
    created_iso = moment.isoformat(timespec='seconds')

    results = data.get('results') or []
    raw_codes = data.get('raw_codes') or {}
    assessments = data.get('ai_assessments') or {}

    total_programs = _to_int(data.get('total_programs'), 0)
    if total_programs <= 0:
        names = set(raw_codes.keys())
        for item in results:
            if isinstance(item, dict):
                names.add(item.get('program_a'))
                names.add(item.get('program_b'))
        names.discard(None)
        total_programs = len(names)

    with _WRITE_LOCK, connect() as conn:
        exists = conn.execute(
            'SELECT id FROM analyses WHERE filename = ?', (filename,)
        ).fetchone()

        if exists and not replace:
            return False

        if exists:
            conn.execute('DELETE FROM analyses WHERE id = ?', (exists['id'],))

        cursor = conn.execute(
            """
            INSERT INTO analyses
                (filename, display_time, created_at, total_programs)
            VALUES (?, ?, ?, ?)
            """,
            (filename, display_time, created_iso, total_programs)
        )
        analysis_id = cursor.lastrowid

        # ---- raw_codes ----
        for code_name, content in raw_codes.items():
            if content is None:
                continue
            conn.execute(
                """
                INSERT OR REPLACE INTO raw_codes
                    (analysis_id, filename, content)
                VALUES (?, ?, ?)
                """,
                (analysis_id, os.path.basename(str(code_name)), str(content))
            )

        # ---- pair_results ----
        for item in results:
            if not isinstance(item, dict):
                continue

            features = item.get('features') or {}
            knn = item.get('knn') or {}

            structure = features.get('structure_similarity')

            conn.execute(
                """
                INSERT OR REPLACE INTO pair_results
                    (analysis_id, program_a, program_b,
                     cosine_similarity, fingerprint_overlap,
                     token_similarity, structure_similarity,
                     knn_k, is_plagiarism, knn_label, confidence)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    analysis_id,
                    str(item.get('program_a', '')),
                    str(item.get('program_b', '')),
                    _to_float(features.get('cosine_similarity')),
                    _to_float(features.get('fingerprint_overlap')),
                    _to_float(features.get('token_similarity')),
                    None if structure is None else _to_float(structure),
                    _to_int(knn.get('k')),
                    _derive_is_plagiarism(knn),
                    str(knn.get('label', '')),
                    _to_float(knn.get('confidence')),
                )
            )

        # ---- ai_assessments ----
        for pair_key, assessment in assessments.items():
            if not isinstance(assessment, dict):
                continue
            conn.execute(
                """
                INSERT OR REPLACE INTO ai_assessments
                    (analysis_id, pair_key, severity, confidence_1_10,
                     explanation, evidence_summary, features_json,
                     assessed_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    analysis_id,
                    str(pair_key),
                    str(assessment.get('severity', '')),
                    _to_int(assessment.get('confidence_1_10')),
                    str(assessment.get('explanation', '')),
                    str(assessment.get('evidence_summary', '')),
                    json.dumps(
                        assessment.get('features') or {},
                        ensure_ascii=False
                    ),
                    str(assessment.get('assessed_at', '')),
                )
            )

    return True


def upsert_ai_assessments(filename, assessments):
    """
    Thêm/cập nhật kết quả AI chấm mức độ cho 1 lần phân tích.
    Không đụng tới results/raw_codes -> an toàn hơn ghi đè cả file JSON.
    """
    filename = os.path.basename(str(filename))

    with _WRITE_LOCK, connect() as conn:
        row = conn.execute(
            'SELECT id FROM analyses WHERE filename = ?', (filename,)
        ).fetchone()

        if row is None:
            raise LookupError(f'Không có analysis: {filename}')

        analysis_id = row['id']
        updated = 0

        for pair_key, assessment in (assessments or {}).items():
            if not isinstance(assessment, dict):
                continue

            conn.execute(
                """
                INSERT INTO ai_assessments
                    (analysis_id, pair_key, severity, confidence_1_10,
                     explanation, evidence_summary, features_json,
                     assessed_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(analysis_id, pair_key) DO UPDATE SET
                    severity         = excluded.severity,
                    confidence_1_10  = excluded.confidence_1_10,
                    explanation      = excluded.explanation,
                    evidence_summary = excluded.evidence_summary,
                    features_json    = excluded.features_json,
                    assessed_at      = excluded.assessed_at
                """,
                (
                    analysis_id,
                    str(pair_key),
                    str(assessment.get('severity', '')),
                    _to_int(assessment.get('confidence_1_10')),
                    str(assessment.get('explanation', '')),
                    str(assessment.get('evidence_summary', '')),
                    json.dumps(
                        assessment.get('features') or {},
                        ensure_ascii=False
                    ),
                    str(assessment.get('assessed_at', '')),
                )
            )
            updated += 1

        return updated


def upsert_ai_summary(filename, summary, source='ai', model=''):
    """
    Lưu (hoặc cập nhật) phần tóm tắt đợt quét do AI/máy sinh.
    Mỗi analysis chỉ có 1 bản tóm tắt; bấm "Tạo lại" sẽ ghi đè.
    """
    filename = os.path.basename(str(filename))
    text = str(summary or '').strip()
    if not text:
        raise ValueError('summary rỗng')

    now = datetime.datetime.now().strftime('%Y-%m-%d %H:%M:%S')

    with _WRITE_LOCK, connect() as conn:
        row = conn.execute(
            'SELECT id FROM analyses WHERE filename = ?', (filename,)
        ).fetchone()

        if row is None:
            raise LookupError(f'Không có analysis: {filename}')

        conn.execute(
            """
            INSERT INTO ai_summaries
                (analysis_id, summary, source, model, created_at)
            VALUES (?, ?, ?, ?, ?)
            ON CONFLICT(analysis_id) DO UPDATE SET
                summary    = excluded.summary,
                source     = excluded.source,
                model      = excluded.model,
                created_at = excluded.created_at
            """,
            (row['id'], text, str(source or 'ai'), str(model or ''), now)
        )

    return True


def get_ai_summary(filename):
    """Đọc bản tóm tắt đợt quét (None nếu chưa có)."""
    filename = os.path.basename(str(filename))

    with connect() as conn:
        row = conn.execute(
            """
            SELECT s.summary, s.source, s.model, s.created_at
            FROM ai_summaries s
            JOIN analyses a ON a.id = s.analysis_id
            WHERE a.filename = ?
            """,
            (filename,)
        ).fetchone()

    if row is None:
        return None

    return {
        'summary': row['summary'],
        'source': row['source'] or 'ai',
        'model': row['model'] or '',
        'created_at': row['created_at'] or '',
    }


def delete_analysis(filename):
    """Xoá 1 lần phân tích và toàn bộ dữ liệu con (raw_codes, pairs, AI)."""
    filename = os.path.basename(str(filename))

    with _WRITE_LOCK, connect() as conn:
        cursor = conn.execute(
            'DELETE FROM analyses WHERE filename = ?', (filename,)
        )
        return cursor.rowcount > 0


def prune_analyses(keep=10):
    """Giữ lại `keep` lần phân tích mới nhất, xoá phần còn lại.

    Trả về danh sách filename đã xoá để API/UI báo lại cho người dùng.
    """
    keep = max(0, int(keep))

    with _WRITE_LOCK, connect() as conn:
        rows = conn.execute(
            'SELECT id, filename FROM analyses '
            'ORDER BY created_at DESC, id DESC'
        ).fetchall()

        stale = rows[keep:]
        for row in stale:
            conn.execute('DELETE FROM analyses WHERE id = ?', (row['id'],))

        return [row['filename'] for row in stale]


# ============================================================
# ĐỌC DỮ LIỆU
# ============================================================

def list_analyses():
    """
    Trả về danh sách lịch sử (mới nhất trước) — đúng hợp đồng /api/history.
        [{"filename": ..., "display_time": ..., "total_programs": 4,
          "total_pairs": 6, "plagiarism_pairs": 1}]
    """
    with connect() as conn:
        rows = conn.execute(
            """
            SELECT a.id, a.filename, a.display_time, a.created_at,
                   a.total_programs,
                   (SELECT COUNT(*) FROM pair_results p
                     WHERE p.analysis_id = a.id) AS total_pairs,
                   (SELECT COUNT(*) FROM pair_results p
                     WHERE p.analysis_id = a.id
                       AND p.is_plagiarism = 1) AS plagiarism_pairs
            FROM analyses a
            ORDER BY a.created_at DESC, a.id DESC
            """
        ).fetchall()

    return [
        {
            'filename': row['filename'],
            'display_time': row['display_time'],
            'created_at': row['created_at'],
            'total_programs': row['total_programs'],
            'total_pairs': row['total_pairs'],
            'plagiarism_pairs': row['plagiarism_pairs'],
        }
        for row in rows
    ]


def get_analysis(filename):
    """
    Đọc 1 lần phân tích, trả về dict GIỐNG HỆT cấu trúc JSON cũ
    (total_programs, results, raw_codes, ai_assessments).
    Trả về None nếu không tồn tại.
    """
    filename = os.path.basename(str(filename))

    with connect() as conn:
        analysis = conn.execute(
            'SELECT * FROM analyses WHERE filename = ?', (filename,)
        ).fetchone()

        if analysis is None:
            return None

        analysis_id = analysis['id']

        pair_rows = conn.execute(
            """
            SELECT * FROM pair_results
            WHERE analysis_id = ?
            ORDER BY id ASC
            """,
            (analysis_id,)
        ).fetchall()

        code_rows = conn.execute(
            """
            SELECT filename, content FROM raw_codes
            WHERE analysis_id = ?
            ORDER BY id ASC
            """,
            (analysis_id,)
        ).fetchall()

        assessment_rows = conn.execute(
            """
            SELECT * FROM ai_assessments
            WHERE analysis_id = ?
            ORDER BY id ASC
            """,
            (analysis_id,)
        ).fetchall()

        summary_row = conn.execute(
            """
            SELECT summary, source, model, created_at
            FROM ai_summaries
            WHERE analysis_id = ?
            """,
            (analysis_id,)
        ).fetchone()

    results = []

    for row in pair_rows:
        features = {
            'cosine_similarity': row['cosine_similarity'],
            'fingerprint_overlap': row['fingerprint_overlap'],
            'token_similarity': row['token_similarity'],
        }

        # Kết quả cũ (3 feature) không có cột này -> bỏ hẳn key để
        # frontend hiển thị "n/a" thay vì số 0 gây hiểu nhầm.
        if row['structure_similarity'] is not None:
            features['structure_similarity'] = row['structure_similarity']

        results.append({
            'program_a': row['program_a'],
            'program_b': row['program_b'],
            'features': features,
            'knn': {
                'k': row['knn_k'] if row['knn_k'] is not None else 3,
                'is_plagiarism': bool(row['is_plagiarism']),
                'label': row['knn_label'] or '',
                'confidence': (
                    row['confidence'] if row['confidence'] is not None else 0.0
                ),
            },
        })

    raw_codes = {row['filename']: row['content'] for row in code_rows}

    ai_assessments = {}
    for row in assessment_rows:
        try:
            features = json.loads(row['features_json']) \
                if row['features_json'] else {}
        except json.JSONDecodeError:
            features = {}

        ai_assessments[row['pair_key']] = {
            'severity': row['severity'] or '',
            'confidence_1_10': row['confidence_1_10'] or 0,
            'explanation': row['explanation'] or '',
            'evidence_summary': row['evidence_summary'] or '',
            'features': features,
            'assessed_at': row['assessed_at'] or '',
        }

    return {
        'total_programs': analysis['total_programs'],
        'results': results,
        'raw_codes': raw_codes,
        'ai_assessments': ai_assessments,
        'ai_summary': ({
            'summary': summary_row['summary'] or '',
            'source': summary_row['source'] or 'ai',
            'model': summary_row['model'] or '',
            'created_at': summary_row['created_at'] or '',
        } if summary_row is not None else None),
        'meta': {
            'filename': analysis['filename'],
            'display_time': analysis['display_time'],
            'created_at': analysis['created_at'],
        },
    }


def get_ai_assessments(filename):
    analysis = get_analysis(filename)
    return analysis.get('ai_assessments', {}) if analysis else {}


def get_stats():
    """Số liệu tổng hợp để kiểm tra nhanh DB."""
    with connect() as conn:
        count = lambda table: conn.execute(
            f'SELECT COUNT(*) AS n FROM {table}'
        ).fetchone()['n']

        return {
            'db_path': DB_PATH,
            'analyses': count('analyses'),
            'raw_codes': count('raw_codes'),
            'pair_results': count('pair_results'),
            'ai_assessments': count('ai_assessments'),
            'ai_summaries': count('ai_summaries'),
            'plagiarism_pairs': conn.execute(
                'SELECT COUNT(*) AS n FROM pair_results '
                'WHERE is_plagiarism = 1'
            ).fetchone()['n'],
        }


# ============================================================
# MIGRATE JSON CŨ -> SQLITE
# ============================================================

def import_legacy_json(data_dir=None, archive=True, replace=False):
    """
    Quét mọi file results*.json trong data/ và nạp vào SQLite.

    - file đã có trong DB -> bỏ qua (trừ khi replace=True)
    - archive=True -> chuyển file JSON đã nạp vào data/legacy_json/
      (giữ nguyên dữ liệu, chỉ để app không đọc nhầm nữa)

    Trả về {"imported": n, "skipped": n, "failed": [(file, lỗi)]}.
    """
    data_dir = data_dir or DATA_DIR
    os.makedirs(data_dir, exist_ok=True)

    if archive:
        os.makedirs(LEGACY_JSON_DIR, exist_ok=True)

    report = {'imported': 0, 'skipped': 0, 'failed': []}

    pattern = os.path.join(data_dir, 'results*.json')
    for path in sorted(glob.glob(pattern)):
        name = os.path.basename(path)

        if name in ('plagiarism.db',):
            continue

        # results.json (output hiện tại của detector) chưa có timestamp
        # trong tên -> sinh tên lịch sử theo thời gian sửa file.
        if HISTORY_FILENAME_RE.match(name):
            target_name = name
            moment = parse_filename_time(name)
        else:
            try:
                moment = datetime.datetime.fromtimestamp(os.path.getmtime(path))
            except OSError:
                moment = datetime.datetime.now()
            target_name = moment.strftime('results_%Y%m%d_%H%M%S.json')

        try:
            with open(path, 'r', encoding='utf-8-sig') as f:
                data = json.load(f)
        except Exception as exc:
            report['failed'].append((name, f'đọc JSON lỗi: {exc}'))
            continue

        try:
            written = save_analysis(
                target_name, data, created_at=moment, replace=replace)
        except Exception as exc:
            report['failed'].append((name, f'ghi DB lỗi: {exc}'))
            continue

        if not written:
            report['skipped'] += 1
            continue

        report['imported'] += 1

        if archive:
            destination = os.path.join(LEGACY_JSON_DIR, name)
            try:
                os.replace(path, destination)
            except OSError as exc:
                print(f'⚠️  Không chuyển được {name} vào legacy_json: {exc}')

    # Đánh dấu đã migrate -> lần khởi động sau không quét lại
    # results.json (output tạm của detector) nữa.
    set_meta('legacy_import_done', '1')

    return report


# ============================================================
# CLI
# ============================================================

def _print_stats():
    stats = get_stats()
    print('=' * 60)
    print('SQLITE — FINGERPRINT PLAGIARISM')
    print('=' * 60)
    print(f"DB         : {stats['db_path']}")
    print(f"analyses   : {stats['analyses']}")
    print(f"raw_codes  : {stats['raw_codes']}")
    print(f"pair_results: {stats['pair_results']} "
          f"({stats['plagiarism_pairs']} cặp đạo văn)")
    print(f"ai_assessments: {stats['ai_assessments']}")
    print(f"ai_summaries : {stats['ai_summaries']}")
    print()

    rows = list_analyses()
    if rows:
        print('5 lần phân tích mới nhất:')
        for row in rows[:5]:
            print(f"  - {row['filename']}  |  {row['display_time']}  "
                  f"|  {row['total_pairs']} cặp, "
                  f"{row['plagiarism_pairs']} đạo văn")
    else:
        print('(chưa có dữ liệu)')


def _print_list():
    rows = list_analyses()
    if not rows:
        print('(chưa có dữ liệu)')
        return
    for row in rows:
        print(f"{row['filename']}\t{row['display_time']}\t"
              f"{row['total_pairs']} cặp\t{row['plagiarism_pairs']} đạo văn")


def _export(filename):
    data = get_analysis(filename)
    if data is None:
        print(f'❌ Không tìm thấy: {filename}', file=sys.stderr)
        return 1
    print(json.dumps(data, ensure_ascii=False, indent=4))
    return 0


def main():
    parser = argparse.ArgumentParser(
        description='Công cụ SQLite cho FingerprintPlagiarism')
    parser.add_argument('--stats', action='store_true',
                        help='In thống kê DB')
    parser.add_argument('--list', action='store_true',
                        help='Liệt kê lịch sử phân tích')
    parser.add_argument('--import-json', action='store_true',
                        help='Migrate các file results*.json cũ vào DB')
    parser.add_argument('--no-archive', action='store_true',
                        help='Không chuyển JSON cũ vào data/legacy_json')
    parser.add_argument('--replace', action='store_true',
                        help='Ghi đè analysis đã tồn tại khi import')
    parser.add_argument('--export', metavar='FILENAME',
                        help='Xuất 1 analysis ra JSON (stdout)')
    parser.add_argument('--delete', metavar='FILENAME',
                        help='Xoá 1 analysis khỏi DB (kèm dữ liệu con)')

    args = parser.parse_args()

    init_db()

    if args.import_json:
        report = import_legacy_json(
            archive=not args.no_archive, replace=args.replace)
        print(f"✅ Đã nạp {report['imported']} file, "
              f"bỏ qua {report['skipped']} file")
        for name, error in report['failed']:
            print(f"❌ {name}: {error}")

    if args.export:
        return _export(args.export)

    if args.delete:
        if delete_analysis(args.delete):
            print(f"✅ Đã xoá: {args.delete}")
        else:
            print(f"❌ Không tìm thấy: {args.delete}")
            return 1

    if args.list:
        _print_list()
    elif args.stats or not (args.import_json or args.export or args.delete):
        _print_stats()

    return 0


if __name__ == '__main__':
    sys.exit(main())
