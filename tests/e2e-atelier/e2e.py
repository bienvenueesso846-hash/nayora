import json, sys, os, re
from playwright.sync_api import sync_playwright
IN="/tmp/claude-0/-home-claude/5d52c3bc-d10a-5164-9f2a-cff657192e70/scratchpad/proto/in/"
OUT="shots"; os.makedirs(OUT,exist_ok=True); os.makedirs("dl",exist_ok=True)
URL="file://"+os.path.abspath("index.html")
R=[]
def ok(name,cond,detail=""):
    R.append((name,bool(cond),detail)); print(("PASS" if cond else "FAIL"),name,detail,flush=True)

def remplir(p, prix="1500"):
    p.fill("label:has-text('Marque') input","Boutique Shop")
    p.fill("label:has-text('Produit') input","Robes de fête")
    p.fill("label:has-text('Prix en F') input",prix)
    p.fill("label:has-text('Contact') input","+228 90 00 00 00")
    p.fill("label:has-text('Accroche') input","Éclatez de beauté à chaque fête")
    p.fill("label:has-text('Atouts') input","Broderie florale, Fente élégante, Plusieurs coloris")

def creer(p, photo, prix="1500"):
    p.goto(URL); p.wait_for_selector("input[type=file]")
    remplir(p,prix)
    p.set_input_files("input[type=file]",IN+photo)
    p.wait_for_selector("text=×", timeout=15000)
    p.click("button:has-text('Créer les trois propositions')")
    p.wait_for_selector(".trois .carte img", timeout=30000)
    p.wait_for_function("document.querySelectorAll('.trois .carte img').length===3")

def telecharge(p, bouton):
    with p.expect_download() as d: p.click(bouton)
    dl=d.value; path="dl/"+dl.suggested_filename; dl.save_as(path); return path

def doc_json(p):
    path=telecharge(p,"button:has-text('Document JSON')"); return json.load(open(path))

def signature(doc):
    # vecteur géométrique pour mesurer la différence entre directions
    out=[]
    for L in doc["layers"]:
        for o in L["objects"]:
            b=o.get("box") or {"x":o.get("x1",0),"y":o.get("y1",0),"w":0,"h":0}
            out.append((o["role"],round(b["x"]/1080,2),round(b["y"]/1350,2),round(b["w"]/1080,2),round(b["h"]/1350,2)))
    return out

