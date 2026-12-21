# CodePrint — Phát hiện đạo văn mã nguồn C++ bằng Fingerprint

**CodePrint** là hệ thống hỗ trợ giảng viên phát hiện sao chép mã nguồn C/C++ giữa các bài nộp, kết hợp kỹ thuật **Fingerprinting (Winnowing)** với **máy học KNN**, giao diện web trực quan và trợ lý **AI** để giải thích, đánh giá mức độ tương đồng.

## Tính năng chính

- **Phân tích mã nguồn C/C++**: tách token, chuẩn hoá, tạo k-gram, băm rolling hash và lọc fingerprint bằng thuật toán Winnowing.
- **Đo độ tương đồng đa tiêu chí**: Cosine Similarity, Fingerprint Overlap, Token Similarity và Structure Similarity (LCS khung điều khiển).
- **Phân loại bằng KNN**: dự đoán cặp bài `plagiarism` / `suspicious` / `innocent` kèm độ tin cậy, huấn luyện từ `data/training_data.csv`.
- **Xử lý song song**: so sánh tất cả các cặp bài nộp bằng đa luồng trong `detector.exe` (C++17).
- **Quản lý đợt quét**: tải lên nhiều file `.cpp/.c/.h/.hpp` hoặc file `.zip`, chạy nền và theo dõi tiến độ.
- **Lưu trữ & thống kê**: lịch sử quét lưu trong SQLite (`data/plagiarism.db`), xem Dashboard, Kết quả, Quan hệ và So sánh mã nguồn.
- **Phát hiện cụm đạo văn**: gom nhóm bằng Union-Find với các cặp tương đồng ≥ 50%, hỗ trợ xuất báo cáo.
- **Trợ lý AI (OpenRouter)**: chatbot hỏi đáp dựa trên dữ liệu đợt quét (RAG) và đánh giá/giải thích từng cặp nghi vấn.
- **Đánh giá mô hình**: script `src/evaluate.py` tính Accuracy, Precision, Recall, F1 và confusion matrix theo `data/ground_truth.csv`.

## Kiến trúc

| Thành phần | Công nghệ | Vai trò |
|---|---|---|
| Bộ phân tích | C++17 (`src/Fingerprint.*`, `src/KNN.*`, `src/main.cpp`) | Sinh fingerprint, tính độ tương đồng, chạy KNN |
| Backend | Python, Flask, Flask-CORS, SQLite | API tải file, chạy job, lưu lịch sử, gọi OpenRouter |
| Frontend | React 19, TypeScript, Vite, Tailwind CSS | Giao diện CodePrint: Upload, Dashboard, Kết quả, Quan hệ, So sánh, AI |
| Cơ sở dữ liệu | SQLite (`data/plagiarism.db`) | Lưu lịch sử quét, kết quả, đánh giá AI |

## Cấu trúc thư mục

```text
FingerprintPlagiarism/
├── src/
│   ├── Fingerprint.cpp/.h     # Tokenize, Winnowing, các độ đo tương đồng
│   ├── KNN.cpp/.h             # Phân loại KNN
│   ├── main.cpp               # Chương trình detector (đa luồng)
│   ├── detector.exe           # Bản build sẵn của detector
│   ├── app.py                 # Flask API + phục vụ dashboard
│   ├── database.py            # Truy cập SQLite
│   ├── evaluate.py            # Đánh giá mô hình
│   └── ppa_fe/                # Frontend React + TypeScript + Vite
├── data/
│   ├── SV_*.cpp               # 50 bài mẫu
│   ├── ground_truth.csv       # Nhãn đánh giá
│   ├── training_data.csv      # Dữ liệu huấn luyện KNN
│   └── plagiarism.db          # CSDL lịch sử quét
├── dashboard.html             # Dashboard dự phòng của Flask
└── .env.example               # Mẫu cấu hình OpenRouter
```

## Cài đặt và chạy

### 1. Backend Flask

```powershell
pip install flask flask-cors
Copy-Item .env.example .env
# Mở .env và điền OPENROUTER_API_KEY nếu muốn dùng tính năng AI
python src/app.py
```

Backend chạy tại `http://localhost:5000`.

### 2. Frontend

```powershell
cd src/ppa_fe
npm install
npm run dev
```

Mở `http://127.0.0.1:5173`. Khi backend chạy ở địa chỉ khác, tạo `src/ppa_fe/.env.local`:

```env
VITE_API_BASE_URL=http://<ip-backend>:5000
```

### 3. Build lại detector (tuỳ chọn)

```powershell
g++ -std=c++17 -Wall -g src/main.cpp src/Fingerprint.cpp src/KNN.cpp -o src/detector.exe
```

## Cấu hình AI

Các biến môi trường trong `.env` ở thư mục gốc:

```env
OPENROUTER_API_KEY=sk-or-v1-...
OPENROUTER_MODEL=recursive/flint-v1.0:free
```

API key chỉ được đọc ở backend, không lộ ra frontend. File `.env` đã nằm trong `.gitignore`.

## Quy ước phân loại

- `similarity (%)` = `cosine_similarity * 100`.
- `plagiarism`: KNN kết luận cặp bài đạo văn.
- `suspicious`: cosine ≥ 0.5.
- `innocent`: các trường hợp còn lại.
- Cụm đạo văn: gom bằng Union-Find với các cặp có độ tương đồng ≥ 50%.

## API chính

| Endpoint | Mô tả |
|---|---|
| `POST /api/upload` | Tải file/zip và bắt đầu quét nền |
| `GET /api/job/<job_id>` | Theo dõi trạng thái đợt quét |
| `GET /api/history` | Danh sách lịch sử quét |
| `GET /api/results` | Kết quả chi tiết một đợt quét |
| `POST /api/evidence` | Bằng chứng trùng lặp giữa hai file |
| `POST /api/compare-raw` | So sánh trực tiếp hai đoạn mã |
| `POST /api/ai` | Chatbot AI (dữ liệu từ SQLite) |
| `POST /api/ai/assess` | AI đánh giá cặp nghi vấn |
| `POST /api/ai/summary` | AI tóm tắt tổng quan đợt quét |
| `GET /api/ai/status` | Kiểm tra trạng thái cấu hình AI |
| `GET /api/db/stats` | Thống kê cơ sở dữ liệu |

## Đánh giá mô hình

```powershell
python src/evaluate.py data/ground_truth.csv
```

Kết xuất Accuracy, Precision, Recall, F1, confusion matrix và danh sách cặp dự đoán sai.
