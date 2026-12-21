/*
 * Họ và tên: Lưu Thị Thu
 * MSSV     : 20210039
 * Lớp      : ATTT K66
 * Bài làm : Sắp xếp mảng số nguyên tăng dần
 */

#include <iostream>
#include <algorithm>
using namespace std;

int main()
{
	int soPT;
	cin >> soPT;
	int nums[1005];
	for (int vt = 0; vt < soPT; vt++) cin >> nums[vt];
	sort(nums, nums + soPT);
	for (int vt = 0; vt < soPT; vt++)
	{
		if (vt > 0) cout << " ";
		cout << nums[vt];
	}
	cout << "\n";
	return 0;
}
