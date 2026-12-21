#include <iostream>
#include <fstream>
#include <iomanip>
#include <sstream>
#include <string>
#include <vector>
#include <filesystem>
#include <algorithm>
#include <cstdio>
#include <thread>
#include <atomic>
#include "Fingerprint.h"
#include "KNN.h"

using namespace std;
namespace fs = filesystem;


// ============================================================
// NÂNG CẤP: THAM SỐ THUẬT TOÁN GOM MỘT CHỖ
// ============================================================

const int K_GRAM_SIZE = 5;
const int WINDOW_SIZE = 4;
const int KNN_K = 3;


// ============================================================
// NÂNG CẤP JSON: ESCAPE CHUỖI
// ============================================================
//
// Trước đây results.json được ghép chuỗi thẳng: nếu tên file chứa
// " hoặc \ thì file JSON bị hỏng (không parse được). Hàm này escape
// đúng chuẩn JSON mọi ký tự đặc biệt.
// ============================================================

string jsonEscape(const string& text)
{
    string escaped;
    escaped.reserve(text.size() + 4);

    char buf[7];

    for (unsigned char c : text)
    {
        switch (c)
        {
            case '"':
                escaped += "\\\"";
                break;

            case '\\':
                escaped += "\\\\";
                break;

            case '\b':
                escaped += "\\b";
                break;

            case '\f':
                escaped += "\\f";
                break;

            case '\n':
                escaped += "\\n";
                break;

            case '\r':
                escaped += "\\r";
                break;

            case '\t':
                escaped += "\\t";
                break;

            default:
                if (c < 0x20)
                {
                    snprintf(
                        buf,
                        sizeof(buf),
                        "\\u%04x",
                        c);

                    escaped += buf;
                }
                else
                {
                    escaped += static_cast<char>(c);
                }
        }
    }

    return escaped;
}


// ============================================================
// ĐỌC FILE
// ============================================================

string readFile(const string& filename)
{
    ifstream file(filename);

    if (!file.is_open())
    {
        cout << "Khong the mo file: "
             << filename
             << endl;

        return "";
    }

    stringstream buffer;

    buffer << file.rdbuf();

    file.close();

    return buffer.str();
}


// ============================================================
// LẤY TÊN FILE
// ============================================================

string getFileName(const string& path)
{
    fs::path filePath(path);

    return filePath.filename().string();
}


// ============================================================
// GHI KẾT QUẢ JSON
// ============================================================

void writeJsonResult(
    ofstream& file,
    const string& programA,
    const string& programB,
    const FeatureVector& feature,
    int k,
    int prediction,
    double confidence,
    bool& firstResult)
{
    if (!firstResult)
    {
        file << ",\n";
    }

    firstResult = false;

    file << "        {\n";

    // FIX: tên file phải escape để JSON luôn hợp lệ
    // (trước đây nếu tên chứa " hoặc \ thì JSON hỏng)
    file << "            \"program_a\": \""
         << jsonEscape(getFileName(programA))
         << "\",\n";

    file << "            \"program_b\": \""
         << jsonEscape(getFileName(programB))
         << "\",\n";

    file << "            \"features\": {\n";

    file << fixed
         << setprecision(4);

    file << "                \"cosine_similarity\": "
         << feature.cosine
         << ",\n";

    file << "                \"fingerprint_overlap\": "
         << feature.fingerprintOverlap
         << ",\n";

    file << "                \"token_similarity\": "
         << feature.tokenSimilarity
         << ",\n";

    // NÂNG CẤP: feature thứ 4 (cấu trúc control flow)
    file << "                \"structure_similarity\": "
         << feature.structureSimilarity
         << "\n";

    file << "            },\n";

    file << "            \"knn\": {\n";

    file << "                \"k\": "
         << k
         << ",\n";

    // NÂNG CẤP: trường boolean is_plagiarism.
    // Trước đây frontend phải đoán qua chuỗi label tiếng Việt
    // (includes("KHONG") / includes("CO")) và liên tục gãy.
    // Giờ kết luận nằm trong data, label chỉ dùng để hiển thị.
    if (prediction == 1)
    {
        file << "                \"is_plagiarism\": true,\n";
    }
    else
    {
        file << "                \"is_plagiarism\": false,\n";
    }

    file << "                \"label\": \"";

    if (prediction == 1)
    {
        file << "CO DAU HIEU DAO VAN";
    }
    else
    {
        file << "KHONG CO DAU HIEU DAO VAN";
    }

    file << "\",\n";

    file << "                \"confidence\": "
         << confidence * 100.0
         << "\n";

    file << "            }\n";

    file << "        }";
}


