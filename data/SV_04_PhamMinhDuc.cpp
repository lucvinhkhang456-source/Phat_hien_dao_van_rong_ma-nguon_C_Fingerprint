/*
 * Họ và tên: Phạm Minh Đức
 * MSSV     : 20210004
 * Lớp      : ATTT K66
 * Bài làm : Sắp xếp mảng số nguyên tăng dần
 */

#include <iostream>


int main() {
// Sap xep chon: dua phan tu lon nhat ve cuoi
    int soPT;
    std::cin >> soPT;
    int arr[1005];
    for (int chiSo = 0; chiSo < soPT; chiSo++) std::cin >> arr[chiSo];

    for (int chiSo = soPT - 1; chiSo > 0; chiSo--) {
        int viTri = 0;
        for (int jj = 1; jj <= chiSo; jj++) {
            if (arr[jj] > arr[viTri]) {
                viTri = jj;
            }
        }
        int t = arr[chiSo];
        arr[chiSo] = arr[viTri];
        arr[viTri] = t;
    }

    for (int chiSo = 0; chiSo < soPT; chiSo++) {
        if (chiSo > 0) std::cout << " ";
        std::cout << arr[chiSo];
    }
    std::cout << std::endl;
    return 0;
}
