// Bùi Quang Đông - 20210048 - KHMT K66 - Sap xep mang so nguyen tang dan

#include <stdio.h>

int main()
{
    int nSize;
    scanf("%d", &nSize);
    int mang[1005];
    for (int chiSo = 0; chiSo < nSize; chiSo++) scanf("%d", &mang[chiSo]);

    for (int chiSo = 0; chiSo < nSize - 1; chiSo++)
    {
        for (int j2 = 0; j2 < nSize - 1 - chiSo; j2++)
        {
            if (mang[j2] > mang[j2 + 1])
            {
                int tam = mang[j2];
                mang[j2] = mang[j2 + 1];
                mang[j2 + 1] = tam;
            }
        }
    }

    for (int chiSo = 0; chiSo < nSize; chiSo++)
    {
        if (chiSo > 0) printf(" ");
        printf("%d", mang[chiSo]);
    }
    printf("\n");
    return 0;
}
