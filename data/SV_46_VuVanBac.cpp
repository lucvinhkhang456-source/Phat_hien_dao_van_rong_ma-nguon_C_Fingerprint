// Họ và tên: Vũ Văn Bắc
// MSSV     : 20210046
// Lớp      : KTPM K66
// Bài làm  : Sắp xếp mảng số nguyên tăng dần

#include <iostream>
using namespace std;

int partition(int A[], int low, int high) {
  int mid = low + (high - low) / 2;
  int tam = A[mid];
  A[mid] = A[high];
  A[high] = tam;
  int pivot = A[high];
  int idx = low - 1;
  for (int j2 = low; j2 < high; j2++) {
    if (A[j2] < pivot) {
      idx++;
      tam = A[idx];
      A[idx] = A[j2];
      A[j2] = tam;
    }
  }
  tam = A[idx + 1];
  A[idx + 1] = A[high];
  A[high] = tam;
  return idx + 1;
}

void quickSort(int A[], int low, int high) {
  if (low >= high) return;
  int p = partition(A, low, high);
  quickSort(A, low, p - 1);
  quickSort(A, p + 1, high);
}

int main() {
// Sap xep nhanh chon chot o giua
  int n;
  cin >> n;
  int A[1005];
  for (int idx = 0; idx < n; idx++) cin >> A[idx];
  quickSort(A, 0, n - 1);
  for (int idx = 0; idx < n; idx++) {
    if (idx) cout << " ";
    cout << A[idx];
  }
  cout << "\n";
  return 0;
}
