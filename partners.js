import {english,tr} from "./language.js";
import "./partners.css";
const t=(ar,en)=>english?en:ar;

export function partnerPanel(items,form,esc){
  return '<h1>'+tr("شركاؤنا")+'</h1>'+form("addPartner",`
    <label>${t("اسم الشريك بالعربية","Arabic name")}<input name="ar" required maxlength="90" dir="rtl"></label>
    <label>${t("اسم الشريك بالإنجليزية","English name")}<input name="en" required maxlength="90" dir="ltr"></label>
    <label>${t("شعار الشريك","Partner logo")} · PNG / WebP / JPG
    <input required type="file" accept="image/png,image/webp,image/jpeg"></label>
    <label class="permission"><input type="checkbox" data-clear>${t("إزالة الخلفية البيضاء","Remove white background")}</label>
    <div class="logoSample" aria-live="polite"></div>`,t("إضافة الشريك","Add partner"))+
    items.map(p=>form("deletePartner",`<img width="112" src="${esc(p.image)}" alt=""><b>${esc(p.ar)} · ${esc(p.en)}</b>`,t("حذف","Remove"),p.id)).join("");
}

export async function prepareLogo(form){
  const file=form.querySelector('[type=file]').files[0];
  const error=Error(t("اختر صورة صالحة حتى ٥ ميجابايت.","Choose a valid image up to 5 MB."));
  if(!file || file.size>5242880 || !["image/png","image/webp","image/jpeg"].includes(file.type))throw error;
  const img=await createImageBitmap(file).catch(()=>{throw error});
  const canvas=document.createElement("canvas"),ctx=canvas.getContext("2d");
  const scale=Math.min(1,400/img.width,180/img.height);
  canvas.width=Math.max(1,Math.round(img.width*scale));
  canvas.height=Math.max(1,Math.round(img.height*scale));
  ctx.drawImage(img,0,0,canvas.width,canvas.height);
  img.close();
  if(form.querySelector("[data-clear]").checked){
    const pixels=ctx.getImageData(0,0,canvas.width,canvas.height),d=pixels.data;
    for(let i=0;i<d.length;i+=4){
      const min=Math.min(d[i],d[i+1],d[i+2]);
      if(min>230)d[i+3]*=Math.max(0,(250-min)/20);
    }
    ctx.putImageData(pixels,0,0);
  }
  const image=canvas.toDataURL();
  if(image.length>160000)throw Error(t("اختر شعارًا أصغر.","Choose a smaller logo."));
  return image;
}
export async function logoPreview({target}){
  const f=target.closest('form[data-act="addPartner"]');
  if(!f || !target.matches("[type=file],[data-clear]"))return;
  const sample=f.querySelector(".logoSample");
  try{
    const img=new Image();
    img.src=await prepareLogo(f);
    sample.replaceChildren(img);
  }catch(e){sample.textContent=e.message}
}

export function partnerStrip(section,items){
  if(!items.length)return;
  section.hidden=false;
  const button=section.querySelector("button"),track=section.querySelector(".logoTrack");
  const group=document.createElement("div");
  for(const p of items){
    const img=new Image();
    img.src=p.image;
    img.alt=t(p.ar,p.en);
    group.append(img);
  }
  track.append(group);
  if(items.length<4) track.classList.add("few");
  while(items.length>=4 && group.children.length<9){
    const clone=group.children[group.children.length%items.length].cloneNode();
    clone.alt="";
    group.append(clone);
  }
  const copy=group.cloneNode(true);
  copy.setAttribute("aria-hidden","true");
  if(items.length>=4) track.append(copy);
  track.style.animationDuration=group.children.length*3+"s";
  let paused=matchMedia("(prefers-reduced-motion: reduce)").matches;
  function update(){
    track.style.animationPlayState=paused?"paused":"running";
    button.textContent=paused?t("تشغيل","Play"):t("إيقاف مؤقت","Pause");
  }
  button.onclick=()=>{paused=!paused;update()};
  update();
}
