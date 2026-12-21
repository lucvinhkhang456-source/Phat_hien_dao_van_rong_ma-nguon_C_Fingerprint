#include "Fingerprint.h"

#include <iostream>
#include <sstream>
#include <iomanip>
#include <unordered_set>
#include <unordered_map>
#include <algorithm>
#include <cctype>
#include <cmath>
using namespace std;

// ============================================================
// TÁCH TOKEN
// ============================================================

vector<string> tokenize(const string& code)
{
    vector<string> tokens;

    string current;

    size_t n = code.length();

    for (size_t i = 0; i < n; i++)
    {
        char c = code[i];

        // Comment //
        if (c == '/' && i + 1 < n && code[i + 1] == '/')
        {
            while (i < n && code[i] != '\n')
                i++;

            continue;
        }

        // Comment /*
        if (c == '/' && i + 1 < n && code[i + 1] == '*')
        {
            i += 2;

            while (i + 1 < n)
            {
                if (code[i] == '*' && code[i + 1] == '/')
                {
                    i++;
                    break;
                }

                i++;
            }

            continue;
        }

        // FIX: Chuỗi literal "..."
        // Trước đây dấu " bị tách thành token đơn lẻ trước khi kịp
        // kiểm tra nhánh string -> nhánh này chưa bao giờ chạy.
        // Giờ quét nguyên chuỗi (kể cả ký tự escape \") thành 1 token.
        if (c == '"')
        {
            if (!current.empty())
            {
                tokens.push_back(current);
                current.clear();
            }

            string lit = "\"";
            i++;

            while (i < n)
            {
                // Ký tự escape: \" \\ \n ...
                if (code[i] == '\\' && i + 1 < n)
                {
                    lit += code[i];
                    lit += code[i + 1];
                    i += 2;
                    continue;
                }

                // Dấu " đóng chuỗi (escape đã bị loại ở trên)
                if (code[i] == '"')
                {
                    lit += code[i];
                    i++;
                    break;
                }

                // Chuỗi không đóng trong 1 dòng -> dừng an toàn
                if (code[i] == '\n')
                    break;

                lit += code[i];
                i++;
            }

            i--; // vòng for sẽ tự i++

            tokens.push_back(lit);
            continue;
        }

        // FIX: Ký tự literal '...' ('a', '\n', '0')
        if (c == '\'')
        {
            if (!current.empty())
            {
                tokens.push_back(current);
                current.clear();
            }

            string lit = "'";
            i++;

            while (i < n)
            {
                if (code[i] == '\\' && i + 1 < n)
                {
                    lit += code[i];
                    lit += code[i + 1];
                    i += 2;
                    continue;
                }

                if (code[i] == '\'')
                {
                    lit += code[i];
                    i++;
                    break;
                }

                if (code[i] == '\n')
                    break;

                lit += code[i];
                i++;
            }

            i--;

            tokens.push_back(lit);
            continue;
        }

        // FIX: Preprocessor directive (#include, #define, #ifndef...)
        // Trước đây chỉ "include" vào từ khóa, còn "<iostream>" bị
        // token hóa như code bình thường -> gây nhiễu fingerprint.
        if (c == '#')
        {
            while (i < n && code[i] != '\n')
                i++;

            continue;
        }

        // Khoảng trắng
        if (isspace(static_cast<unsigned char>(c)))
        {
            if (!current.empty())
            {
                tokens.push_back(current);
                current.clear();
            }

            continue;
        }

        // Số literal
        // FIX: hỗ trợ hex 0x1F, float 1.5, số mũ 1e-3, suffix 1.5f
        // Trước đây 1.5 bị tách thành "1" "." "5" => "VAR" sai.
        // Lưu ý: chỉ nhận số khi KHÔNG đang giữa 1 identifier
        // (ví dụ area1, var2 chữ số là phần của tên biến).
        if (isdigit(static_cast<unsigned char>(c)) && current.empty())
        {
            if (!current.empty())
            {
                tokens.push_back(current);
                current.clear();
            }

            string num;
            num += c;
            i++;

            while (i < n)
            {
                if (isalnum(static_cast<unsigned char>(code[i])))
                {
                    num += code[i];
                    i++;
                    continue;
                }

                // Dấu thập phân 1.5
                if (code[i] == '.' &&
                    i + 1 < n &&
                    (isdigit(static_cast<unsigned char>(code[i + 1])) ||
                     isalpha(static_cast<unsigned char>(code[i + 1]))))
                {
                    num += code[i];
                    i++;
                    continue;
                }

                // Số mũ có dấu: 1e-3, 1.5e+10
                if ((code[i] == '+' || code[i] == '-') &&
                    !num.empty() &&
                    (num.back() == 'e' || num.back() == 'E') &&
                    i + 1 < n &&
                    isdigit(static_cast<unsigned char>(code[i + 1])))
                {
                    num += code[i];
                    i++;
                    continue;
                }

                break;
            }

            i--;

            tokens.push_back(num);
            continue;
        }

        // Chữ hoặc underscore (tên biến/hàm/từ khóa)
        if (isalpha(static_cast<unsigned char>(c)) || c == '_')
        {
            current += c;
        }
        else
        {
            if (!current.empty())
            {
                tokens.push_back(current);
                current.clear();
            }

            // Toán tử 2 ký tự
            // FIX: bổ sung << >> -> :: và :: để stream/namespace
            // không còn bị tách thành token đơn lẻ
            if (i + 1 < n)
            {
                string two;
                two += c;
                two += code[i + 1];

                if (two == "==" ||
                    two == "!=" ||
                    two == "<=" ||
                    two == ">=" ||
                    two == "++" ||
                    two == "--" ||
                    two == "&&" ||
                    two == "||" ||
                    two == "+=" ||
                    two == "-=" ||
                    two == "*=" ||
                    two == "/=" ||
                    two == "<<" ||
                    two == ">>" ||
                    two == "->" ||
                    two == "::")
                {
                    tokens.push_back(two);
                    i++;
                    continue;
                }
            }

            string one;
            one += c;

            tokens.push_back(one);
        }
    }

    if (!current.empty())
        tokens.push_back(current);

    return tokens;
}

