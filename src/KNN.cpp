#include "KNN.h"

#include <iostream>
#include <cmath>
#include <algorithm>
#include <iomanip>
using namespace std;

// ============================================================
// CONSTRUCTOR
// ============================================================

KNN::KNN(int k)
{
    this->k = k;
}

// ============================================================
// THÊM DỮ LIỆU HUẤN LUYỆN
// ============================================================

void KNN::addSample(
    FeatureVector feature,
    int label)
{
    trainingData.push_back(
        {feature,
         label});
}

// ============================================================
// TÍNH KHOẢNG CÁCH EUCLIDEAN
// ============================================================

double KNN::distance(
    const FeatureVector &a,
    const FeatureVector &b)
{
    double d1 =
        a.cosine -
        b.cosine;

    double d2 =
        a.fingerprintOverlap -
        b.fingerprintOverlap;

    double d3 =
        a.tokenSimilarity -
        b.tokenSimilarity;

    double d4 =
        a.structureSimilarity -
        b.structureSimilarity;

    return sqrt(
        d1 * d1 +
        d2 * d2 +
        d3 * d3 +
        d4 * d4);
}

// ============================================================
// TÌM K HÀNG XÓM GẦN NHẤT
// ============================================================
//
// NÂNG CẤP: predict() và confidence() trước đây lặp lại toàn bộ
// việc tính khoảng cách và sort (tốn gấp đôi thời gian). Giờ cả
// hai cùng dùng hàm này.
// ============================================================

vector<KNN::Neighbor> KNN::findSortedNeighbors(
    const FeatureVector& feature)
{
    vector<Neighbor> neighbors;

    for (const auto& sample : trainingData)
    {
        neighbors.push_back(
            {distance(feature, sample.feature),
             sample.label});
    }

    // Sắp xếp từ gần nhất đến xa nhất
    sort(
        neighbors.begin(),
        neighbors.end(),
        [](const Neighbor& a,
           const Neighbor& b)
        {
            return a.distance < b.distance;
        });

    return neighbors;
}

// ============================================================
// DỰ ĐOÁN
// ============================================================

int KNN::predict(
    const FeatureVector& feature)
{
    if (trainingData.empty())
        return 0;

    vector<Neighbor> neighbors =
        findSortedNeighbors(feature);

    int actualK =
        min(
            k,
            static_cast<int>(
                neighbors.size()));

    if (actualK == 0)
        return 0;

    int plagiarismVotes = 0;
    int normalVotes = 0;

    // Lấy K hàng xóm gần nhất
    for (int i = 0; i < actualK; i++)
    {
        if (neighbors[i].label == 1)
            plagiarismVotes++;
        else
            normalVotes++;
    }

    // TÍNH CONFIDENCE

    int maxVotes =
        max(
            plagiarismVotes,
            normalVotes);

    double confidenceValue =
        static_cast<double>(maxVotes) /
        actualK;

    // NGƯỠNG 0.75
    //
    // Nếu confidence >= 0.75
    // thì kết quả theo nhóm có nhiều phiếu hơn.
    //
    // Nếu confidence < 0.75
    // thì không đủ độ tin cậy -> KHÔNG ĐẠO VĂN

    if (confidenceValue >= 0.75)
    {
        if (plagiarismVotes > normalVotes)
            return 1;

        return 0;
    }

    return 0;
}

// ============================================================
// ĐỘ TIN CẬY
// ============================================================

double KNN::confidence(const FeatureVector& feature)
{
    if (trainingData.empty())
        return 0.0;

    vector<Neighbor> neighbors =
        findSortedNeighbors(feature);

    int actualK = min(k, static_cast<int>(neighbors.size()));
    if (actualK == 0)
        return 0.0;

    int plagiarismVotes = 0;
    int normalVotes = 0;
    double sumDistance = 0.0; // Tổng khoảng cách của k hàng xóm

    for (int i = 0; i < actualK; i++)
    {
        if (neighbors[i].label == 1)
            plagiarismVotes++;
        else
            normalVotes++;

        sumDistance += neighbors[i].distance;
    }

    // 1. Tỷ lệ phiếu bầu (Vote Ratio)
    int maxVotes = max(plagiarismVotes, normalVotes);
    double voteRatio = static_cast<double>(maxVotes) / actualK;

    // 2. Hệ số khoảng cách (Distance Factor)
    // Khoảng cách trung bình càng nhỏ -> Càng tin tưởng
    // Công thức: 1 / (1 + avg_distance)
    double avgDistance = sumDistance / actualK;
    double distanceFactor = 1.0 / (1.0 + avgDistance);

    // 3. Confidence cuối cùng = Tỷ lệ bầu * Hệ số khoảng cách
    // Ví dụ: 100% phiếu bầu nhưng hàng xóm ở hơi xa (avgDist = 0.5)
    // -> Confidence = 1.0 * (1 / 1.5) = 0.66 (66%)
    double finalConfidence = voteRatio * distanceFactor;

    // Giới hạn lại trong khoảng 0.0 -> 1.0
    return min(1.0, max(0.0, finalConfidence));
}

// ============================================================
// IN DATASET
// ============================================================

void KNN::printTrainingData()
{
    cout << "\n";

    cout << "============================================================\n";
    cout << "                 KNN TRAINING DATA\n";
    cout << "============================================================\n";

    cout << left
         << setw(5) << "STT"
         << setw(12) << "Cosine"
         << setw(12) << "Overlap"
         << setw(12) << "Token"
         << setw(12) << "Struct"
         << setw(20) << "Label"
         << endl;

    cout << "------------------------------------------------------------\n";

    for (size_t i = 0;
         i < trainingData.size();
         i++)
    {
        cout << left
             << setw(5)
             << i + 1

             << setw(12)
             << fixed
             << setprecision(4)
             << trainingData[i].feature.cosine

             << setw(12)
             << trainingData[i].feature.fingerprintOverlap

             << setw(12)
             << trainingData[i].feature.tokenSimilarity

             << setw(12)
             << trainingData[i].feature.structureSimilarity

             << setw(20);

        // FIX BUG: label là int (0/1) nên so sánh với 0.75
        // trước đây là vô nghĩa. So sánh đúng với 1.
        if (trainingData[i].label == 1)
            cout << "DAO_VAN";
        else
            cout << "KHONG_DAO_VAN";

        cout << endl;
    }
}