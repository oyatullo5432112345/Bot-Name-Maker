// Sahifa chizilishidan oldin kun/tun ko'rinishini qo'yadi (miltillash bo'lmasligi uchun)
try { document.documentElement.dataset.mavzu = JSON.parse(localStorage.getItem('korinish') || '{}').mavzu || 'kun'; } catch { /* xotira yopiq */ }
