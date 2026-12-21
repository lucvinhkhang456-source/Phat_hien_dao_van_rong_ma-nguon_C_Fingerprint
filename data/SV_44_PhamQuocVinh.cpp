/*
 * Họ và tên: Phạm Quốc Vinh
 * MSSV     : 20210044
 * Lớp      : ATTT K66
 * Bài làm : Sắp xếp mảng số nguyên tăng dần
 */

#include <stdio.h>

int main() {
// Sap xep chon voi scanf/printf
    int soPT;
    scanf("%d", &soPT);
    int arr[1005];
    for (int chiSo = 0; chiSo < soPT; chiSo++) scanf("%d", &arr[chiSo]);

    for (int chiSo = 0; chiSo < soPT - 1; chiSo++) {
        int viTri = chiSo;
        for (int q = chiSo + 1; q < soPT; q++) {
            if (arr[q] < arr[viTri]) viTri = q;
        }
        int tg = arr[chiSo];
        arr[chiSo] = arr[viTri];
        arr[viTri] = tg;
    }

    for (int chiSo = 0; chiSo < soPT; chiSo++) {
        if (chiSo > 0) printf(" ");
        printf("%d", arr[chiSo]);
    }
    printf("\n");
    return 0;
}
