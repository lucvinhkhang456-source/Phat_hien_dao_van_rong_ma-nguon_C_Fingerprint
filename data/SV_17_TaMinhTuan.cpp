/*
Sinh viên : Tạ Minh Tuấn - 20210017
Lớp       : HTTT K66
Đề        : Sắp xếp mảng số nguyên tăng dần
*/

#include <iostream>
#include <algorithm>
using namespace std;

int main() {
    int N;
    cin >> N;
    int mang[1005];
    for (int i = 0; i < N; i++) cin >> mang[i];
    sort(mang, mang + N);
    for (int i = 0; i < N; i++) {
        if (i > 0) cout << " ";
        cout << mang[i];
    }
    cout << endl;
    return 0;
}
