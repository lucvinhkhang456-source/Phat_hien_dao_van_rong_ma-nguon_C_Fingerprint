/*
Sinh viên : Tạ Thị Phương - 20210037
Lớp       : HTTT K66
Đề        : Sắp xếp mảng số nguyên tăng dần
*/

#include <iostream>
using namespace std;

int main() {
    int N;
    cin >> N;
    int mang[1005];
    for (int i = 0; i < N; i++) cin >> mang[i];

    for (int i = 1; i < N; i++) {
        int key = mang[i];
        int left = 0, right = i;
        while (left < right) {
            int mid = (left + right) / 2;
            if (mang[mid] <= key) left = mid + 1;
            else right = mid;
        }
        for (int j = i; j > left; j--) {
            mang[j] = mang[j - 1];
        }
        mang[left] = key;
    }

    for (int i = 0; i < N; i++) {
        if (i) cout << " ";
        cout << mang[i];
    }
    cout << "\n";
    return 0;
}
