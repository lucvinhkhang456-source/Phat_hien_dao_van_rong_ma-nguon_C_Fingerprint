// Họ và tên: Trịnh Văn Lâm
// MSSV     : 20210031
// Lớp      : KTPM K66
// Bài làm  : Sắp xếp mảng số nguyên tăng dần

#include <iostream>
#include <cstdlib>
using namespace std;

int compare(const void* x, const void* y) {
	int u = *(const int*)x;
	int v = *(const int*)y;
	if (u < v) return -1;
	if (u > v) return 1;
	return 0;
}

int main() {
	int n;
	cin >> n;
	int a[1005];
	for (int vt = 0; vt < n; vt++) cin >> a[vt];
	qsort(a, n, sizeof(int), compare);
	for (int vt = 0; vt < n; vt++) {
		if (vt) cout << " ";
		cout << a[vt];
	}
	cout << "\n";
	return 0;
}
