/*
 * Họ và tên: Dương Thị Quỳnh
 * MSSV     : 20210014
 * Lớp      : ATTT K66
 * Bài làm : Sắp xếp mảng số nguyên tăng dần
 */

#include <bits/stdc++.h>
using namespace std;

int partition(int arr[], int low, int high) {
  int pivot = arr[high];
  int idx = low - 1;
  for (int j = low; j < high; j++) {
    if (arr[j] <= pivot) {
      idx++;
      int tam = arr[idx];
      arr[idx] = arr[j];
      arr[j] = tam;
    }
  }
  int tam = arr[idx + 1];
  arr[idx + 1] = arr[high];
  arr[high] = tam;
  return idx + 1;
}

void quickSort(int arr[], int low, int high) {
  if (low < high) {
    int p = partition(arr, low, high);
    quickSort(arr, low, p - 1);
    quickSort(arr, p + 1, high);
  }
}

int main() {
// Sap xep nhanh phan hoach Lomuto
  int soPT;
  cin >> soPT;
  int arr[1005];
  for (int idx = 0; idx < soPT; idx++) cin >> arr[idx];
  quickSort(arr, 0, soPT - 1);
  for (int idx = 0; idx < soPT; idx++) {
    if (idx) cout << " ";
    cout << arr[idx];
  }
  cout << "\n";
  return 0;
}
