package main

import (
	"encoding/xml"
	"fmt"
	"strings"
)

// Hikvision'ning o'z yo'li (ISAPI): ONVIF o'chirilgan kameralar uchun. Faqat o'qish va burish.
func hikKameralar(hop, login, parol string) ([]Kamera, error) {
	kod, b, err := sorov("GET", "http://"+hop+"/ISAPI/Streaming/channels", login, parol, "", nil)
	if err != nil {
		return nil, err
	}
	if kod != 200 {
		return nil, fmt.Errorf("ISAPI javobi: %d", kod)
	}
	var j struct {
		K []struct {
			ID    int    `xml:"id"`
			Nom   string `xml:"channelName"`
			Kodek string `xml:"Video>videoCodecType"`
			Eni   int    `xml:"Video>videoResolutionWidth"`
		} `xml:"StreamingChannel"`
	}
	if err := xml.Unmarshal(b, &j); err != nil {
		return nil, err
	}
	var p struct {
		K []struct {
			ID   int    `xml:"id"`
			Yoqi string `xml:"enabled"`
		} `xml:"PTZChannel"`
	}
	if kod, b, err := sorov("GET", "http://"+hop+"/ISAPI/PTZCtrl/channels", login, parol, "", nil); err == nil && kod == 200 {
		_ = xml.Unmarshal(b, &p)
	}
	buriladi := map[int]bool{}
	for _, x := range p.K {
		buriladi[x.ID] = !strings.EqualFold(x.Yoqi, "false")
	}
	guruh, nomlar, tartib := map[int][]oqim{}, map[int]string{}, []int{}
	for _, x := range j.K {
		kanal := x.ID / 100
		if kanal == 0 || strings.Contains(strings.ToUpper(x.Kodek), "JPEG") {
			continue
		}
		if guruh[kanal] == nil {
			tartib = append(tartib, kanal)
			nomlar[kanal] = x.Nom
		}
		uri := tozaRTSP(fmt.Sprintf("rtsp://x:554/Streaming/Channels/%d", x.ID), hop)
		guruh[kanal] = append(guruh[kanal], oqim{uri: uri, h264: strings.HasPrefix(x.Kodek, "H.264"), eni: x.Eni, ptz: buriladi[kanal]})
	}
	var natija []Kamera
	for _, n := range tartib {
		k := tanla(guruh[n])
		k.Nom, k.Tur, k.Manzil, k.Login, k.Parol, k.Kanal = nomlar[n], "hik", hop, login, parol, n
		natija = append(natija, k)
	}
	return natija, nil
}

func hikBur(k Kamera, x, y, z float64) error {
	kod, _, err := sorov("PUT", fmt.Sprintf("http://%s/ISAPI/PTZCtrl/channels/%d/continuous", k.Manzil, k.Kanal), k.Login, k.Parol, "application/xml",
		fmt.Appendf(nil, `<?xml version="1.0" encoding="UTF-8"?><PTZData><pan>%d</pan><tilt>%d</tilt><zoom>%d</zoom></PTZData>`, int(x*100), int(y*100), int(z*100)))
	if err == nil && kod != 200 {
		err = fmt.Errorf("ISAPI javobi: %d", kod)
	}
	return err
}
