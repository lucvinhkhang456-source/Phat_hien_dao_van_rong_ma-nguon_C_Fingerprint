/*
 * Họ và tên: Đỗ Văn Nam
 * MSSV     : 20210010
 * Lớp      : TT&MMT K66
 * Bài làm : Sắp xếp mảng số nguyên tăng dần
 */

#include <iostream>
using namespace std;

int partition(int nums[], int low, int high) {
  int pivot = nums[(low + high) / 2];
  int idx = low, j2 = high;
  while (idx <= j2) {
    while (nums[idx] < pivot) idx++;
    while (nums[j2] > pivot) j2--;
    if (idx <= j2) {
      int tg = nums[idx];
      nums[idx] = nums[j2];
      nums[j2] = tg;
      idx++;
      j2--;
    }
  }
  return idx;
}

void quickSort(int nums[], int low, int high) {
  if (low < high) {
    int p = partition(nums, low, high);
    quickSort(nums, low, p - 1);
    quickSort(nums, p, high);
  }
}

int main() {
// Sap xep nhanh phan hoach Hoare
  int sz;
  cin >> sz;
  int nums[1005];
  for (int idx = 0; idx < sz; idx++) cin >> nums[idx];
  quickSort(nums, 0, sz - 1);
  for (int idx = 0; idx < sz; idx++) {
    if (idx > 0) cout << " ";
    cout << nums[idx];
  }
  cout << endl;
  return 0;
}
