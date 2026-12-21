// Bùi Thị Hương - 20210028 - KHMT K66 - Sap xep mang so nguyen tang dan

#include <iostream>


void selectionSort(int mang[], int nSize, int chiSo) {
    if (chiSo >= nSize - 1) return;
    int viTri = chiSo;
    for (int jj = chiSo + 1; jj < nSize; jj++) {
        if (mang[jj] < mang[viTri]) viTri = jj;
    }
    int tg = mang[chiSo];
    mang[chiSo] = mang[viTri];
    mang[viTri] = tg;
    selectionSort(mang, nSize, chiSo + 1);
}

int main() {
// Sap xep chon bang de quy
    int nSize;
    std::cin >> nSize;
    int mang[1005];
    for (int chiSo = 0; chiSo < nSize; chiSo++) std::cin >> mang[chiSo];
    selectionSort(mang, nSize, 0);
    for (int chiSo = 0; chiSo < nSize; chiSo++) {
        if (chiSo) std::cout << " ";
        std::cout << mang[chiSo];
    }
    std::cout << "\n";
    return 0;
}
