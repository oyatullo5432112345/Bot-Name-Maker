# Ta'lim kamera dasturi

Maktabdagi kuzatuv va PTZ kameralarini platformaning "Jonli kuzatuv" bo'limiga ulaydi. Faqat jonli ko'rsatadi: yozib olmaydi, davomatga ta'sir qilmaydi.

## Qanday ishlaydi

1. Dastur kameralar bilan bitta tarmoqdagi doim yoqiq kompyuterda turadi (Windows 10+, Linux).
2. Saytga o'zi ulanadi (`/api/kuzatuv/ws`), routerda port ochilmaydi. Kalit admin panelidan olinadi, bazada faqat uning izi turadi.
3. Kimdir kamerani ochganda, RTSP oqimi olinadi va WebRTC orqali to'g'ridan-to'g'ri o'sha brauzerga ketadi. Server faqat ulanish xabarlarini uzatadi va jurnal yuritadi. Bitta kamerani birdaniga 4 kishi ko'ra oladi.

Kamera manzili va paroli shu kompyuterdagi `TalimKamera/sozlama.json` faylida qoladi, saytga faqat kamera nomi boradi. Nomini saytda ham o'zgartirsa bo'ladi ("9-A sinf"), bu faylga tegmaydi. Sozlash sahifasi `http://127.0.0.1:8790` faqat shu kompyuterdan ochiladi.

## Kameralar

- ONVIF (deyarli hamma ishlab chiqaruvchi), Hikvision ISAPI yoki tayyor `rtsp://` havola. NVR bo'lsa, hamma kanali qo'shiladi.
- Video H.264 bo'lsin. H.265 ni faqat ayrim brauzerlar ochadi.
- Kameraga yuboriladigan yagona buyruq: burish, yaqinlashtirish va to'xtatish. Xabar 1,2 soniya kelmasa, kamera o'zi to'xtaydi.

## Ishlab chiqish

```
go test ./...
TALIM_SERVER=http://127.0.0.1:8080 TALIM_KAMERA_PAPKA=/tmp/tk go run .
```

`main` ga qo'shilganda GitHub Actions yig'ib, `kamera-dastur` nashriga joylaydi.
