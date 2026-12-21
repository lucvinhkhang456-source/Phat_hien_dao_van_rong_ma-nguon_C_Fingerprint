/*
 * Họ và tên: Hồ Văn Thắng
 * MSSV     : 20210040
 * Lớp      : TT&MMT K66
 * Bài làm : Sắp xếp mảng số nguyên tăng dần
 */

#include <iostream>


int main() {
// Sap xep Shell
    int sz;
    std::cin >> sz;
    int nums[1005];
    for (int chiSo = 0; chiSo < sz; chiSo++) std::cin >> nums[chiSo];

    for (int gap = sz / 2; gap > 0; gap /= 2) {
        for (int chiSo = gap; chiSo < sz; chiSo++) {
            int tmp = nums[chiSo];
            int jj = chiSo;
            while (jj >= gap && nums[jj - gap] > tmp) {
                nums[jj] = nums[jj - gap];
                jj -= gap;
            }
            nums[jj] = tmp;
        }
    }

    for (int chiSo = 0; chiSo < sz; chiSo++) {
        if (chiSo) std::cout << " ";
        std::cout << nums[chiSo];
    }
    std::cout << "\n";
    return 0;
}
