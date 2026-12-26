//go:build !windows

package main

import "errors"

const oziYonadi = false

func brauzer(string) {} // Linux mini-kompyuterda ekran bo'lmasligi mumkin: manzil logda yoziladi

func oziyonar() bool { return false }

func oziyonarQoy(bool) error { return errors.New("bu tizimda qo'llanmaydi") }