// ============================================================
// IN BẢNG FINGERPRINT
// ============================================================

void printFingerprintTable(
    const string& programName,
    const vector<Fingerprint>& fingerprints)
{
    cout << "\n";
    cout << programName << "\n";

    cout << left
         << setw(8) << "STT"
         << setw(25) << "Hash"
         << setw(12) << "Position"
         << endl;

    cout << "------------------------------------------------------------\n";

    for (size_t i = 0;
         i < fingerprints.size();
         i++)
    {
        cout << left
             << setw(8)
             << i + 1

             << setw(25)
             << fingerprints[i].hash

             << setw(12)
             << fingerprints[i].position

             << endl;
    }

    cout << "\nSo luong Fingerprint: "
         << fingerprints.size()
         << endl;
}


// ============================================================
// NÂNG CẤP CACHE: DỮ LIỆU CỦA 1 FILE TÍNH 1 LẦN
// ============================================================
//
// Trước đây mỗi cặp so sánh đều đọc lại file, tách token, chuẩn
// hóa và fingerprint lại từ đầu (mỗi file bị xử lý n-1 lần).
// Giờ mỗi file chỉ xử lý MỘT lần rồi cache; các cặp chỉ tính
// similarity từ dữ liệu đã cache.
// ============================================================

struct FileData
{
    string path;
    string fileName;

    // Chuẩn hóa token dùng cho tokenSimilarity
    vector<string> normalizedTokens;

    // Fingerprint cache cho mọi cặp so sánh
    vector<Fingerprint> fingerprints;
};

bool loadFileData(
    const string& filePath,
    FileData& data)
{
    string code = readFile(filePath);

    if (code.empty())
        return false;

    data.path = filePath;
    data.fileName = getFileName(filePath);

    cout << "\n";
    cout << "======================================================================\n";
    cout << "XU LY FILE: " << data.fileName << endl;
    cout << "======================================================================\n";

    vector<string> tokens = tokenize(code);

    data.normalizedTokens = normalizeTokens(tokens);

    data.fingerprints = generateFingerprintsFromTokens(
        data.normalizedTokens,
        K_GRAM_SIZE,
        WINDOW_SIZE);

    // In bảng fingerprint MỘT lần cho từng file
    // (trước đây in 2 lần cho mỗi cặp => n-1 lần cho mỗi file)
    cout << "\n";
    printFingerprintTable(data.fileName, data.fingerprints);

    return true;
}

// ============================================================
// TÍNH FEATURE CỦA MỘT CẶP (TỪ CACHE, KHÔNG ĐỌC FILE LẠI)
// ============================================================

FeatureVector computePairFeatures(
    const FileData& a,
    const FileData& b)
{
    FeatureVector feature;

    feature.cosine = cosineSimilarity(
        a.fingerprints, b.fingerprints);

    feature.fingerprintOverlap = fingerprintOverlap(
        a.fingerprints, b.fingerprints);

    feature.tokenSimilarity = tokenSimilarity(
        a.normalizedTokens, b.normalizedTokens);

    // NÂNG CẤP: feature thứ 4 — khUNG XƯƠNG control flow
    feature.structureSimilarity = structureSimilarity(
        a.normalizedTokens, b.normalizedTokens);

    return feature;
}

// ============================================================
// IN KẾT QUẢ CỦA MỘT CẶP
// ============================================================

