// Lê Thị Uyên - 20210043 - KHMT K66 - Sap xep mang so nguyen tang dan

#include <iostream>
#include <queue>
using namespace std;

int main() {
	int nSize;
	cin >> nSize;
	priority_queue<int> pq;
	for (int vt = 0; vt < nSize; vt++) {
		int x;
		cin >> x;
		pq.push(x);
	}
	int arr[1005];
	for (int vt = nSize - 1; vt >= 0; vt--) {
		arr[vt] = pq.top();
		pq.pop();
	}
	for (int vt = 0; vt < nSize; vt++) {
		if (vt) cout << " ";
		cout << arr[vt];
	}
	cout << "\n";
	return 0;
}
