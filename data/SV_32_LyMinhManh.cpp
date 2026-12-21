/*
Sinh viên : Lý Minh Mạnh - 20210032
Lớp       : HTTT K66
Đề        : Sắp xếp mảng số nguyên tăng dần
*/

#include <iostream>


int main() {
// Sap xep noi bot, dem so lan doi cho
    int N;
    std::cin >> N;
    int a[1005];
    for (int chiSo = 0; chiSo < N; chiSo++) std::cin >> a[chiSo];

    // Dem so lan doi cho trong qua trinh sap xep
    int count = 0;
    for (int chiSo = 0; chiSo < N - 1; chiSo++) {
        for (int q = 0; q < N - 1 - chiSo; q++) {
            if (a[q] > a[q + 1]) {
                int tam = a[q];
                a[q] = a[q + 1];
                a[q + 1] = tam;
                count++;
            }
        }
    }

    for (int chiSo = 0; chiSo < N; chiSo++) {
        if (chiSo) std::cout << " ";
        std::cout << a[chiSo];
    }
    std::cout << "\n";
    return 0;
}