void printPairResult(
    int order,
    const FileData& a,
    const FileData& b,
    const FeatureVector& feature,
    int prediction,
    double confidence)
{
    cout << "\n";
    cout << "======================================================================\n";
    cout << order << ". SO SANH: "
         << a.fileName << " <--> " << b.fileName
         << endl;
    cout << "======================================================================\n";

    cout << fixed << setprecision(4);

    cout << "Cosine Similarity      : " << feature.cosine << endl;
    cout << "Fingerprint Overlap    : " << feature.fingerprintOverlap << endl;
    cout << "Token Similarity       : " << feature.tokenSimilarity << endl;
    cout << "Structure Similarity   : " << feature.structureSimilarity << endl;

    cout << "\n";
    cout << "========================================\n";
    cout << "             AI - KNN\n";
    cout << "========================================\n";

    cout << "K = " << KNN_K << "\n";

    cout << "Label: "
         << (prediction == 1 ? "CO DAU HIEU DAO VAN\n"
                             : "KHONG CO DAU HIEU DAO VAN\n");

    cout << "Confidence: "
         << confidence * 100.0
         << "%\n";
}


// ============================================================
// NÂNG CẤP: ĐỌC DỮ LIỆU HUẤN LUYỆN TỪ CSV
// ============================================================
//
// Trước đây 8 mẫu training được hardcode trong main.cpp, còn file
// data/training_data.csv tồn tại nhưng KHÔNG ever được đọc.
// Giờ KNN học từ CSV nên chỉ cần sửa/thêm mẫu trong file là được,
// không phải build lại code.
//
// Định dạng: cosine_similarity,fingerprint_overlap,token_similarity,label
// (label: 0 = bình thường, 1 = có dấu hiệu đạo văn)
//
// Trả về số mẫu đã nạp thành công (0 nếu không đọc được).
// ============================================================

int loadTrainingDataFromCsv(
    const string& csvPath,
    KNN& knn)
{
    ifstream file(csvPath);

    if (!file.is_open())
        return 0;

    int sampleCount = 0;

    string line;

    // NÂNG CẤP: đọc header để biết cột nào là feature nào
    // (hỗ trợ tương thích cả CSV 3 feature cũ và 4 feature mới)
    int idxCosine = 0;
    int idxOverlap = 1;
    int idxToken = 2;
    int idxStructure = -1; // CSV cũ không có cột này
    int idxLabel = 3;

    bool headerParsed = false;

    while (getline(file, line))
    {
        // Bỏ dòng trống / còn sót \r (file từ Windows)
        if (line.empty() || line == "\r")
            continue;

        if (!line.empty() && line.back() == '\r')
            line.pop_back();

        // Tách theo dấu phẩy
        vector<string> columns;

        string column;
        stringstream lineStream(line);

        while (getline(lineStream, column, ','))
            columns.push_back(column);

        if (columns.empty())
            continue;

        // --------------------------------------------------------
        // Dòng tiêu đề: ánh xạ vị trí cột theo tên
        // --------------------------------------------------------
        if (!headerParsed &&
            line.find("cosine") != string::npos)
        {
            for (size_t c = 0; c < columns.size(); c++)
            {
                string name = columns[c];

                // chuyển về chữ thường để khớp tên
                transform(
                    name.begin(),
                    name.end(),
                    name.begin(),
                    [](unsigned char ch)
                    {
                        return static_cast<char>(tolower(ch));
                    });

                if (name.find("cosine") != string::npos)
                    idxCosine = static_cast<int>(c);
                else if (name.find("overlap") != string::npos)
                    idxOverlap = static_cast<int>(c);
                else if (name == "token_similarity")
                    idxToken = static_cast<int>(c);
                else if (name.find("structure") != string::npos)
                    idxStructure = static_cast<int>(c);
                else if (name == "label")
                    idxLabel = static_cast<int>(c);
            }

            headerParsed = true;
            continue;
        }

        try
        {
            FeatureVector feature;

            feature.cosine =
                stod(columns.at(idxCosine));

            feature.fingerprintOverlap =
                stod(columns.at(idxOverlap));

            feature.tokenSimilarity =
                stod(columns.at(idxToken));

            feature.structureSimilarity =
                (idxStructure >= 0)
                    ? stod(columns.at(idxStructure))
                    : 0.0;

            int label =
                stoi(columns.at(idxLabel)) == 1 ? 1 : 0;

            knn.addSample(feature, label);

            sampleCount++;
        }
        catch (...)
        {
            // Dòng sai định dạng -> bỏ qua
            continue;
        }
    }

    return sampleCount;
}


// ============================================================
// Fallback: dữ liệu mẫu tối thiểu
// (chỉ dùng khi không tìm thấy training_data.csv)
// ============================================================

