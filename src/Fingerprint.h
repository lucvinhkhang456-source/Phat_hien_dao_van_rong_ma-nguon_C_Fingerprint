#ifndef FINGERPRINT_H
#define FINGERPRINT_H

#include <string>
#include <vector>
#include <cstdint>

using namespace std;

struct Fingerprint
{
    uint64_t hash;
    int position;
};

vector<string> tokenize(const string& code);

vector<string> normalizeTokens(const vector<string>& tokens);

vector<string> createKGrams(
    const vector<string>& tokens,
    int k
);

// MỘT TOKEN - MỘT HASH: hash FNV-1a từng token (tính 1 lần cho
// cả chuỗi, tái sử dụng khi trượt cửa sổ k-gram)
vector<uint64_t> hashTokens(
    const vector<string>& tokens
);

// NÂNG CẤP ROLLING HASH: hash k-gram theo Bing cyclic hash.
// Trước đây hash từng chuỗi k-gram là O(len·k); giờ mỗi bước
// trượt cửa sổ tốn O(1) (XOR ra token cuối, XOR vào token mới)
// => toàn bộ là O(len).
vector<uint64_t> hashKGrams(
    const vector<string>& tokens,
    int k
);

vector<Fingerprint> winnowing(
    const vector<uint64_t>& hashes,
    int windowSize
);

vector<Fingerprint> generateFingerprints(
    const string& code,
    int k = 5,
    int windowSize = 4
);

// NÂNG CẤP CACHE: tạo fingerprint từ token ĐÃ chuẩn hóa —
// mỗi file chỉ tokenize/normalize/hash/winnow MỘT lần thay vì
// tính lại từ đầu cho từng cặp so sánh.
vector<Fingerprint> generateFingerprintsFromTokens(
    const vector<string>& normalizedTokens,
    int k,
    int windowSize
);

double cosineSimilarity(
    const vector<Fingerprint>& a,
    const vector<Fingerprint>& b
);

double fingerprintOverlap(
    const vector<Fingerprint>& a,
    const vector<Fingerprint>& b
);

double tokenSimilarity(
    const vector<string>& a,
    const vector<string>& b
);

// NÂNG CẤP: feature thứ 4 — độ tương đồng CẤU TRÚC.
// Lọc chuỗi token chỉ giữ control flow (if/for/while/.../ { } ( ) ;)
// rồi so khớp bằng LCS. Kháng rename biến/hàm, và phát hiện được
// kẻ đạo văn giữ nguyên khung cấu trúc để lách token similarity.
double structureSimilarity(
    const vector<string>& a,
    const vector<string>& b
);

void printFingerprintTable(
    const string& programName,
    const vector<Fingerprint>& fingerprints
);

#endif