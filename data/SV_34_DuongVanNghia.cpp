/*
 * Họ và tên: Dương Văn Nghĩa
 * MSSV     : 20210034
 * Lớp      : ATTT K66
 * Bài làm : Sắp xếp mảng số nguyên tăng dần
 */

#include <iostream>
using namespace std;

void mergeParts(int arr[], int left, int mid, int right) {
  int temp[1005];
  int idx = left, j2 = mid + 1, k = left;
  while (idx <= mid && j2 <= right) {
    if (arr[idx] <= arr[j2]) temp[k++] = arr[idx++];
    else temp[k++] = arr[j2++];
  }
  while (idx <= mid) temp[k++] = arr[idx++];
  while (j2 <= right) temp[k++] = arr[j2++];
  for (int x = left; x <= right; x++) arr[x] = temp[x];
}

void mergeSort(int arr[], int left, int right) {
  if (left >= right) return;
  int mid = left + (right - left) / 2;
  mergeSort(arr, left, mid);
  mergeSort(arr, mid + 1, right);
  mergeParts(arr, left, mid, right);
}

int main() {
// Sap xep tron de quy
  int soPT;
  cin >> soPT;
  int arr[1005];
  for (int idx = 0; idx < soPT; idx++) cin >> arr[idx];
  mergeSort(arr, 0, soPT - 1);
  for (int idx = 0; idx < soPT; idx++) {
    if (idx) cout << " ";
    cout << arr[idx];
  }
  cout << "\n";
  return 0;
}
