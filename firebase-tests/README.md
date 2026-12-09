# Firebase güvenlik kuralı testleri

`firestore.rules` ve `storage.rules` değiştiğinde, konsolda yayınlamadan ÖNCE çalıştırın.

Gerekenler: Java 21+, Node 20+.

```
cd firebase-tests
npm i firebase-tools@13 @firebase/rules-unit-testing@4 firebase@11
npx firebase emulators:exec --only firestore,storage --project otohead-rules-test "node rules.test.mjs ../firestore.rules ../storage.rules"
```

Beklenen: tüm testler `ok`, sonda `N geçti, 0 başarısız`.