// ============================================================
// CHUẨN HÓA TOKEN
// ============================================================

vector<string> normalizeTokens(const vector<string>& tokens)
{
    vector<string> result;

    // Các từ khóa C/C++
    unordered_set<string> keywords =
    {
        "int",
        "float",
        "double",
        "char",
        "bool",
        "void",
        "long",
        "short",
        "signed",
        "unsigned",
        "const",
        "if",
        "else",
        "for",
        "while",
        "do",
        "switch",
        "case",
        "break",
        "continue",
        "return",
        "class",
        "struct",
        "public",
        "private",
        "protected",
        "using",
        "namespace",
        "include",
        "true",
        "false"
    };

    for (size_t i = 0; i < tokens.size(); i++)
    {
        const string& token = tokens[i];

        // FIX: String literal — trước đây tokenizer tách " thành
        // token đơn nên nhánh này chưa bao giờ chạy. Giờ tokenizer
        // gom nguyên chuỗi "..." thành 1 token nên luôn khớp.
        if (token.length() >= 2 &&
            token.front() == '"' &&
            token.back() == '"')
        {
            result.push_back("STRING");
            continue;
        }

        // Char literal 'a' -> coi như hằng số NUM
        if (token.length() >= 2 &&
            token.front() == '\'' &&
            token.back() == '\'')
        {
            result.push_back("NUM");
            continue;
        }

        // Số: kiểm tra bằng chữ số đầu tiên thay vì "toàn bộ là chữ số",
        // nhờ vậy các dạng 0x1F, 1.5f, 1e-3 cũng về NUM.
        // (Tokenizer mới đã gom số nguyên dạng "1.5" thành 1 token.)
        if (!token.empty() && isdigit(static_cast<unsigned char>(token[0])))
        {
            result.push_back("NUM");
            continue;
        }

        // Từ khóa giữ nguyên
        if (keywords.count(token))
        {
            result.push_back(token);
            continue;
        }

        // Tên biến / tên hàm
        if (!token.empty() &&
            (isalpha(static_cast<unsigned char>(token[0])) ||
             token[0] == '_'))
        {
            // NÂNG CẤP NORMALIZATION: phân biệt hàm với biến.
            // Trước đây mọi identifier đều thành "VAR" => 2 chương
            // trình khác nhau chỉ vì khác tên/cấu trúc cũng đạt
            // token_similarity ~0.93. Giờ token đứng ngay trước "(",
            // được gán "FUNC" để giữ lại cấu trúc gọi hàm.
            if (i + 1 < tokens.size() && tokens[i + 1] == "(")
                result.push_back("FUNC");
            else
                result.push_back("VAR");

            continue;
        }

        // Ký hiệu giữ nguyên
        result.push_back(token);
    }

    return result;
}

// ============================================================
// TẠO K-GRAM
// ============================================================

vector<string> createKGrams(
    const vector<string>& tokens,
    int k)
{
    vector<string> kgrams;

    if (tokens.size() < static_cast<size_t>(k))
        return kgrams;

    for (size_t i = 0; i <= tokens.size() - k; i++)
    {
        string gram;

        for (int j = 0; j < k; j++)
        {
            if (j > 0)
                gram += " ";

            gram += tokens[i + j];
        }

        kgrams.push_back(gram);
    }

    return kgrams;
}

