# ppa_fe — Giao diện CodePrint (React + TypeScript + Vite)

Frontend này đọc dữ liệu thật từ backend Flask của dự án `FingerprintPlagiarism`.
Không còn dùng dữ liệu mock cho Dashboard / Kết quả / Quan hệ / So sánh.

## Chạy dự án

1. Chạy backend ở thư mục gốc repo:

   ```powershell
   python src/app.py
   ```

   Backend mặc định lắng nghe tại `http://localhost:5000`.

2. Chạy frontend:

   ```powershell
   cd src/ppa_fe
   npm install
   npm run dev
   ```

3. Mở `http://127.0.0.1:5173`.

## Cấu hình địa chỉ backend

Mặc định frontend gọi `http://localhost:5000`. Khi backend ở máy khác, tạo file
`.env.local` trong `src/ppa_fe`:

```env
VITE_API_BASE_URL=http://192.168.1.10:5000
```

Sau đó chạy lại `npm run dev` hoặc build lại.

## Cấu hình API key cho AI chatbot

API key **không** nhập trên frontend. Nó chỉ nhập ở backend Flask, gồm:

- File `.env` ở thư mục gốc project (`D:\TL\FingerprintPlagiarism\.env`), hoặc
- Biến môi trường `OPENROUTER_API_KEY` trên máy chạy `python src/app.py`.

Cách nhanh nhất:

```powershell
Copy-Item .env.example .env
notepad .env
# dán key vào dòng OPENROUTER_API_KEY=...
python src/app.py
```

Backend đọc `OPENROUTER_API_KEY` server-side và gọi OpenRouter. Frontend chỉ
gọi `/api/ai` nên key không xuất hiện trong bundle React.

Chatbot tại `/ai-chat` dùng model mặc định:

```text
recursive/flint-v1.0:free
```

Người dùng tự đổi model bằng:

```env
OPENROUTER_MODEL=recursive/flint-v1.0:free
```

trong file `.env` ở thư mục gốc, rồi khởi động lại backend.

## Luồng dữ liệu

- `src/api/backend.ts`: nơi duy nhất gọi HTTP tới Flask
  (`/api/history`, `/api/results`, `/api/upload`, `/api/job/<id>`, `/api/evidence`).
- `src/data/backendAdapter.ts`: chuyển JSON backend (`results`, `raw_codes`,
  `ai_assessments`) thành `Submission[]` và `PairRelation[]` cho UI.
- `src/hooks/useBackendData.ts`: tải lịch sử + chi tiết đợt quét, có
  loading/error/reload. Trang So sánh tự chọn đợt gần nhất có lưu raw code.
- `?file=<tên_analysis>` trên URL quyết định đợt quét đang xem, nhờ đó
  Dashboard / Kết quả / Quan hệ / So sánh dùng chung một lựa chọn.

## Quy ước hiển thị

- `similarity` (%) = `cosine_similarity * 100` (làm tròn).
- Nhãn `plagiarism` nếu KNN kết luận cặp đạo văn.
- Nhãn `suspicious` nếu cosine ≥ 0.5.
- Còn lại là `innocent`.
- Cụm liên kết dùng union-find với các cặp tương đồng ≥ 50%.

## Lệnh hữu ích

```powershell
npm run build    # kiểm tra TypeScript và build production
npm run lint     # chạy ESLint
npm run preview  # xem bản build
```
