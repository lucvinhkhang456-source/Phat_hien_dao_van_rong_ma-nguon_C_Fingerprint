/*
 * Họ và tên: Cao Văn Sơn
 * MSSV     : 20210015
 * Lớp      : TT&MMT K66
 * Bài làm : Sắp xếp mảng số nguyên tăng dần
 */

#include <iostream>
using namespace std;

int main()
{
	int sz;
	cin >> sz;
	int A[1005];
	for (int vt = 0; vt < sz; vt++) cin >> A[vt];

	for (int vt = 1; vt < sz; vt++)
	{
		int value = A[vt];
		int left = 0, right = vt;
		while (left < right)
		{
			int mid = (left + right) / 2;
			if (A[mid] <= value) left = mid + 1;
			else right = mid;
		}
		for (int j = vt; j > left; j--)
		{
			A[j] = A[j - 1];
		}
		A[left] = value;
	}

	for (int vt = 0; vt < sz; vt++)
	{
		if (vt) cout << " ";
		cout << A[vt];
	}
	cout << "\n";
	return 0;
}
