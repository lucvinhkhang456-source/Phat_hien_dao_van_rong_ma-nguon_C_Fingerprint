/*
Sinh viên : Lý Thị Ngọc - 20210012
Lớp       : HTTT K66
Đề        : Sắp xếp mảng số nguyên tăng dần
*/

#include <iostream>


void siftDown(int a[], int N, int chiSo)
{
    int largest = chiSo;
    int left = 2 * chiSo + 1;
    int right = 2 * chiSo + 2;
    if (left < N && a[left] > a[largest]) largest = left;
    if (right < N && a[right] > a[largest]) largest = right;
    if (largest != chiSo)
    {
        int tg = a[chiSo];
        a[chiSo] = a[largest];
        a[largest] = tg;
        siftDown(a, N, largest);
    }
}

void heapSort(int a[], int N)
{
    for (int chiSo = N / 2 - 1; chiSo >= 0; chiSo--) siftDown(a, N, chiSo);
    for (int chiSo = N - 1; chiSo > 0; chiSo--)
    {
        int tg = a[0];
        a[0] = a[chiSo];
        a[chiSo] = tg;
        siftDown(a, chiSo, 0);
    }
}

int main()
{
    int N;
    std::cin >> N;
    int a[1005];
    for (int chiSo = 0; chiSo < N; chiSo++) std::cin >> a[chiSo];
    heapSort(a, N);
    for (int chiSo = 0; chiSo < N; chiSo++)
    {
        if (chiSo) std::cout << " ";
        std::cout << a[chiSo];
    }
    std::cout << "\n";
    return 0;
}
