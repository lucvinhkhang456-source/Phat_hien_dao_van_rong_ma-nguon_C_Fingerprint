/*
Sinh viên : Trần Văn Toàn - 20210042
Lớp       : HTTT K66
Đề        : Sắp xếp mảng số nguyên tăng dần
*/

#include <bits/stdc++.h>
using namespace std;

void mergeSort(int a[], int N)
{
  int temp[1005];
  for (int width = 1; width < N; width *= 2)
  {
    for (int left = 0; left < N; left += 2 * width)
    {
      int mid = left + width;
      if (mid > N) mid = N;
      int right = left + 2 * width;
      if (right > N) right = N;
      int idx = left, jj = mid, k = left;
      while (idx < mid && jj < right)
      {
        if (a[idx] <= a[jj]) temp[k++] = a[idx++];
        else temp[k++] = a[jj++];
      }
      while (idx < mid) temp[k++] = a[idx++];
      while (jj < right) temp[k++] = a[jj++];
      for (int x = left; x < right; x++) a[x] = temp[x];
    }
  }
}

int main()
{
  int N;
  cin >> N;
  int a[1005];
  for (int idx = 0; idx < N; idx++) cin >> a[idx];
  mergeSort(a, N);
  for (int idx = 0; idx < N; idx++)
  {
    if (idx) cout << " ";
    cout << a[idx];
  }
  cout << "\n";
  return 0;
}