void addFallbackTrainingSamples(KNN& knn)
{
    // NHÓM CÓ DẤU HIỆU ĐẠO VĂN (copy + rename giữ cấu trúc)
    knn.addSample({1.00, 1.00, 1.00, 1.00}, 1);
    knn.addSample({0.85, 0.75, 0.92, 0.95}, 1);
    knn.addSample({0.75, 0.65, 0.88, 0.90}, 1);
    knn.addSample({0.80, 0.70, 0.80, 1.00}, 1);

    // NHÓM KHÔNG CÓ DẤU HIỆU ĐẠO VĂN
    knn.addSample({0.20, 0.20, 0.90, 0.50}, 0);
    knn.addSample({0.15, 0.10, 0.85, 0.40}, 0);
    knn.addSample({0.25, 0.20, 0.80, 0.60}, 0);
    knn.addSample({0.30, 0.25, 0.88, 0.45}, 0);
}


// ============================================================
// MAIN
// ============================================================

int main()
{
    cout << "======================================================================\n";

    cout << "              FINGERPRINT PLAGIARISM DETECTOR\n";

    cout << "======================================================================\n";


    // ========================================================
    // TÌM TẤT CẢ FILE CPP
    // ========================================================

    string dataFolder =
        "../data";


    vector<string> files;


    if (!fs::exists(dataFolder))
    {
        cerr << "Khong tim thay folder: "
             << dataFolder
             << endl;

        return 1;
    }


    for (const auto& entry :
         fs::directory_iterator(dataFolder))
    {
        if (!entry.is_regular_file())
            continue;


        fs::path path =
            entry.path();


        string extension =
            path.extension().string();


        // NÂNG CẤP: mở rộng loại file ngoài .cpp (viết thường
        // để so sánh không phân biệt hoa/thường trên Windows)
        string extensionLower = extension;

        transform(
            extensionLower.begin(),
            extensionLower.end(),
            extensionLower.begin(),
            [](unsigned char c)
            {
                return static_cast<char>(tolower(c));
            });

        if (extensionLower == ".cpp" ||
            extensionLower == ".c" ||
            extensionLower == ".h" ||
            extensionLower == ".hpp")
        {
            files.push_back(
                path.string()
            );
        }
    }


    // ========================================================
    // KIỂM TRA SỐ LƯỢNG FILE
    // ========================================================

    if (files.size() < 2)
    {
        cerr << "Can it nhat 2 file (.cpp/.c/.h/.hpp) de thuc hien so sanh.\n";

        return 1;
    }


    // ========================================================
    // SẮP XẾP TÊN FILE
    // ========================================================

    sort(
        files.begin(),
        files.end()
    );


    cout << "\n";
    cout << "So luong bai thi tim thay: "
         << files.size()
         << endl;


    cout << "\nDanh sach file:\n";


    for (size_t i = 0;
         i < files.size();
         i++)
    {
        cout << i + 1
             << ". "
             << getFileName(files[i])
             << endl;
    }


    // ========================================================
    // NÂNG CẤP CACHE: XỬ LÝ MỖI FILE MỘT LẦN
    // ========================================================
    // Tokenize + normalize + fingerprint mỗi file một lần rồi
    // cache; các cặp so sánh chỉ dùng lại dữ liệu đã tính.
    // ========================================================

    cout << "\n";
    cout << "====== NAP & CACHE FINGERPRINT TAT CA FILE ======\n";

    vector<FileData> fileDatas;

    for (const string& filePath : files)
    {
        FileData data;

        if (loadFileData(filePath, data))
        {
            fileDatas.push_back(move(data));
        }
        else
        {
            cerr << "Bo qua file loi: "
                 << filePath
                 << endl;
        }
    }

    if (fileDatas.size() < 2)
    {
        cerr << "Sau khi loai bo file loi, con lai khong du 2 file de so sanh.\n";

        return 1;
    }


    // ========================================================
    // TẠO JSON
    // ========================================================

    ofstream jsonFile(
        "../data/results.json"
    );


    if (!jsonFile.is_open())
    {
        cerr << "\nKhong the tao file results.json\n";

        return 1;
    }


    jsonFile << "{\n";

    jsonFile << "    \"total_programs\": "
             << files.size()
             << ",\n";

    jsonFile << "    \"results\": [\n";


    bool firstResult = true;


    // ========================================================
    // NÂNG CẤP: DỮ LIỆU HUẤN LUYỆN TỪ CSV
    // ========================================================

    KNN knn(3);

    int trainingSampleCount =
        loadTrainingDataFromCsv(
            "../data/training_data.csv",
            knn);

    if (trainingSampleCount > 0)
    {
        cout << "\n";
        cout << "Da nap "
             << trainingSampleCount
             << " mau hoc tu: ../data/training_data.csv\n";
    }
    else
    {
        cout << "\n";
        cout << "Warning: khong doc duoc training_data.csv, dung du lieu fallback (8 mau).\n";

        addFallbackTrainingSamples(knn);
    }


    // ========================================================
    // IN DATASET
    // ========================================================

    knn.printTrainingData();


    // ========================================================
    // NÂNG CẤP SONG SONG HÓA: SO SÁNH TẤT CẢ CÁC CẶP
    // ========================================================
    // Feature từng cặp được tính ĐA LUỒNG trên dữ liệu đã cache
    // (cosine/overlap/tokenSimilarity chỉ đọc, an toàn luồng).
    // KNN + in console + ghi JSON vẫn chạy tuần tự ở luồng chính
    // để kết quả giữ nguyên thứ tự và không xung đột I/O.
    // ========================================================

    vector<pair<size_t, size_t>> pairs;

    for (size_t i = 0; i < fileDatas.size(); i++)
    {
        for (size_t j = i + 1; j < fileDatas.size(); j++)
        {
            pairs.push_back({i, j});
        }
    }

    vector<FeatureVector> pairFeatures(pairs.size());

    unsigned int numThreads = thread::hardware_concurrency();

    if (numThreads == 0)
        numThreads = 2;

    if (numThreads > pairs.size())
        numThreads = static_cast<unsigned int>(pairs.size());

    cout << "\n";
    cout << "So cap can so sanh: " << pairs.size() << "\n";
    cout << "So luong threads song song: " << numThreads << "\n";

    atomic<size_t> nextPair(0);

    auto pairWorker = [&]()
    {
        for (;;)
        {
            size_t p = nextPair.fetch_add(1);

            if (p >= pairs.size())
                break;

            const FileData& a = fileDatas[pairs[p].first];
            const FileData& b = fileDatas[pairs[p].second];

            pairFeatures[p] = computePairFeatures(a, b);
        }
    };

    vector<thread> workers;

    for (unsigned int t = 0; t < numThreads; t++)
        workers.emplace_back(pairWorker);

    for (thread& t : workers)
        t.join();

    cout << "Tinh toan song song hoan tat.\n";

    // Luồng chính: KNN + in kết quả + ghi JSON theo thứ tự
    int totalComparisons = 0;

    for (size_t p = 0; p < pairs.size(); p++)
    {
        const FileData& a = fileDatas[pairs[p].first];
        const FileData& b = fileDatas[pairs[p].second];

        FeatureVector feature = pairFeatures[p];

        int prediction =
            knn.predict(feature);

        double confidence =
            knn.confidence(feature);

        printPairResult(
            static_cast<int>(p + 1),
            a,
            b,
            feature,
            prediction,
            confidence);

        writeJsonResult(
            jsonFile,
            a.path,
            b.path,
            feature,
            KNN_K,
            prediction,
            confidence,
            firstResult
        );

        totalComparisons++;
    }


    // ========================================================
    // ĐÓNG JSON
    // ========================================================

    jsonFile << "\n";

    jsonFile << "    ]\n";

    jsonFile << "}\n";

    jsonFile.close();


    // ========================================================
    // HOÀN THÀNH
    // ========================================================

    cout << "\n";
    cout << "======================================================================\n";

    cout << "                         HOAN THANH\n";

    cout << "======================================================================\n";


    cout << "\nTong so bai thi: "
         << files.size()
         << endl;


    cout << "Tong so cap da so sanh: "
         << totalComparisons
         << endl;


    cout << "\nKet qua da duoc luu vao:\n";

    cout << "../data/results.json\n";


    return 0;
}