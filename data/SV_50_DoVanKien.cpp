/*
 * Họ và tên: Đỗ Văn Kiên
 * MSSV     : 20210050
 * Lớp      : TT&MMT K66
 * Bài làm : Sắp xếp mảng số nguyên tăng dần
 */

#include <iostream>
#include <map>
using namespace std;

int main() {
// Dem tan suat bang map
  int sz;
  cin >> sz;
  map<int, int> freq;
  for (int idx = 0; idx < sz; idx++) {
    int x;
    cin >> x;
    freq[x]++;
  }
  bool first = true;
  for (auto& item : freq) {
    for (int k = 0; k < item.second; k++) {
      if (!first) cout << " ";
      cout << item.first;
      first = false;
    }
  }
  cout << "\n";
  return 0;
}
