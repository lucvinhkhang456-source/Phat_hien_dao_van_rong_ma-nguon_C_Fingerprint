// Họ và tên: Nguyễn Minh Thư
// MSSV     : 20210041
// Lớp      : KTPM K66
// Bài làm  : Sắp xếp mảng số nguyên tăng dần

#include <iostream>
using namespace std;

int main()
{
    int n;
    cin >> n;
    int a[1005];
    for (int i = 0; i < n; i++) cin >> a[i];

    bool sw = true;
    for (int i = 0; i < n - 1 && sw; i++)
    {
        sw = false;
        for (int j = 0; j < n - 1 - i; j++)
        {
            if (a[j] > a[j + 1])
            {
                int t = a[j];
                a[j] = a[j + 1];
                a[j + 1] = t;
                sw = true;
            }
        }
    }

    for (int i = 0; i < n; i++)
    {
        if (i > 0) cout << " ";
        cout << a[i];
    }
    cout << endl;
    return 0;
}
