/*
 * Họ và tên: Hồ Thị Yến
 * MSSV     : 20210020
 * Lớp      : TT&MMT K66
 * Bài làm : Sắp xếp mảng số nguyên tăng dần
 */

#include <iostream>
#include <vector>
#include <algorithm>


void mergeSort(std::vector<int>& nums, int left, int right) {
    if (right - left <= 1) return;
    int mid = (left + right) / 2;
    mergeSort(nums, left, mid);
    mergeSort(nums, mid, right);
    std::inplace_merge(nums.begin() + left, nums.begin() + mid, nums.begin() + right);
}

int main() {
// Sap xep tron dung inplace_merge
    int sz;
    std::cin >> sz;
    std::vector<int> nums(sz);
    for (int chiSo = 0; chiSo < sz; chiSo++) std::cin >> nums[chiSo];
    mergeSort(nums, 0, sz);
    for (int chiSo = 0; chiSo < sz; chiSo++) {
        if (chiSo) std::cout << " ";
        std::cout << nums[chiSo];
    }
    std::cout << "\n";
    return 0;
}
