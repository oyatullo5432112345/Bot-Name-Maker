package main

import (
	"log"
	"sync"
	"time"
)

const (
	burishMuddat = 1200 * time.Millisecond // tugma bosib turilgani haqida xabar kelmay qolsa, kamera to'xtaydi
	burishTakror = 3 * time.Second         // uzoq bosib turilsa, buyruq yangilanadi
)

type yonalish struct{ x, y, z float64 }

// Burish — bitta kamerani buradi. Aloqa uzilsa ham kamera aylanib qolmaydi.
type Burish struct {
	mu     sync.Mutex
	hozir  yonalish
	oxirgi time.Time
	uyg    chan struct{}
	yop    chan struct{}
	bir    sync.Once
}

func cheklov(v float64) float64 {
	if v != v { // NaN
		return 0
	}
	return max(-1, min(1, v))
}

func burishBoshla(bur func(x, y, z float64) error) *Burish {
	b := &Burish{uyg: make(chan struct{}, 1), yop: make(chan struct{})}
	go func() {
		var yuborilgan yonalish
		var qachon time.Time
		yubor := func(v yonalish) {
			if err := bur(v.x, v.y, v.z); err != nil {
				log.Printf("kamera burilmadi: %v", err)
				if (v == yonalish{}) { // to'xtatish muhim: yana bir marta urinamiz
					_ = bur(0, 0, 0)
				}
			}
			yuborilgan, qachon = v, time.Now()
		}
		t := time.NewTicker(200 * time.Millisecond)
		defer t.Stop()
		for {
			select {
			case <-b.yop:
				if (yuborilgan != yonalish{}) {
					yubor(yonalish{})
				}
				return
			case <-b.uyg:
			case <-t.C:
			}
			b.mu.Lock()
			if time.Since(b.oxirgi) > burishMuddat {
				b.hozir = yonalish{}
			}
			v := b.hozir
			b.mu.Unlock()
			if v != yuborilgan || (v != yonalish{} && time.Since(qachon) > burishTakror) {
				yubor(v)
			}
		}
	}()
	return b
}

func (b *Burish) Yon(x, y, z float64) {
	b.mu.Lock()
	b.hozir, b.oxirgi = yonalish{cheklov(x), cheklov(y), cheklov(z)}, time.Now()
	b.mu.Unlock()
	select {
	case b.uyg <- struct{}{}:
	default:
	}
}

func (b *Burish) Yop() { b.bir.Do(func() { close(b.yop) }) }
