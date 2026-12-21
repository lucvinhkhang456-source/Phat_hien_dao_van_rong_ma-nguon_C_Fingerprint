// Họ và tên: Vũ Quang Huy
// MSSV     : 20210006
// Lớp      : KTPM K66
// Bài làm  : Sắp xếp mảng số nguyên tăng dần

#include <iostream>
using namespace std;

int main()
{
  int n;
  cin >> n;
  int A[1005];
  for (int idx = 0; idx < n; idx++) cin >> A[idx];

  for (int idx = 1; idx < n; idx++)
  {
    for (int jj = idx; jj > 0 && A[jj - 1] > A[jj]; jj--)
    {
      int tmp = A[jj - 1];
      A[jj - 1] = A[jj];
      A[jj] = tmp;
    }
  }

  for (int idx = 0; idx < n; idx++)
  {
    if (idx) cout << " ";
    cout << A[idx];
  }
  cout << "\n";
  return 0;
}
