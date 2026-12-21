/*
 * Họ và tên: Phạm Văn Dũng
 * MSSV     : 20210024
 * Lớp      : ATTT K66
 * Bài làm : Sắp xếp mảng số nguyên tăng dần
 */

#include <iostream>


void insertionSort(int arr[], int soPT)
{
    if (soPT <= 1) return;
    insertionSort(arr, soPT - 1);
    int last = arr[soPT - 1];
    int j2 = soPT - 2;
    while (j2 >= 0 && arr[j2] > last)
    {
        arr[j2 + 1] = arr[j2];
        j2--;
    }
    arr[j2 + 1] = last;
}

int main()
{
    int soPT;
    std::cin >> soPT;
    int arr[1005];
    for (int chiSo = 0; chiSo < soPT; chiSo++) std::cin >> arr[chiSo];
    insertionSort(arr, soPT);
    for (int chiSo = 0; chiSo < soPT; chiSo++)
    {
        if (chiSo > 0) std::cout << " ";
        std::cout << arr[chiSo];
    }
    std::cout << std::endl;
    return 0;
}
