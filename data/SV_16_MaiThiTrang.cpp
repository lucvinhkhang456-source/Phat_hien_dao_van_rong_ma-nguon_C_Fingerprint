// Họ và tên: Mai Thị Trang
// MSSV     : 20210016
// Lớp      : KTPM K66
// Bài làm  : Sắp xếp mảng số nguyên tăng dần

#include <iostream>


void mergeSort(int A[], int n) {
    int temp[1005];
    for (int width = 1; width < n; width *= 2) {
        for (int left = 0; left < n; left += 2 * width) {
            int mid = left + width;
            if (mid > n) mid = n;
            int right = left + 2 * width;
            if (right > n) right = n;
            int chiSo = left, jj = mid, k = left;
            while (chiSo < mid && jj < right) {
                if (A[chiSo] <= A[jj]) temp[k++] = A[chiSo++];
                else temp[k++] = A[jj++];
            }
            while (chiSo < mid) temp[k++] = A[chiSo++];
            while (jj < right) temp[k++] = A[jj++];
            for (int x = left; x < right; x++) A[x] = temp[x];
        }
    }
}

int main() {
// Sap xep tron tu duoi len
    int n;
    std::cin >> n;
    int A[1005];
    for (int chiSo = 0; chiSo < n; chiSo++) std::cin >> A[chiSo];
    mergeSort(A, n);
    for (int chiSo = 0; chiSo < n; chiSo++) {
        if (chiSo) std::cout << " ";
        std::cout << A[chiSo];
    }
    std::cout << "\n";
    return 0;
}
