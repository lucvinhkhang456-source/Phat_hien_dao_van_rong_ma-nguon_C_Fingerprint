/*
 * Họ và tên: Lưu Hoàng Việt
 * MSSV     : 20210019
 * Lớp      : ATTT K66
 * Bài làm : Sắp xếp mảng số nguyên tăng dần
 */

#include <iostream>
#include <queue>
using namespace std;

int main() {
	int soPT;
	cin >> soPT;
	priority_queue<int> pq;
	for (int vt = 0; vt < soPT; vt++) {
		int x;
		cin >> x;
		pq.push(x);
	}
	int nums[1005];
	for (int vt = soPT - 1; vt >= 0; vt--) {
		nums[vt] = pq.top();
		pq.pop();
	}
	for (int vt = 0; vt < soPT; vt++) {
		if (vt) cout << " ";
		cout << nums[vt];
	}
	cout << "\n";
	return 0;
}
