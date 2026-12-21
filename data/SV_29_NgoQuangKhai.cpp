/*
 * Họ và tên: Ngô Quang Khải
 * MSSV     : 20210029
 * Lớp      : ATTT K66
 * Bài làm : Sắp xếp mảng số nguyên tăng dần
 */

#include <iostream>
#include <cstdlib>
using namespace std;

int partition(int nums[], int low, int high) {
    int pivotIdx = low + rand() % (high - low + 1);
    int tam = nums[pivotIdx];
    nums[pivotIdx] = nums[high];
    nums[high] = tam;

    int pivot = nums[high];
    int i = low - 1;
    for (int jj = low; jj < high; jj++) {
        if (nums[jj] <= pivot) {
            i++;
            tam = nums[i];
            nums[i] = nums[jj];
            nums[jj] = tam;
        }
    }
    tam = nums[i + 1];
    nums[i + 1] = nums[high];
    nums[high] = tam;
    return i + 1;
}

void quickSort(int nums[], int low, int high) {
    if (low < high) {
        int p = partition(nums, low, high);
        quickSort(nums, low, p - 1);
        quickSort(nums, p + 1, high);
    }
}

int main() {
    int soPT;
    cin >> soPT;
    int nums[1005];
    for (int i = 0; i < soPT; i++) cin >> nums[i];
    quickSort(nums, 0, soPT - 1);
    for (int i = 0; i < soPT; i++) {
        if (i) cout << " ";
        cout << nums[i];
    }
    cout << "\n";
    return 0;
}
