/*
Sinh viên : Đặng Văn Hiếu - 20210027
Lớp       : HTTT K66
Đề        : Sắp xếp mảng số nguyên tăng dần
*/

#include <iostream>
using namespace std;

int main()
{
	int soPT;
	cin >> soPT;
	int nums[1005];
	for (int i = 0; i < soPT; i++) cin >> nums[i];

	for (int i = 1; i < soPT; i++)
	{
		int key = nums[i];
		int q = i - 1;
		while (q >= 0 && nums[q] > key)
		{
			nums[q + 1] = nums[q];
			q--;
		}
		nums[q + 1] = key;
	}

	for (int i = 0; i < soPT; i++)
	{
		if (i > 0) cout << " ";
		cout << nums[i];
	}
	cout << "\n";
	return 0;
}
