/*
 * Họ và tên: Đỗ Thị Lan
 * MSSV     : 20210030
 * Lớp      : TT&MMT K66
 * Bài làm : Sắp xếp mảng số nguyên tăng dần
 */

#include <iostream>
#include <vector>
#include <algorithm>
#include <functional>
using namespace std;

int main()
{
  int sz;
  cin >> sz;
  vector<int> nums(sz);
  for (int idx = 0; idx < sz; idx++) cin >> nums[idx];
  sort(nums.begin(), nums.end(), greater<int>());
  reverse(nums.begin(), nums.end());
  for (int idx = 0; idx < sz; idx++)
  {
    if (idx) cout << " ";
    cout << nums[idx];
  }
  cout << "\n";
  return 0;
}
