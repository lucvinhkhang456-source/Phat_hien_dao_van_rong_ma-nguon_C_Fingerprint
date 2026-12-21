# -*- coding: utf-8 -*-
"""
============================================================================
BỘ ĐÁNH GIÁ ĐỊNH LƯỢNG (evaluation harness) - FingerprintPlagiarism
============================================================================
Đo chất lượng phân loại của detector (KNN + feature) trên bộ dữ liệu
có nhãn ground truth. Trước đây hệ thống không có cách nào biết nâng
cấp thuật toán là tốt hơn hay tệ hơn.

CÁCH DÙNG:
    python src/evaluate.py
    python src/evaluate.py data/ground_truth.csv

Ground truth (mặc định data/ground_truth.csv):
    file_a,file_b,label     (label: 1 = đạo văn, 0 = bình thường)

Tiến trình:
    1. Chạy detector.exe (đọc ../data, xuất ../data/results.json)
    2. So khớp kết quả từng cặp với ground truth (không phân biệt
       thứ tự file trong cặp)
    3. In confusion matrix + precision/recall/F1 + danh sách sai
============================================================================
"""

import os
import subprocess
import sys
import csv
import json

# Console Windows dùng cp1252 -> reconfigure để in emoji/Unicode
try:
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    sys.stderr.reconfigure(encoding='utf-8', errors='replace')
except Exception:
    pass


BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.abspath(os.path.join(BASE_DIR, '..', 'data'))
GROUND_TRUTH_PATH = os.path.join(DATA_DIR, 'ground_truth.csv')
RESULTS_PATH = os.path.join(DATA_DIR, 'results.json')
EXE_PATH = os.path.join(BASE_DIR, 'detector.exe')


def run_detector():
    """Chạy detector.exe từ thư mục src (nó đọc ../data)."""
    if not os.path.exists(EXE_PATH):
        print(f"  Không tìm thấy detector.exe: {EXE_PATH}")
        print("   Hãy build trước (xem .vscode/tasks.json).")
        sys.exit(1)

    print("  Đang chạy detector.exe...")
    result = subprocess.run(
        [EXE_PATH],
        cwd=BASE_DIR,
        capture_output=True,
        text=True,
        encoding='utf-8',
        errors='replace',
        timeout=300
    )

    if result.returncode != 0:
        print(" detector.exe lỗi:")
        print(result.stderr)
        sys.exit(1)

    if not os.path.exists(RESULTS_PATH):
        print(" detector không tạo ra results.json")
        sys.exit(1)

    with open(RESULTS_PATH, 'r', encoding='utf-8') as f:
        data = json.load(f)

    return data


def normalize_pair(filename):
    # Cặp (a,b) được xem trùng (b,a)
    first, second = filename.split('|')
    return tuple(sorted([first, second]))


def load_ground_truth(path):
    truth = {}
    with open(path, 'r', encoding='utf-8-sig') as f:
        reader = csv.DictReader(f)
        for row in reader:
            try:
                pair = normalize_pair(row['file_a'] + '|' + row['file_b'])
                truth[pair] = int(row['label'])
            except (KeyError, ValueError):
                continue
    return truth


def evaluate(truth):
    with open(RESULTS_PATH, 'r', encoding='utf-8') as f:
        results = json.load(f).get('results', [])

    tp = fp = tn = fn = 0
    skipped = []
    wrong = []

    for record in results:
        pair = normalize_pair(
            record['program_a'] + '|' + record['program_b'])

        if pair not in truth:
            skipped.append(record['program_a'] + ' ↔ ' + record['program_b'])
            continue

        predicted = 1 if record['knn'].get('is_plagiarism') is True else 0
        actual = truth[pair]

        if predicted == 1 and actual == 1:
            tp += 1
        elif predicted == 1 and actual == 0:
            fp += 1
            wrong.append((pair, predicted, actual, record['knn'].get('confidence')))
        elif predicted == 0 and actual == 1:
            fn += 1
            wrong.append((pair, predicted, actual, record['knn'].get('confidence')))
        else:
            tn += 1

    total = tp + fp + tn + fn

    print("\n" + "=" * 60)
    print("KẾT QUẢ ĐÁNH GIÁ")
    print("=" * 60)
    print(f"Phân loại đúng việc: {total} cặp (skipped {len(skipped)} cặp không có nhãn)")
    print()
    print("               Thực tế DAO VAN   Thực tế BINH THUONG")
    print(f"Du doan DAO   : {tp:>12}          {fp:>12}")
    print(f"Du doan SACH  : {fn:>12}          {tn:>12}")
    print()

    precision = tp / (tp + fp) if (tp + fp) else 0.0
    recall = tp / (tp + fn) if (tp + fn) else 0.0
    f1 = 2 * precision * recall / (precision + recall) if (precision + recall) else 0.0
    accuracy = (tp + tn) / total if total else 0.0

    print(f"Accuracy  : {accuracy * 100:.1f}%   ({tp + tn}/{total})")
    print(f"Precision : {precision * 100:.1f}%   (báo đạo văn, đúng bao nhiêu %)")
    print(f"Recall    : {recall * 100:.1f}%   (bắt được bao nhiêu % cặp đạo văn)")
    print(f"F1-score  : {f1 * 100:.1f}%")

    if wrong:
        print("\n CÁC CẶP PHÂN LOẠI SAI:")
        for pair, predicted, actual, confidence in wrong:
            expected = 'DAO VAN' if actual == 1 else 'BINH THUONG'
            got = 'DAO VAN' if predicted == 1 else 'BINH THUONG'
            print(f"   {pair[0]} <-> {pair[1]}")
            print(f"      Kết luận    : {got}")
            print(f"      Ground truth: {expected}")
            print(f"      Confidence  : {confidence}")

    if skipped:
        print(f"\n(i) {len(skipped)} cặp không có nhãn ground truth, bỏ qua.")

    return {'tp': tp, 'fp': fp, 'tn': tn, 'fn': fn}


def main():
    truth_path = sys.argv[1] if len(sys.argv) > 1 else GROUND_TRUTH_PATH

    if not os.path.exists(truth_path):
        print(f" Không tìm thấy ground truth: {truth_path}")
        sys.exit(1)

    run_detector()

    truth = load_ground_truth(truth_path)
    print(f"Ground truth: {len(truth)} cặp có nhãn")

    evaluate(truth)


if __name__ == '__main__':
    main()
