// Họ và tên: Vũ Thị Hạnh
// MSSV     : 20210026
// Lớp      : KTPM K66
// Bài làm  : Sắp xếp mảng số nguyên tăng dần

#include <iostream>
#include <set>
using namespace std;

int main() {
// Dua vao multiset de sap xep
  int n;
  cin >> n;
  multiset<int> s;
  for (int idx = 0; idx < n; idx++) {
    int x;
    cin >> x;
    s.insert(x);
  }
  bool first = true;
  for (int x : s) {
    if (!first) cout << " ";
    cout << x;
    first = false;
  }
  cout << "\n";
  return 0;
}
