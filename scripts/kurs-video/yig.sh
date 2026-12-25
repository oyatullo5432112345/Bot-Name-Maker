#!/bin/bash
# yig.sh <ish papkasi> <modul>: sahnalarni va ayol ovozini bitta videoga yig'adi, muqova rasmini chiqaradi
set -e; cd "$(dirname "$0")/../.."; W=$1; M=$2; P=artifacts/platform/public
node -e '
const [W,M]=process.argv.slice(1),fs=require("fs"),{execFileSync:x}=require("child_process");const d="artifacts/api-server/src/modules/courses/modullar/";
const m=fs.readdirSync(d).filter(f=>f.endsWith(".json")).flatMap(f=>JSON.parse(fs.readFileSync(d+f))).find(k=>k.id===M),u=f=>+x("ffprobe",["-v","error","-show_entries","format=duration","-of","csv=p=0",f]);
const n=m.slaydlar.length,seg=[...Array(n+1)].map((_,i)=>`${W}/${M}-${i}.mp4`),a=["-nostdin","-y","-v","error"];
fs.writeFileSync(`${W}/${M}.txt`,seg.map(f=>`file \x27${f}\x27`).join("\n"));a.push("-f","concat","-safe","0","-i",`${W}/${M}.txt`);
m.slaydlar.forEach(s=>a.push("-i","artifacts/platform/public"+s.ovozlar.ayol.fayl));
const d0=u(seg[0]);const f=[`anullsrc=r=44100:cl=mono,atrim=0:${d0}[q0]`,...m.slaydlar.map((_,i)=>`[${i+1}:a]aresample=44100,aformat=channel_layouts=mono,apad,atrim=0:${u(seg[i+1])}[q${i+1}]`),[...Array(n+1)].map((_,i)=>`[q${i}]`).join("")+`concat=n=${n+1}:v=0:a=1,loudnorm=I=-16:TP=-1.5[o]`];
a.push("-filter_complex",f.join(";"),"-map","0:v","-map","[o]","-c:v","copy","-c:a","aac","-b:a","80k","-ar","44100","-movflags","+faststart",`artifacts/platform/public/video/kurs/${M}.mp4`);x("ffmpeg",a,{stdio:"inherit"});' "$W" "$M"
ffmpeg -nostdin -y -v error -ss 1.8 -i $P/video/kurs/$M.mp4 -frames:v 1 -c:v libwebp -quality 82 $P/video/kurs/$M.webp
