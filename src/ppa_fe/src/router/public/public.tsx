
import UploadPage from "../../pages/UploadPage";
import Dashboard from "../../pages/Dashboard";
import ResultsPage from "../../pages/ResultsPage";
import ComparePage from "../../pages/ComparePage";
import RelationsPage from "../../pages/RelationsPage";
import AiClusterPage from "../../pages/AiClusterPage";
import AiChatPage from "../../pages/AiChatPage";

export const publicRoutes = [
  { path: "/dashboard", element: <Dashboard /> },
  { path: "/upload", element: <UploadPage /> },
  { path: "/results", element: <ResultsPage /> },
  // Đã bỏ nhánh /ai-detect (Phân loại AI, kho mẫu, trang phân tích 34 chỉ số).
  // Mô hình cụm vẫn giữ vì dùng trực tiếp file đã import từ SQLite.
  { path: "/clusters", element: <AiClusterPage /> },
  { path: "/ai-chat", element: <AiChatPage /> },
  { path: "/compare", element: <ComparePage /> },
  { path: "/relations", element: <RelationsPage /> },
];
