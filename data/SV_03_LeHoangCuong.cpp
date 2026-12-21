// Lê Hoàng Cường - 20210003 - KHMT K66 - Sap xep mang so nguyen tang dan

#include <iostream>
#include <vector>
#include <algorithm>
using namespace std;

int main()
{
	int nSize;
	cin >> nSize;
	vector<int> arr(nSize);
	for (int vt = 0; vt < nSize; vt++) cin >> arr[vt];
	sort(arr.begin(), arr.end());
	for (int vt = 0; vt < nSize; vt++)
	{
		if (vt) cout << " ";
		cout << arr[vt];
	}
	cout << "\n";
	return 0;
}
