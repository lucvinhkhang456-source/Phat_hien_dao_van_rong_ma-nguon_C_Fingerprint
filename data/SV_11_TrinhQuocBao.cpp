// Họ và tên: Trịnh Quốc Bảo
// MSSV     : 20210011
// Lớp      : KTPM K66
// Bài làm  : Sắp xếp mảng số nguyên tăng dần

#include <iostream>
using namespace std;

int main() {
	int n;
	cin >> n;
	int a[1005];
	for (int vt = 0; vt < n; vt++) cin >> a[vt];

	for (int gap = n / 2; gap > 0; gap /= 2) {
		for (int vt = gap; vt < n; vt++) {
			int tg = a[vt];
			int j2 = vt;
			while (j2 >= gap && a[j2 - gap] > tg) {
				a[j2] = a[j2 - gap];
				j2 -= gap;
			}
			a[j2] = tg;
		}
	}

	for (int vt = 0; vt < n; vt++) {
		if (vt) cout << " ";
		cout << a[vt];
	}
	cout << "\n";
	return 0;
}