// ============================================================
// HASH TOKEN & HASH K-GRAM
// ============================================================
//
// NÂNG CẤP ROLLING HASH:
// Trước đây: mỗi k-gram được tạo thành chuỗi string rồi hash
// nguyên chuỗi với FNV-1a -> tốn O(len·k).
// Giờ: hash từng token một lần (FNV-1a), rồi trượt cửa sổ k-gram
// theo Bing cyclic hash -> mỗi bước trượt tốn O(1), tổng O(len).
// ============================================================

vector<uint64_t> hashTokens(const vector<string>& tokens)
{
    vector<uint64_t> hashes;
    hashes.reserve(tokens.size());

    for (const string& token : tokens)
    {
        uint64_t hash = 1469598103934665603ULL;

        for (unsigned char c : token)
        {
            hash ^= c;
            hash *= 1099511628211ULL;
        }

        hashes.push_back(hash);
    }

    return hashes;
}

static inline uint64_t rotL64(uint64_t value, int bits)
{
    bits &= 63;

    if (bits == 0)
        return value;

    return (value << bits) |
           (value >> (64 - bits));
}

vector<uint64_t> hashKGrams(
    const vector<string>& tokens,
    int k)
{
    vector<uint64_t> hashes;

    if (k <= 0 ||
        tokens.size() < static_cast<size_t>(k))
    {
        return hashes;
    }

    vector<uint64_t> tokenHashes =
        hashTokens(tokens);

    size_t n = tokens.size();

    // Khởi tạo cửa sổ đầu tiên
    uint64_t hash = 0;

    for (size_t i = 0; i < static_cast<size_t>(k); i++)
    {
        hash = rotL64(hash, 1);
        hash ^= tokenHashes[i];
    }

    hashes.push_back(hash);

    int outgoingShift = k & 63;

    // Trượt cửa sổ: XOR vào token mới, XOR ra token rơi khỏi
    // cửa sổ (đã được xoay đủ k lần lúc còn trong cửa sổ)
    for (size_t i = k; i < n; i++)
    {
        hash = rotL64(hash, 1);
        hash ^= tokenHashes[i];
        hash ^= rotL64(tokenHashes[i - k],
                       outgoingShift);

        hashes.push_back(hash);
    }

    return hashes;
}

// ============================================================
// WINNOWING
// ============================================================

vector<Fingerprint> winnowing(
    const vector<uint64_t>& hashes,
    int windowSize)
{
    vector<Fingerprint> fingerprints;

    if (hashes.empty())
        return fingerprints;

    if (hashes.size() <= static_cast<size_t>(windowSize))
    {
        uint64_t minHash = hashes[0];
        int minPos = 0;

        for (size_t i = 1; i < hashes.size(); i++)
        {
            if (hashes[i] <= minHash)
            {
                minHash = hashes[i];
                minPos = static_cast<int>(i);
            }
        }

        fingerprints.push_back(
            {
                minHash,
                minPos
            }
        );

        return fingerprints;
    }

    int lastPosition = -1;

    for (size_t i = 0;
         i + windowSize <= hashes.size();
         i++)
    {
        uint64_t minHash = hashes[i];
        int minPos = static_cast<int>(i);

        for (size_t j = i + 1;
             j < i + windowSize;
             j++)
        {
            if (hashes[j] <= minHash)
            {
                minHash = hashes[j];
                minPos = static_cast<int>(j);
            }
        }

        // Không thêm trùng vị trí
        if (minPos != lastPosition)
        {
            fingerprints.push_back(
                {
                    minHash,
                    minPos
                }
            );

            lastPosition = minPos;
        }
    }

    return fingerprints;
}

// ============================================================
// TẠO FINGERPRINT HOÀN CHỈNH
// ============================================================

vector<Fingerprint> generateFingerprintsFromTokens(
    const vector<string>& normalizedTokens,
    int k,
    int windowSize)
{
    vector<uint64_t> hashes =
        hashKGrams(normalizedTokens, k);

    return winnowing(
        hashes,
        windowSize
    );
}

vector<Fingerprint> generateFingerprints(
    const string& code,
    int k,
    int windowSize)
{
    vector<string> tokens = tokenize(code);

    vector<string> normalized =
        normalizeTokens(tokens);

    return generateFingerprintsFromTokens(
        normalized,
        k,
        windowSize
    );
}

// ============================================================
// COSINE SIMILARITY
// ============================================================

double cosineSimilarity(
    const vector<Fingerprint>& a,
    const vector<Fingerprint>& b)
{
    if (a.empty() || b.empty())
        return 0.0;

    unordered_map<uint64_t, int> freqA;
    unordered_map<uint64_t, int> freqB;

    for (const auto& fp : a)
        freqA[fp.hash]++;

    for (const auto& fp : b)
        freqB[fp.hash]++;

    unordered_set<uint64_t> allHashes;

    for (const auto& item : freqA)
        allHashes.insert(item.first);

    for (const auto& item : freqB)
        allHashes.insert(item.first);

    double dot = 0.0;
    double normA = 0.0;
    double normB = 0.0;

    for (uint64_t h : allHashes)
    {
        double x = freqA[h];
        double y = freqB[h];

        dot += x * y;
        normA += x * x;
        normB += y * y;
    }

    if (normA == 0 || normB == 0)
        return 0.0;

    return dot /
           (sqrt(normA) * sqrt(normB));
}

