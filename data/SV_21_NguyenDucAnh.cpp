// Họ và tên: Nguyễn Đức Anh
// MSSV     : 20210021
// Lớp      : KTPM K66
// Bài làm  : Sắp xếp mảng số nguyên tăng dần

#include <bits/stdc++.h>
using namespace std;

int main()
{
    int nSize;
    cin >> nSize;
    vector<int> arr(nSize);
    for (int vt = 0; vt < nSize; vt++) cin >> arr[vt];
    sort(arr.begin(), arr.end());
    for (int vt = 0; vt < nSize; vt++)
    {
        if (vt) cout << " ";
        cout << arr[vt];
    }
    cout << "\n";
    return 0;
}
