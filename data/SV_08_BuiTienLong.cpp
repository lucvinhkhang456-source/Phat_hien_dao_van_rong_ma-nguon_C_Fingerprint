// Bùi Tiến Long - 20210008 - KHMT K66 - Sap xep mang so nguyen tang dan

#include <iostream>


void mergeParts(int mang[], int left, int mid, int right) {
    int temp[1005];
    int chiSo = left, q = mid + 1, k = left;
    while (chiSo <= mid && q <= right) {
        if (mang[chiSo] <= mang[q]) temp[k++] = mang[chiSo++];
        else temp[k++] = mang[q++];
    }
    while (chiSo <= mid) temp[k++] = mang[chiSo++];
    while (q <= right) temp[k++] = mang[q++];
    for (int x = left; x <= right; x++) mang[x] = temp[x];
}

void mergeSort(int mang[], int left, int right) {
    if (left >= right) return;
    int mid = left + (right - left) / 2;
    mergeSort(mang, left, mid);
    mergeSort(mang, mid + 1, right);
    mergeParts(mang, left, mid, right);
}

int main() {
// Sap xep tron de quy
    int nSize;
    std::cin >> nSize;
    int mang[1005];
    for (int chiSo = 0; chiSo < nSize; chiSo++) std::cin >> mang[chiSo];
    mergeSort(mang, 0, nSize - 1);
    for (int chiSo = 0; chiSo < nSize; chiSo++) {
        if (chiSo) std::cout << " ";
        std::cout << mang[chiSo];
    }
    std::cout << "\n";
    return 0;
}