// ============================================================
// FINGERPRINT OVERLAP
// ============================================================

double fingerprintOverlap(
    const vector<Fingerprint>& a,
    const vector<Fingerprint>& b)
{
    if (a.empty() || b.empty())
        return 0.0;

    unordered_set<uint64_t> setA;
    unordered_set<uint64_t> setB;

    for (const auto& fp : a)
        setA.insert(fp.hash);

    for (const auto& fp : b)
        setB.insert(fp.hash);

    int common = 0;

    for (uint64_t h : setA)
    {
        if (setB.count(h))
            common++;
    }

    return static_cast<double>(common) /
           static_cast<double>(
               min(setA.size(), setB.size())
           );
}

// ============================================================
// TOKEN SIMILARITY
// ============================================================

double tokenSimilarity(
    const vector<string>& a,
    const vector<string>& b)
{
    if (a.empty() || b.empty())
        return 0.0;

    unordered_map<string, int> freqA;
    unordered_map<string, int> freqB;

    for (const string& token : a)
        freqA[token]++;

    for (const string& token : b)
        freqB[token]++;

    unordered_set<string> allTokens;

    for (const auto& item : freqA)
        allTokens.insert(item.first);

    for (const auto& item : freqB)
        allTokens.insert(item.first);

    double dot = 0.0;
    double normA = 0.0;
    double normB = 0.0;

    for (const string& token : allTokens)
    {
        double x = freqA[token];
        double y = freqB[token];

        dot += x * y;
        normA += x * x;
        normB += y * y;
    }

    if (normA == 0 || normB == 0)
        return 0.0;

    return dot /
           (sqrt(normA) * sqrt(normB));
}

// ============================================================
// NÂNG CẤP: STRUCTURE SIMILARITY (FEATURE THỨ 4)
// ============================================================
// Sau normalization, 2 chương trình C++ khác nhau vẫn đạt
// token_similarity ~0.9 vì dùng chung boilerplate ngôn ngữ
// ("using namespace std", "int main", "return 0"...).
//
// Feature này bỏ hết tên/boilerplate và chỉ giữ KHUNG XƯƠNG
// control flow: if/else/for/while/do/switch/case/break/
// continue/return cùng { } ( ) ;
//
// - Copy + rename biến/hàm  -> cấu trúc gần y hệt -> điểm cao.
// - Viết bài thật sự khác   -> khung lệnh khác -> điểm thấp.
//
// So khớp bằng LCS (Longest Common Subsequence), mỗi bên giới
// hạn 2000 token để chi phí O(n·m) không vượt kiểm soát.
// ============================================================

static bool isStructureToken(const string& token)
{
    static const unordered_set<string> keywords =
    {
        "if", "else", "for", "while",
        "do", "switch", "case",
        "break", "continue", "return"
    };

    return keywords.count(token) ||
           token == "{" ||
           token == "}" ||
           token == "(" ||
           token == ")" ||
           token == ";";
}

static vector<string> filterStructureTokens(
    const vector<string>& tokens)
{
    vector<string> structure;
    structure.reserve(tokens.size());

    for (const string& token : tokens)
    {
        if (structure.size() >= 2000)
            break;

        if (isStructureToken(token))
            structure.push_back(token);
    }

    return structure;
}

double structureSimilarity(
    const vector<string>& a,
    const vector<string>& b)
{
    vector<string> structureA =
        filterStructureTokens(a);

    vector<string> structureB =
        filterStructureTokens(b);

    if (structureA.empty() || structureB.empty())
        return 0.0;

    size_t m = structureA.size();
    size_t n = structureB.size();

    // LCS bằng DP 2 hàng để tiết kiệm bộ nhớ
    vector<int> previousRow(n + 1, 0);
    vector<int> currentRow(n + 1, 0);

    for (size_t i = 1; i <= m; i++)
    {
        currentRow[0] = 0;

        for (size_t j = 1; j <= n; j++)
        {
            if (structureA[i - 1] == structureB[j - 1])
            {
                currentRow[j] = previousRow[j - 1] + 1;
            }
            else
            {
                currentRow[j] = max(
                    previousRow[j],
                    currentRow[j - 1]);
            }
        }

        swap(previousRow, currentRow);
    }

    int lcsLength = previousRow[n];

    return 2.0 * static_cast<double>(lcsLength) /
           static_cast<double>(m + n);
}

