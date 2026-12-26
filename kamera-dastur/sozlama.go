package main

import (
	"encoding/json"
	"os"
	"path/filepath"
	"sync"
)

// Kamera — bitta kamera yoki yozuv qurilmasining (NVR) bitta kanali.
// Manzil va parol faqat shu kompyuterda turadi, saytga faqat ID, Nom, PTZ va Aniq borligi yuboriladi.
type Kamera struct {
	ID     string `json:"id"`
	Nom    string `json:"nom"`
	Tur    string `json:"tur"`    // onvif | hik | rtsp
	Manzil string `json:"manzil"` // 192.168.1.64:80
	Login  string `json:"login"`
	Parol  string `json:"parol"`
	Tez    string `json:"tez"`  // odatdagi oqim (login va parolsiz RTSP manzil)
	Aniq   string `json:"aniq"` // eng tiniq oqim; bo'sh bo'lsa, bittagina oqim bor
	PTZ    bool   `json:"ptz"`
	PTZURL string `json:"ptz_url,omitempty"`
	Profil string `json:"profil,omitempty"` // ONVIF profili
	Kanal  int    `json:"kanal,omitempty"`  // Hikvision kanali
}

type Sozlama struct {
	Kalit     string   `json:"kalit"`
	Kameralar []Kamera `json:"kameralar"`
}

type Ombor struct {
	mu   sync.Mutex
	yol  string
	s    Sozlama
	ozgu func() // o'zgarganda chaqiriladi
}

func omborOch() (*Ombor, error) {
	papka := os.Getenv("TALIM_KAMERA_PAPKA")
	if papka == "" {
		d, err := os.UserConfigDir()
		if err != nil {
			return nil, err
		}
		papka = filepath.Join(d, "TalimKamera")
	}
	if err := os.MkdirAll(papka, 0o700); err != nil {
		return nil, err
	}
	o := &Ombor{yol: filepath.Join(papka, "sozlama.json"), ozgu: func() {}}
	b, err := os.ReadFile(o.yol)
	if os.IsNotExist(err) {
		return o, nil
	}
	if err != nil {
		return nil, err
	}
	return o, json.Unmarshal(b, &o.s)
}

func (o *Ombor) Ol() Sozlama {
	o.mu.Lock()
	defer o.mu.Unlock()
	s := o.s
	s.Kameralar = append([]Kamera(nil), o.s.Kameralar...)
	return s
}

func (o *Ombor) Kamera(id string) (Kamera, bool) {
	for _, k := range o.Ol().Kameralar {
		if k.ID == id {
			return k, true
		}
	}
	return Kamera{}, false
}

// Ozgartir yozuvni avval vaqtinchalik faylga yozadi: tok o'chib qolsa ham sozlama buzilmaydi.
func (o *Ombor) Ozgartir(f func(*Sozlama)) error {
	o.mu.Lock()
	yangi := o.s
	yangi.Kameralar = append([]Kamera(nil), o.s.Kameralar...)
	f(&yangi)
	b, err := json.MarshalIndent(yangi, "", "  ")
	if err == nil {
		err = os.WriteFile(o.yol+".yangi", b, 0o600)
	}
	if err == nil {
		err = os.Rename(o.yol+".yangi", o.yol)
	}
	if err == nil {
		o.s = yangi
	}
	o.mu.Unlock()
	if err == nil {
		o.ozgu()
	}
	return err
}
