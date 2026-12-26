package main

import (
	"os"

	"golang.org/x/sys/windows"
	"golang.org/x/sys/windows/registry"
)

const yolKalit, yozuv = `Software\Microsoft\Windows\CurrentVersion\Run`, "TalimKamera"

const oziYonadi = true

func brauzer(manzil string) {
	_ = windows.ShellExecute(0, windows.StringToUTF16Ptr("open"), windows.StringToUTF16Ptr(manzil), nil, nil, windows.SW_SHOWNORMAL)
}

func buyruq() (string, error) {
	y, err := os.Executable()
	return `"` + y + `" -jim`, err
}

// Oziyonar: shu foydalanuvchi kirganda dastur o'zi ishga tushadimi
func oziyonar() bool {
	k, err := registry.OpenKey(registry.CURRENT_USER, yolKalit, registry.QUERY_VALUE)
	if err != nil {
		return false
	}
	defer k.Close()
	v, _, err := k.GetStringValue(yozuv)
	b, _ := buyruq()
	return err == nil && v == b
}

func oziyonarQoy(yoq bool) error {
	k, err := registry.OpenKey(registry.CURRENT_USER, yolKalit, registry.SET_VALUE)
	if err != nil {
		return err
	}
	defer k.Close()
	if !yoq {
		if err := k.DeleteValue(yozuv); err != nil && err != registry.ErrNotExist {
			return err
		}
		return nil
	}
	b, err := buyruq()
	if err != nil {
		return err
	}
	return k.SetStringValue(yozuv, b)
}
