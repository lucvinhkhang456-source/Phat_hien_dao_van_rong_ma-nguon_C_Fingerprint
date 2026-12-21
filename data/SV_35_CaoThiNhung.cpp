/*
 * Họ và tên: Cao Thị Nhung
 * MSSV     : 20210035
 * Lớp      : TT&MMT K66
 * Bài làm : Sắp xếp mảng số nguyên tăng dần
 */

#include <bits/stdc++.h>
using namespace std;

int partition(int A[], int low, int high) {
	int pivot = A[(low + high) / 2];
	int vt = low, j2 = high;
	while (vt <= j2) {
		while (A[vt] < pivot) vt++;
		while (A[j2] > pivot) j2--;
		if (vt <= j2) {
			int t = A[vt];
			A[vt] = A[j2];
			A[j2] = t;
			vt++;
			j2--;
		}
	}
	return vt;
}

void quickSort(int A[], int low, int high) {
	if (low < high) {
		int p = partition(A, low, high);
		quickSort(A, low, p - 1);
		quickSort(A, p, high);
	}
}

int main() {
	int sz;
	cin >> sz;
	int A[1005];
	for (int vt = 0; vt < sz; vt++) cin >> A[vt];
	quickSort(A, 0, sz - 1);
	for (int vt = 0; vt < sz; vt++) {
		if (vt > 0) cout << " ";
		cout << A[vt];
	}
	cout << endl;
	return 0;
}
