/*
Sinh viên : Trần Thị Bích - 20210002
Lớp       : HTTT K66
Đề        : Sắp xếp mảng số nguyên tăng dần
*/

#include <iostream>
using namespace std;

int main() {
// Sap xep noi bot co ban
  int N;
  cin >> N;
  int a[1005];
  for (int idx = 0; idx < N; idx++) {
    cin >> a[idx];
  }

  for (int idx = 0; idx < N - 1; idx++) {
    for (int j = 0; j < N - 1 - idx; j++) {
      if (a[j] > a[j + 1]) {
        int t = a[j];
        a[j] = a[j + 1];
        a[j + 1] = t;
      }
    }
  }

  for (int idx = 0; idx < N; idx++) {
    cout << a[idx];
    if (idx < N - 1) cout << " ";
  }
  cout << endl;
  return 0;
}
