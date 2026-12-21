/*
Sinh viên : Đặng Thị Điệp - 20210047
Lớp       : HTTT K66
Đề        : Sắp xếp mảng số nguyên tăng dần
*/

#include <iostream>
#include <vector>
#include <algorithm>
using namespace std;

int main() {
	int N;
	cin >> N;
	vector<int> mang(N);
	for (int vt = 0; vt < N; vt++) cin >> mang[vt];
	stable_sort(mang.begin(), mang.end());
	for (int vt = 0; vt < N; vt++) {
		if (vt) cout << " ";
		cout << mang[vt];
	}
	cout << "\n";
	return 0;
}
