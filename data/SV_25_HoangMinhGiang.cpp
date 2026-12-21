/*
 * Họ và tên: Hoàng Minh Giang
 * MSSV     : 20210025
 * Lớp      : TT&MMT K66
 * Bài làm : Sắp xếp mảng số nguyên tăng dần
 */

#include <iostream>
#include <vector>
#include <algorithm>
using namespace std;

int main() {
    int sz;
    cin >> sz;
    vector<int> A(sz);
    for (int i = 0; i < sz; i++) cin >> A[i];
    stable_sort(A.begin(), A.end());
    for (int i = 0; i < sz; i++) {
        if (i) cout << " ";
        cout << A[i];
    }
    cout << "\n";
    return 0;
}
