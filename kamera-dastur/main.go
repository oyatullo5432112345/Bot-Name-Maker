// Talim Kamera — maktabdagi kuzatuv va PTZ kameralarini Ta'lim platformasining "Jonli kuzatuv" bo'limiga ulaydi.
// Faqat jonli ko'rsatadi: hech narsa yozib olinmaydi, davomatga aloqasi yo'q. Kamera paroli shu kompyuterdan chiqmaydi.
package main

import (
	"log"
	"net"
	"net/http"
	"os"
	"time"
)

const sahifa = "127.0.0.1:8790" // sozlash sahifasi faqat shu kompyuterdan ochiladi

func main() {
	hop := sahifa
	if v := os.Getenv("TALIM_KAMERA_SAHIFA"); v != "" {
		hop = v
	}
	server := os.Getenv("TALIM_SERVER")
	if server == "" {
		server = "https://bot-name-maker.onrender.com"
	}
	jim := len(os.Args) > 1 && os.Args[1] == "-jim" // kompyuter yonganda o'zi ishga tushsa, oyna ochilmaydi

	l, err := net.Listen("tcp", hop)
	if err != nil { // dastur allaqachon ishlayapti: faqat sahifasi ochiladi
		log.Printf("sahifa ochilmadi: %v", err)
		if !jim {
			brauzer("http://" + hop)
		}
		return
	}
	ombor, err := omborOch()
	if err != nil {
		log.Fatalf("sozlama o'qilmadi: %v", err)
	}
	a := aloqaYangi(ombor, server)
	ombor.ozgu = a.Yangila
	go a.Yur()
	if !jim {
		go brauzer("http://" + hop)
	}
	log.Printf("sozlash sahifasi: http://%s", hop)
	s := &http.Server{Handler: sahifalar(ombor, a, l.Addr().String()), ReadHeaderTimeout: 5 * time.Second}
	log.Fatal(s.Serve(l))
}
