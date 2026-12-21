/*
Sinh viên : Trần Quốc Bình - 20210022
Lớp       : HTTT K66
Đề        : Sắp xếp mảng số nguyên tăng dần
*/

#include <iostream>
using namespace std;

int partition(int a[], int low, int high) {
  int mid = low + (high - low) / 2;
  int tmp = a[mid];
  a[mid] = a[high];
  a[high] = tmp;
  int pivot = a[high];
  int idx = low - 1;
  for (int j2 = low; j2 < high; j2++) {
    if (a[j2] < pivot) {
      idx++;
      tmp = a[idx];
      a[idx] = a[j2];
      a[j2] = tmp;
    }
  }
  tmp = a[idx + 1];
  a[idx + 1] = a[high];
  a[high] = tmp;
  return idx + 1;
}

void quickSort(int a[], int low, int high) {
  if (low >= high) return;
  int p = partition(a, low, high);
  quickSort(a, low, p - 1);
  quickSort(a, p + 1, high);
}

int main() {
// Sap xep nhanh chon chot o giua
  int N;
  cin >> N;
  int a[1005];
  for (int idx = 0; idx < N; idx++) cin >> a[idx];
  quickSort(a, 0, N - 1);
  for (int idx = 0; idx < N; idx++) {
    if (idx) cout << " ";
    cout << a[idx];
  }
  cout << "\n";
  return 0;
}
