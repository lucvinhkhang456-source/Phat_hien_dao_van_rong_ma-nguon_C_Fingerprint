#ifndef KNN_H
#define KNN_H

#include <vector>
#include <string>

using namespace std;

struct FeatureVector
{
    double cosine;
    double fingerprintOverlap;
    double tokenSimilarity;

    // NÂNG CẤP: feature thứ 4 - độ tương đồng cấu trúc (LCS
    // trên control flow) giúp phân biệt copy+rename với hai
    // chương trình chỉ "giống cùng con chữ ngôn ngữ".
    double structureSimilarity;
};

struct TrainingSample
{
    FeatureVector feature;

    // 1 = có dấu hiệu đạo văn
    // 0 = không có dấu hiệu đạo văn
    int label;
};

class KNN
{
private:
    int k;

    vector<TrainingSample> trainingData;

    struct Neighbor
    {
        double distance;
        int label;
    };

    double distance(
        const FeatureVector& a,
        const FeatureVector& b
    );

    // NÂNG CẤP: predict() và confidence() trước đây mỗi hàm tự tính
    // và sort lại danh sách hàng xóm trùng lặp. Gom chung vào 1 hàm.
    vector<Neighbor> findSortedNeighbors(
        const FeatureVector& feature
    );

public:
    KNN(int k = 3);

    void addSample(
        FeatureVector feature,
        int label
    );

    int predict(
        const FeatureVector& feature
    );

    double confidence(
        const FeatureVector& feature
    );

    void printTrainingData();
};

#endif