with sync_playwright() as pw:
    br=pw.chromium.launch()
    ctx=br.new_context(viewport={"width":1280,"height":900},accept_downloads=True,device_scale_factor=1)
    p=ctx.new_page(); errs=[]
    p.on("pageerror",lambda e:errs.append(str(e))); p.on("console",lambda m: errs.append(m.text) if m.type=="error" and "font" not in m.text.lower() and "ERR_" not in m.text and "Failed to load resource" not in m.text else None)

    # ---------- 1. photo claire, multi-produits (robes) + prix sur la photo ----------
    creer(p,"robes.jpg")
    ok("import photo + 3 propositions affichées", p.locator(".trois .carte").count()==3)
    p.screenshot(path=OUT+"/01_trois_propositions_desktop.png",full_page=True)
    docs={}
    for d,nom in [("editorial","Editorial"),("commercial","Commercial"),("contemporain","Contemporary")]:
        p.click(f".trois .carte:has-text('{nom}')")
        p.wait_for_selector(".editeur")
        docs[d]=doc_json(p)
    roles=[o["role"] for d in docs.values() for L in d["layers"] for o in L["objects"]]
    ok("aucun mot fantôme (role ghost) dans les 3 documents", "ghost" not in roles)
    texts=" ".join(" ".join(o["lines"]) for d in docs.values() for L in d["layers"] for o in L["objects"] if o["kind"]=="text")
    ok("aucun texte décoratif parasite (ex. NOUVEAU/PREMIUM/SALE)", not re.search(r"NOUVEAU|PREMIUM|SALE|PROMO|NEW",texts))
    sg={k:signature(v) for k,v in docs.items()}
    def dist(a,b):
        sa=set(a); sb=set(b); return 1-len(sa&sb)/max(1,len(sa|sb))
    ds=[dist(sg["editorial"],sg["commercial"]),dist(sg["editorial"],sg["contemporain"]),dist(sg["commercial"],sg["contemporain"])]
    ok("3 propositions réellement différentes (distance géométrique > 0.8 par paire)", min(ds)>0.8, str([round(x,2) for x in ds]))
    ids={d["meta"]["direction"]["id"] for d in docs.values()}
    ok("3 directions distinctes dans les documents", len(ids)==3, str(ids))

    # contrôle qualité : pas d'erreur critique/chevauchement sur chaque direction
    for d,nom in [("editorial","Editorial"),("commercial","Commercial"),("contemporain","Contemporary")]:
        p.click(f".trois .carte:has-text('{nom}')"); p.wait_for_selector(".problemes, .ok")
        bad=p.locator(".problemes li[data-gravite=critique], .problemes li[data-gravite=erreur]").all_inner_texts()
        bad=[b for b in bad if "prix" not in b.lower()]
        ok(f"{d} : aucune erreur QA (chevauchement, masquage, contraste…)", not bad, "; ".join(bad))

    # ---------- édition réelle sur la direction commerciale ----------
    p.click(".trois .carte:has-text('Commercial')"); p.wait_for_selector(".editeur")
    ed=p.locator(".editeur")
    ok("export bloqué tant que le prix n'est pas vérifié", p.locator("button:has-text('Télécharger en PNG')").is_disabled())
    # texte
    ed.locator("select").select_option(label=re.compile("titre")) if False else None
    opts=ed.locator("select option").all_inner_texts()
    titre=[o for o in opts if o.startswith("Texte · titre")][0]
    ed.locator("select").select_option(label=titre)
    ed.locator("textarea").fill("Nouvelle accroche modifiée")
    ok("édition du texte : le rendu change", "NOUVELLE ACCROCHE MODIFIÉE" in ed.locator(".rendu").inner_html().upper())
    # taille & couleur
    ed.locator("input[type=number]").fill("48")
    ok("édition de la taille du texte", 'font-size="48"' in ed.locator(".rendu").inner_html())
    # déplacement à la souris d'un élément autre que du texte : la photo
    def pos(sel_testid):
        r=ed.locator(f"[data-testid='{sel_testid}']").bounding_box(); return r
    def cadrer(): p.evaluate("()=>{const t=document.querySelector('.editeur .toile');window.scrollBy(0,t.getBoundingClientRect().top-90)}")
    cadrer()
    photo_id=[o for o in docs["commercial"]["layers"][0]["objects"] if o["kind"]=="image"][0]["id"]
    b0=pos("obj-"+photo_id)
    cx,cy=b0["x"]+b0["width"]/2,b0["y"]+b0["height"]/2
    p.mouse.move(cx,cy); p.mouse.down(); p.mouse.move(cx+40,cy+30,steps=6); p.mouse.up()
    b1=pos("obj-"+photo_id)
    ok("déplacement à la souris d'une PHOTO", abs((b1["x"]-b0["x"])-40)<3 and abs((b1["y"]-b0["y"])-30)<3, f"dx={b1['x']-b0['x']:.1f} dy={b1['y']-b0['y']:.1f}")
    # redimensionnement par coin : proportions photo conservées
    w0,h0=b1["width"],b1["height"]
    cadrer()
    hd=ed.locator("[data-testid=poignee-se]").bounding_box()
    p.mouse.move(hd["x"]+hd["width"]/2,hd["y"]+hd["height"]/2); p.mouse.down(); p.mouse.move(hd["x"]-60,hd["y"]-60,steps=6); p.mouse.up()
    b2=pos("obj-"+photo_id)
    ok("redimensionnement d'une photo, proportions conservées", b2["width"]<w0-10 and abs(b2["width"]/b2["height"]-w0/h0)<0.02, f"{w0:.0f}x{h0:.0f} -> {b2['width']:.0f}x{b2['height']:.0f}")
    # forme : le sceau (couleur) ; trait : n/a en commercial
    opts=ed.locator("select option").all_inner_texts()
    sceau=[o for o in opts if o.startswith("Forme · décor")][0]
    ed.locator("select").select_option(label=sceau)
    ed.locator("input[type=color]").fill("#2255aa")
    ok("édition d'une FORME (couleur)", "#2255aa" in ed.locator(".rendu").inner_html())
    # un mauvais geste est rattrapé par le contrôle qualité : l'export se bloque
    p.check("input[name=prixphoto][type=radio] >> nth=0"); p.fill("input[placeholder^='Tape']","1500")
    ok("retouche destructrice (photo déplacée, texte énorme) : export bloqué par le contrôle qualité", p.locator("button:has-text('Télécharger en PNG')").is_disabled() and p.locator(".problemes li[data-gravite=erreur], .problemes li[data-gravite=critique]").count()>=1)
    # undo / redo
    n0=ed.locator(".barre-edition .note").inner_text()
    p.click(".editeur button:has-text('Annuler')")
    ok("annuler", "#2255aa" not in ed.locator(".rendu").inner_html())
    p.click(".editeur button:has-text('Rétablir')")
    ok("rétablir", "#2255aa" in ed.locator(".rendu").inner_html())
    p.screenshot(path=OUT+"/02_edition_desktop.png",full_page=True)
    # on annule tout puis on fait une retouche sobre
    while not p.locator(".editeur button:has-text('Annuler')").is_disabled(): p.click(".editeur button:has-text('Annuler')")
    ed.locator("select").select_option(label=[o for o in ed.locator("select option").all_inner_texts() if o.startswith("Texte · titre")][0])
    ed.locator("textarea").fill("Nouvelle accroche")
    ok("retouche sobre : plus aucune erreur", p.locator(".problemes li[data-gravite=erreur], .problemes li[data-gravite=critique]").count()==0, str(p.locator(".problemes li[data-gravite=erreur]").all_inner_texts()))
    # les retouches sont dans le JSON exporté
    dj=doc_json(p)
    tt=[o for L in dj["layers"] for o in L["objects"] if o["role"]=="title"][0]
    ok("JSON exporté = document retouché", tt["lines"]==["Nouvelle accroche"] and any(h["auteur"]=="client" for h in dj["history"]))
    # suppression interdite pour prix / photo
    ed.locator("select").select_option(label=[o for o in ed.locator("select option").all_inner_texts() if "prix" in o][0])
    ok("suppression du prix refusée", p.locator(".editeur button:has-text('Supprimer')").is_disabled())
    ed.locator("select").select_option(label=[o for o in ed.locator("select option").all_inner_texts() if "photo du produit" in o][0])
    ok("suppression de la photo refusée", p.locator(".editeur button:has-text('Supprimer')").is_disabled())
    ed.locator("select").select_option(label=[o for o in ed.locator("select option").all_inner_texts() if "atout" in o][0])
    p.click(".editeur button:has-text('Supprimer')")
    ok("suppression d'un atout", ed.locator("select option").count()< len(opts))

    # ---------- prix ----------
    p.check("input[name=prixphoto][type=radio] >> nth=1")  # un prix est écrit sur la photo
    p.fill("label:has-text('Prix lu sur la photo') input","1000")
    ok("conflit prix photo (1000) / saisi (1500) : alerte explicite", p.locator("[role=alert]:has-text('1000 F')").count()>=1)
    ok("conflit : erreur PRIX_CONFLIT dans le contrôle qualité", p.locator(".problemes li:has-text('prix confirmé')").count()>=1)
    p.fill("input[placeholder^='Tape']","1500")
    ok("conflit : export bloqué", p.locator("button:has-text('Télécharger en PNG')").is_disabled())
    p.screenshot(path=OUT+"/03_conflit_prix.png",full_page=True)
    p.fill("label:has-text('Prix lu sur la photo') input","1500")
    print("   QA bloquants:", p.locator(".problemes li[data-gravite=critique], .problemes li[data-gravite=erreur]").all_inner_texts())
    ok("prix photo = prix saisi : export débloqué", not p.locator("button:has-text('Télécharger en PNG')").is_disabled())
    # modifier le texte du prix à la main => bloqué
    ed.locator("select").select_option(label=[o for o in ed.locator("select option").all_inner_texts() if "prix" in o][0])
    ed.locator("textarea").fill("9 999 F")
    ok("prix modifié à la main : erreur PRIX_INEXACT et export bloqué", p.locator(".problemes li:has-text('ne correspond pas')").count()>=1 and p.locator("button:has-text('Télécharger en PNG')").is_disabled())
    p.click(".editeur button:has-text('Annuler')")
    ok("retour au bon prix : export débloqué", not p.locator("button:has-text('Télécharger en PNG')").is_disabled())

    # ---------- exports ----------
    png=telecharge(p,"button:has-text('Télécharger en PNG')")
    from PIL import Image
    im=Image.open(png); ok("PNG téléchargé 1080×1350", im.size==(1080,1350), str(im.size))
    svgp=telecharge(p,"button:has-text('SVG')"); sv=open(svgp).read()
    ok("SVG téléchargé valide, contient le prix et les modifications", sv.startswith("<svg") and "1 500 F" in sv and "NOUVELLE ACCROCHE" in sv.upper())
    ok("JSON téléchargé conforme nayora.doc/1", doc_json(p)["schema"]=="nayora.doc/1")
    ok("aucune erreur JS dans la console", not errs, str(errs[:3]))
    ctx.close()

    # ---------- 2. photo sombre ----------
    ctx=br.new_context(viewport={"width":1280,"height":900},accept_downloads=True); p=ctx.new_page()
    creer(p,"robes_sombre.jpg")
    ok("photo sombre : 3 propositions", p.locator(".trois .carte").count()==3)
    p.wait_for_selector(".problemes, .ok")
    ok("photo sombre : avertissement qualité affiché", p.locator("text=Photo sombre").count()>=1)
    p.screenshot(path=OUT+"/04_photo_sombre.png",full_page=True)
    # ---------- 3. mannequin (texte dans la photo) ----------
    creer(p,"mannequin.jpg")
    ok("photo avec texte intégré : 3 propositions", p.locator(".trois .carte").count()==3)
    ok("perception : limites annoncées honnêtement", p.locator("text=pas de segmentation").count()>=1)
    p.screenshot(path=OUT+"/05_mannequin.png",full_page=True)
    ctx.close()

    # ---------- 4. mobile ----------
    ctx=br.new_context(viewport={"width":390,"height":844},device_scale_factor=2,is_mobile=True,has_touch=True,accept_downloads=True); p=ctx.new_page()
    creer(p,"dora.jpg")
    ok("mobile : 3 propositions", p.locator(".trois .carte").count()==3)
    sw=p.evaluate("document.documentElement.scrollWidth"); ok("mobile : pas de défilement horizontal", sw<=391, f"scrollWidth={sw}")
    p.screenshot(path=OUT+"/06_mobile_propositions.png",full_page=False)
    p.click(".trois .carte:has-text('Commercial')"); p.wait_for_selector(".editeur")
    p.locator(".editeur .toile").scroll_into_view_if_needed()
    # taille réelle du plus petit texte à l'écran
    mini=p.evaluate("""()=>{const s=document.querySelector('.editeur .rendu svg');const k=s.getBoundingClientRect().width/1080;let m=1e9;s.querySelectorAll('text').forEach(t=>{const f=parseFloat(t.getAttribute('font-size'));if(f*k<m)m=f*k});return m}""")
    ok("mobile : plus petit texte ≥ 10 px à l'écran", mini>=10, f"{mini:.1f} px CSS")
    p.screenshot(path=OUT+"/07_mobile_editeur.png",full_page=False)
    ed=p.locator(".editeur")
    sw=p.evaluate("document.documentElement.scrollWidth"); ok("mobile : pas de défilement horizontal avec l'éditeur", sw<=391, f"scrollWidth={sw}")
    ctx.close(); br.close()

n=sum(1 for r in R if r[1]); print(f"\n{n}/{len(R)} PASS")
json.dump(R,open("resultats.json","w"),ensure_ascii=False,indent=1)
