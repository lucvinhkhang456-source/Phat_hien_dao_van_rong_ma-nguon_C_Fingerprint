// Họ và tên: Mai Văn Phúc
// MSSV     : 20210036
// Lớp      : KTPM K66
// Bài làm  : Sắp xếp mảng số nguyên tăng dần

#include <iostream>


void siftDown(int A[], int n, int chiSo)
{
    int largest = chiSo;
    int left = 2 * chiSo + 1;
    int right = 2 * chiSo + 2;
    if (left < n && A[left] > A[largest]) largest = left;
    if (right < n && A[right] > A[largest]) largest = right;
    if (largest != chiSo)
    {
        int t = A[chiSo];
        A[chiSo] = A[largest];
        A[largest] = t;
        siftDown(A, n, largest);
    }
}

void heapSort(int A[], int n)
{
    for (int chiSo = n / 2 - 1; chiSo >= 0; chiSo--) siftDown(A, n, chiSo);
    for (int chiSo = n - 1; chiSo > 0; chiSo--)
    {
        int t = A[0];
        A[0] = A[chiSo];
        A[chiSo] = t;
        siftDown(A, chiSo, 0);
    }
}

int main()
{
    int n;
    std::cin >> n;
    int A[1005];
    for (int chiSo = 0; chiSo < n; chiSo++) std::cin >> A[chiSo];
    heapSort(A, n);
    for (int chiSo = 0; chiSo < n; chiSo++)
    {
        if (chiSo) std::cout << " ";
        std::cout << A[chiSo];
    }
    std::cout << "\n";
    return 0;
}
