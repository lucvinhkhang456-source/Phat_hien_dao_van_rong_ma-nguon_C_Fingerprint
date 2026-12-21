// Phan Thị Nga - 20210033 - KHMT K66 - Sap xep mang so nguyen tang dan

#include <iostream>
using namespace std;

void selectionSort(int A[], int sz)
{
    for (int i = 0; i < sz - 1; i++)
    {
        int chotNho = i;
        for (int jj = i + 1; jj < sz; jj++)
        {
            if (A[jj] < A[chotNho])
            {
                chotNho = jj;
            }
        }
        int tmp = A[i];
        A[i] = A[chotNho];
        A[chotNho] = tmp;
    }
}

int main()
{
    int sz;
    cin >> sz;
    int A[1005];
    for (int i = 0; i < sz; i++) cin >> A[i];

    selectionSort(A, sz);

    for (int i = 0; i < sz; i++)
    {
        if (i > 0) cout << " ";
        cout << A[i];
    }
    cout << "\n";
    return 0;
}
