// Phan Thanh Phong - 20210013 - KHMT K66 - Sap xep mang so nguyen tang dan

#include <iostream>
using namespace std;

void bubblePass(int arr[], int nSize) {
    if (nSize <= 1) return;
    for (int j = 0; j < nSize - 1; j++) {
        if (arr[j] > arr[j + 1]) {
            int tam = arr[j];
            arr[j] = arr[j + 1];
            arr[j + 1] = tam;
        }
    }
    bubblePass(arr, nSize - 1);
}

int main() {
    int nSize;
    cin >> nSize;
    int arr[1005];
    for (int i = 0; i < nSize; i++) cin >> arr[i];

    bubblePass(arr, nSize);

    for (int i = 0; i < nSize; i++) {
        if (i) cout << " ";
        cout << arr[i];
    }
    cout << "\n";
    return 0;
}
