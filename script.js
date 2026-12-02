// =========================================================
// SCRIPT.JS — panier, formules et commande
// =========================================================

// ----- RÉGLAGES DE L'ESPACE ADMINISTRATEUR (prix et photos modifiés dans admin.html) -----
const REGLAGES = (function () {
  let local = {};
  try { local = JSON.parse(localStorage.getItem("kidloc-admin") || "{}"); } catch (e) {}
  const pub = window.REGLAGES_PUBLICS || {};
  return { prix: Object.assign({}, pub.prix, local.prix), images: Object.assign({}, pub.images, local.images), textes: Object.assign({}, pub.textes, local.textes), stock: Object.assign({}, pub.stock, local.stock), produitsExtra: local.produitsExtra || pub.produitsExtra || [] };
})();
function remplacerImages(objet) {
  Object.keys(objet).forEach(function (k) {
    const v = objet[k];
    if (typeof v === "string" && REGLAGES.images[v]) objet[k] = REGLAGES.images[v];
    else if (v && typeof v === "object") remplacerImages(v);
  });
}
function prixReglage(id, defaut) {
  const p = Number(REGLAGES.prix[id]);
  return p > 0 ? p : defaut;
}

// ----- RÉGLAGES À MODIFIER FACILEMENT -----
// Prix du forfait mensuel (en euros par mois). À remplacer par ton vrai prix !
const PRIX_FORFAIT = prixReglage("forfait", 9.9);
const PRIX_ETUI_PERSO = 16;    // étui personnalisé : 12 € l'étui + 4 € de personnalisation (prix d'exemple)
const PRIX_COQUE_PERSO = 13;   // coque personnalisée : 9 € la coque + 4 € de personnalisation (prix d'exemple)

// Offre BLACK FRIDAY : change le taux ou la date de fin ici (l'offre s'arrête toute seule à la date).
const PROMO = {
  taux: 0.05,                                        // 0.05 = -5 %
  minimum: 50,                                       // seulement sur les montres à partir de 50 €
  fin: new Date("2026-11-30T23:59:59").getTime(),    // fin de l'offre
  actif: Date.now() < new Date("2026-11-30T23:59:59").getTime()
};

// Prix réellement payé : le prix normal, moins la promo si elle est active
function enPromo(prix) {
  return PROMO.actif && prix >= PROMO.minimum;      // les montres à moins de 50 € ne sont pas remisées
}
function prixVente(prix) {
  return enPromo(prix) ? Math.round(prix * (1 - PROMO.taux)) : prix;
}
// Texte "24 € au lieu de 30 €" (utilisé par l'assistant)
function tarif(prix) {
  return enPromo(prix) ? formaterPrix(prixVente(prix)) + " au lieu de " + formaterPrix(prix) : formaterPrix(prix);
}
// HTML du prix : barré + prix promo pendant l'offre
function htmlPrix(prix) {
  if (!enPromo(prix)) return formaterPrix(prix);
  return '<s class="prix-barre">' + formaterPrix(prix) + '</s> <span class="prix-promo">' + formaterPrix(prixVente(prix)) + "</span>";
}

// 1) LE CATALOGUE.
//    Chaque produit existe en 2 versions : montre seule, ou montre + forfait ("-abo").
const produits = {
  "horizon":     { nom: "Kidloc Explorer",                   prix: 54.99, mensuel: 0,            image: "images/photos/bleu-trois-quarts.jpg", secours: "images/photos/bleu-trois-quarts.jpg" },
  "horizon-abo": { nom: "Kidloc Explorer + forfait mensuel", prix: 54.99, mensuel: PRIX_FORFAIT, image: "images/photos/bleu-trois-quarts.jpg", secours: "images/photos/bleu-trois-quarts.jpg" },
  // Autres produits (prix d'exemple)
  "film":    { nom: "Verre trempé (lot de 3)",     prix: 7,  mensuel: 0, image: "images/film.svg",    secours: "images/film.svg" },
  "etui":    { nom: "Étui de protection",           prix: 12, mensuel: 0, image: "images/photos/etui-noir.jpg",    secours: "images/photos/etui-noir.jpg" },
  // Pack : la montre + l'étui pour 65,99 € (au lieu de 54,99 € + 12 € = 66,99 €)
  "pack":    { nom: "Pack Explorer + étui",         prix: 65.99, mensuel: 0, image: "images/photos/bleu-trois-quarts.jpg", secours: "images/photos/bleu-trois-quarts.jpg" },
  // Accessoires (prix d'exemple)
};


// ============================================================
// COULEURS DES MONTRES : on choisit la couleur du bracelet avant d'ajouter la montre au panier
// ============================================================
const couleursMontres = [
  { cle: "bleu",   nom: "Bleu",  hex: "#4b8fd4" },
  { cle: "rose",   nom: "Rose",  hex: "#f19ac0" }
];
const imageModele = { horizon: "horizon", pack: "pack" };

// Les vraies photos de chaque couleur : quand on choisit une couleur, on n'affiche QUE les photos de cette couleur.
const PHOTOS_MONTRE = {
  // Les images sont classées par couleur : chaque couleur n'affiche que ses propres images.
  // Pour ajouter une image : ajouter une ligne { src: "...", legende: "..." } dans la liste de la couleur.
  bleu: [
    { src: "images/photos/bleu-trois-quarts.jpg", legende: "Trois-quarts" },
    { src: "images/photos/produit.jpg", legende: "Vue de face" },
    { src: "images/photos/visuel-fonctions-bleu.jpg", legende: "Ses fonctions" },
    { src: "images/photos/visuel-solidite-bleu.jpg", legende: "Solide et légère" },
    { src: "images/photos/visuel-parents-bleu.jpg", legende: "Pour les parents" },
    { src: "images/photos/visuel-gps-bleu.jpg", legende: "Avec l'application" }
  ],
  rose: [
    { src: "images/photos/rose-trois-quarts.jpg", legende: "Trois-quarts" },
    { src: "images/photos/rose-dos.jpg", legende: "Au dos : capteurs et charge" },
    { src: "images/photos/visuel-fonctions-rose.jpg", legende: "Ses fonctions" },
    { src: "images/photos/visuel-solidite-rose.jpg", legende: "Solide et légère" },
    { src: "images/photos/visuel-parents-rose.jpg", legende: "Pour les parents" },
    { src: "images/photos/visuel-gps-rose.jpg", legende: "Avec l'application" }
  ]
};

// Prix et photos choisis dans l'espace administrateur
["horizon", "horizon-abo"].forEach(function (id) { produits[id].prix = prixReglage("horizon", produits[id].prix); });
produits.pack.prix = prixReglage("pack", produits.pack.prix);
produits.film.prix = prixReglage("film", produits.film.prix);
produits.etui.prix = prixReglage("etui", produits.etui.prix);
remplacerImages(produits);
remplacerImages(PHOTOS_MONTRE);
document.querySelectorAll("img").forEach(function (img) {
  const src = img.getAttribute("src") || "";
  Object.keys(REGLAGES.images).forEach(function (k) { if (src.indexOf(k) === 0) img.src = REGLAGES.images[k]; });
});
// Textes choisis dans l'espace administrateur
(function () {
  const t = REGLAGES.textes;
  const h1 = document.querySelector(".heros-texte h1"), chap = document.querySelector(".heros-texte .chapeau"), bandeau = document.querySelector(".bandeau-demo");
  if (t.titre && h1) h1.textContent = t.titre;
  if (t.chapeau && chap) chap.textContent = t.chapeau;
  if (t.bandeau !== undefined && t.bandeau !== null && bandeau) { if (t.bandeau === "") bandeau.hidden = true; else bandeau.textContent = t.bandeau; }
})();

// Produits ajoutés et stock gérés dans l'espace administrateur
function stockDe(id) {
  const v = REGLAGES.stock[id];
  return v === undefined || v === null || v === "" ? undefined : Number(v);
}
(function () {
  const esc = function (t) { return String(t == null ? "" : t).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  const zone = document.querySelector("#montres .produits");
  REGLAGES.produitsExtra.forEach(function (p) {
    if (!p || !/^[a-z0-9]+$/i.test(p.id || "") || !p.nom) return;
    const image = p.image || "images/logo-icone.svg";
    produits[p.id] = { nom: p.nom, prix: Number(p.prix) || 0, mensuel: 0, image: image, secours: image };
    if (!zone) return;
    const art = document.createElement("article");
    art.className = "produit";
    art.id = "produit-" + p.id;
    art.innerHTML = '<div class="produit-photo"><img src="' + esc(image) + '" alt="' + esc(p.nom) + '" class="photo" loading="lazy"></div>' +
      '<div class="produit-infos"><h3>' + esc(p.nom) + '</h3>' + (p.description ? '<p class="produit-sous-titre">' + esc(p.description) + "</p>" : "") +
      '<div class="produit-bas"><p class="produit-prix" data-prix="' + (Number(p.prix) || 0) + '"></p>' +
      '<button class="btn btn-principal" data-ajouter="' + esc(p.id) + '">Ajouter au panier</button></div></div>';
    zone.appendChild(art);
  });
  document.querySelectorAll("[data-ajouter]").forEach(function (b) {
    const n = stockDe(b.dataset.ajouter);
    if (n === undefined) return;
    if (n <= 0) { b.disabled = true; b.textContent = "Rupture de stock"; }
    else if (n <= 5) {
      const bas = b.closest(".produit-bas");
      if (bas) { const m = document.createElement("p"); m.className = "stock-bas"; m.textContent = "Plus que " + n + " en stock"; bas.parentNode.insertBefore(m, bas); }
    }
  });
})();
const ANCIENS_PRIX = { "54.99": "horizon", "65.99": "pack", "7": "film", "12": "etui" };
document.querySelectorAll("[data-prix],[data-prix-texte]").forEach(function (z) {
  const attr = z.hasAttribute("data-prix") ? "data-prix" : "data-prix-texte";
  const id = ANCIENS_PRIX[z.getAttribute(attr)];
  if (id && REGLAGES.prix[id]) z.setAttribute(attr, prixReglage(id, Number(z.getAttribute(attr))));
});
// Photo principale d'une couleur (carte produit, panier, recherche)
function imageCouleur(modele, couleur) { return (PHOTOS_MONTRE[couleur] || PHOTOS_MONTRE.bleu)[0].src; }
// Diapositives de la galerie de la fiche pour une couleur donnée
function diapositivesFiche(nom, couleur) {
  // Sur la fiche, la photo de trois-quarts passe en premier (la carte de la boutique garde sa photo de face).
  const photos = (PHOTOS_MONTRE[couleur] || PHOTOS_MONTRE.bleu).slice().sort(function (a, b) {
    return (b.src.indexOf("trois-quarts") > -1) - (a.src.indexOf("trois-quarts") > -1);
  });
  const liste = photos.map(function (p) {
    return { src: p.src, alt: nom + " " + nomCouleur(couleur).toLowerCase() + " : " + p.legende.toLowerCase(), legende: p.legende };
  });
  liste.push({ src: "images/appli.svg", alt: "L'application pour les parents : la carte et la position de l'enfant", legende: "L'application" });
  return liste;
}

// Les pastilles de couleur (la première, "Standard", garde la photo d'origine)
function htmlPastillesMontre(modele, prefixe) {
  let html = "";
  couleursMontres.forEach(function (c, i) {
    html += '<label class="pastille-couleur"><input type="radio" name="' + (prefixe || "") + 'couleur-' + modele + '" value="' + c.cle + '"' + (i === 0 ? " checked" : "") + '><span style="background:' + c.hex + '"></span><em>' + c.nom + "</em></label>";
  });
  return html;
}
function nomCouleur(cle) {
  const c = couleursMontres.filter(function (x) { return x.cle === cle; })[0];
  return c ? c.nom : couleursMontres[0].nom;
}

// Un id de panier peut contenir la couleur : "horizon-abo@bleu". On retrouve le produit et on adapte son nom et sa photo.
function infoProduit(id) {
  if (id.indexOf("coque-perso~") === 0) {
    const p = id.split("~");
    const couleur = teintesCoque[p[1]] ? p[1] : "corail";
    const texte = nettoyerTexte(decodeURIComponent(p[3] || ""));
    const img = imageCoquePerso(couleur, p[2], texte);
    return { nom: "Coque personnalisée · " + (texte ? "« " + texte + " »" : "sans prénom"), prix: PRIX_COQUE_PERSO, mensuel: 0, image: img, secours: img };
  }
  if (id.indexOf("etui-perso~") === 0) {
    const p = id.split("~");
    const couleur = teintesCoque[p[1]] ? p[1] : "corail";
    const texte = nettoyerTexte(decodeURIComponent(p[3] || ""));
    const img = imageEtuiPerso(couleur, p[2], texte);
    return { nom: "Étui personnalisé · " + (texte ? "« " + texte + " »" : "sans prénom"), prix: PRIX_ETUI_PERSO, mensuel: 0, image: img, secours: img };
  }
  // Un id de montre peut aussi contenir un prénom gravé après "~" : "horizon@bleu~Leo"
  let reste = id, grave = "";
  const tilde = id.indexOf("~");
  if (tilde > -1) { reste = id.slice(0, tilde); grave = nettoyerTexte(decodeURIComponent(id.slice(tilde + 1))); }
  const morceaux = reste.split("@");
  const base = produits[morceaux[0]];
  if (!base) return null;
  if (!morceaux[1] && !grave) return base;
  const modele = morceaux[0].replace("-abo", "");
  const couleurOk = morceaux[1] && imageModele[modele];
  return Object.assign({}, base, {
    nom: base.nom + (morceaux[1] ? " · " + nomCouleur(morceaux[1]) : "") + (grave ? " · prénom gravé « " + grave + " »" : ""),
    image: couleurOk ? imageCouleur(modele, morceaux[1]) : base.image,
    secours: couleurOk ? imageCouleur(modele, morceaux[1]) : base.secours
  });
}


// ============================================================
// COQUE PERSONNALISÉE : couleur + motif + prénom, aperçu en direct, ajout au panier
// ============================================================
const motifsCoque = [
  { cle: "aucun", nom: "Aucun", chemin: "" },
  { cle: "etoile", nom: "Étoile", chemin: "M12 2l3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z" },
  { cle: "coeur", nom: "Cœur", chemin: "M12 21s-7-4.4-9.5-9C.6 8.4 2.7 4.5 6.5 4.5c2 0 3.7 1.1 5.5 3 1.8-1.9 3.5-3 5.5-3 3.8 0 5.9 3.9 4 7.5C19 16.6 12 21 12 21z" },
  { cle: "eclair", nom: "Éclair", chemin: "M13 2L4 14h6l-1 8 9-12h-6z" },
  { cle: "lune", nom: "Lune", chemin: "M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z" }
];
const teintesCoque = {
  corail: ["#ee7a5c", "#c94a2d", "#ffffff"], menthe: ["#7fd0b3", "#4fa78b", "#12263f"], bleu: ["#6aa9e9", "#3f7fc4", "#ffffff"],
  jaune: ["#f4c542", "#d9a41c", "#12263f"], rose: ["#f19ac0", "#d4709e", "#12263f"], nuit: ["#2c4262", "#12263f", "#ffffff"]
};
function nettoyerTexte(t) { return (t || "").replace(/[^A-Za-zÀ-ÿ0-9 \-]/g, "").trim().slice(0, 10); }

// Dessine la coque personnalisée (même dessin pour l'aperçu et pour la photo du panier)
function svgCoquePerso(couleur, motif, texte) {
  const t = teintesCoque[couleur] || teintesCoque.corail;
  const m = motifsCoque.filter(function (x) { return x.cle === motif; })[0] || motifsCoque[0];
  const icone = m.chemin ? '<g transform="translate(184 123) scale(1.35)" fill="' + t[2] + '"><path d="' + m.chemin + '"/></g>' : "";
  const nom = texte ? '<text x="200" y="394" text-anchor="middle" font-family="Arial, sans-serif" font-size="' + (texte.length > 7 ? 21 : 26) + '" font-weight="700" letter-spacing="2" fill="' + t[2] + '">' + texte.replace(/&/g, "&amp;").replace(/</g, "&lt;") + "</text>" : "";
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 520" role="img" aria-label="Aperçu de la coque personnalisée">' +
    '<rect width="400" height="520" fill="#f3f5f8"/>' +
    '<defs><linearGradient id="gp" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + t[0] + '"/><stop offset="1" stop-color="' + t[1] + '"/></linearGradient></defs>' +
    '<rect x="70" y="100" width="260" height="320" rx="80" fill="url(#gp)"/>' +
    '<rect x="318" y="238" width="22" height="56" rx="10" fill="#f3f5f8" stroke="' + t[1] + '" stroke-width="4"/>' +
    '<rect x="104" y="164" width="192" height="210" rx="52" fill="#08141a"/>' +
    '<text x="200" y="238" text-anchor="middle" font-family="Arial, sans-serif" font-size="40" font-weight="700" fill="#ffffff">14:32</text>' +
    '<circle cx="200" cy="300" r="22" fill="none" stroke="#7fd0b3" stroke-width="3"/><circle cx="200" cy="300" r="7" fill="#7fd0b3"/>' +
    icone + nom +
    '<path d="M96 150 q40 -34 110 -30" fill="none" stroke="#ffffff" stroke-opacity="0.4" stroke-width="8" stroke-linecap="round"/></svg>';
}

// Dessine l'étui personnalisé (aperçu et photo du panier)
function svgEtuiPerso(couleur, motif, texte) {
  const t = teintesCoque[couleur] || teintesCoque.corail;
  const m = motifsCoque.filter(function (x) { return x.cle === motif; })[0] || motifsCoque[0];
  const icone = m.chemin ? '<g transform="translate(184 296) scale(1.35)" fill="' + t[2] + '"><path d="' + m.chemin + '"/></g>' : "";
  const nom = texte ? '<text x="200" y="372" text-anchor="middle" font-family="Arial, sans-serif" font-size="' + (texte.length > 7 ? 22 : 28) + '" font-weight="700" letter-spacing="2" fill="' + t[2] + '">' + texte.replace(/&/g, "&amp;").replace(/</g, "&lt;") + "</text>" : "";
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 520" role="img" aria-label="Aperçu de l\'étui personnalisé">' +
    '<rect width="400" height="520" fill="#f3f5f8"/>' +
    '<ellipse cx="200" cy="432" rx="150" ry="12" fill="#000" fill-opacity="0.1"/>' +
    '<defs><linearGradient id="ge" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + t[0] + '"/><stop offset="1" stop-color="' + t[1] + '"/></linearGradient></defs>' +
    '<rect x="165" y="110" width="70" height="90" rx="20" fill="#162227"/><rect x="172" y="117" width="56" height="74" rx="14" fill="#08141a"/><circle cx="200" cy="154" r="7" fill="#7fd0b3"><animate attributeName="r" values="6;10;6" dur="2s" repeatCount="indefinite"/></circle>' +
    '<rect x="70" y="170" width="260" height="250" rx="56" fill="url(#ge)"/>' +
    '<path d="M70 270 h260" stroke="#000" stroke-opacity="0.18" stroke-width="3"/>' +
    '<path d="M100 270 h200" stroke="#ffffff" stroke-opacity="0.85" stroke-width="6" stroke-dasharray="7 6" stroke-linecap="round"/>' +
    '<rect x="276" y="258" width="24" height="24" rx="7" fill="#f4c542"/>' +
    icone + nom + '</svg>';
}
function imageEtuiPerso(couleur, motif, texte) {
  return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svgEtuiPerso(couleur, motif, texte));
}
function imageCoquePerso(couleur, motif, texte) {
  return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svgCoquePerso(couleur, motif, texte));
}

// 2) LE PANIER : { "repere": 1, "lien-abo": 2 } = 1 Kidloc Go seule et 2 Kidloc Talk avec forfait.
let panier = {};
try {
  panier = JSON.parse(localStorage.getItem("panier-petit-pas-2")) || {};
} catch (erreur) {
  panier = {};
}
// On ne garde que les produits qui existent vraiment dans le catalogue.
for (const id in panier) {
  if (!infoProduit(id)) delete panier[id];
}

// 3) Les éléments de la page
const tiroir = document.getElementById("tiroir");
const fondNoir = document.getElementById("fond-noir");
const listeLignes = document.getElementById("lignes");
const messageVide = document.getElementById("panier-vide");
const zoneBas = document.getElementById("tiroir-bas");
const elementTotal = document.getElementById("total");
const ligneMensuel = document.getElementById("ligne-mensuel");
const elementMensuel = document.getElementById("mensuel");
const compteur = document.getElementById("compteur");
const formulaire = document.getElementById("formulaire");
const confirmation = document.getElementById("confirmation");

// 9.9 devient "9,90 €"
function formaterPrix(montant) {
  return montant.toLocaleString("fr-FR", { minimumFractionDigits: montant % 1 ? 2 : 0, maximumFractionDigits: 2 }) + " €";
}

// Affiche le prix du forfait partout où la page le demande (class="prix-forfait")
document.querySelectorAll(".prix-forfait").forEach(function (zone) {
  zone.textContent = formaterPrix(PRIX_FORFAIT);
});

// Si une photo manque dans le dossier images, on affiche l'illustration de secours.
document.querySelectorAll("img[data-secours]").forEach(function (image) {
  image.addEventListener("error", function () {
    if (image.src.indexOf(image.dataset.secours) === -1) {
      image.src = image.dataset.secours;
    }
  });
  // Si l'image a déjà échoué avant que ce code s'exécute, on la remplace tout de suite.
  if (image.complete && image.naturalWidth === 0) {
    image.src = image.dataset.secours;
  }
});

function sauvegarder() {
  try {
    localStorage.setItem("panier-petit-pas-2", JSON.stringify(panier));
  } catch (erreur) {
    // Sans sauvegarde, le site marche quand même.
  }
}

// Le visiteur préfère-t-il moins d'animations ? (utilisé plus bas)
const moinsAnim = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// 4) Actions
function ajouter(id) {
  if (stockDe(id.split(/[-@~]/)[0]) <= 0) return;   // rupture de stock
  panier[id] = (panier[id] || 0) + 1;
  compteur.classList.remove("bump");
  void compteur.offsetWidth;                // force le navigateur à relancer l'animation
  compteur.classList.add("bump");
  sauvegarder();
  afficherPanier();
  ouvrirPanier();
}

function changerQuantite(id, difference) {
  panier[id] = panier[id] + difference;
  if (panier[id] <= 0) delete panier[id];
  sauvegarder();
  afficherPanier();
}

function retirer(id) {
  delete panier[id];
  sauvegarder();
  afficherPanier();
}

// 5) Affichage du panier
// Après l'ajout d'une montre, on propose les bracelets et les coques dans le panier.
function afficherSuggestionsAccessoires() {
  const zone = document.getElementById("tiroir-acc");
  if (!zone) return;
  const estAccessoire = function (id) { return /^coque-/.test(id) || /^etui-perso/.test(id) || ["film", "etui"].indexOf(id) !== -1; };
  const aUneMontre = Object.keys(panier).some(function (id) { return !estAccessoire(id); });
  const groupes = [];   // plus de coques en vente : seulement « Et aussi » (verre trempé, étui)
  let html = "";
  groupes.forEach(function (g) {
    const items = Object.keys(produits).filter(function (id) { return id.indexOf(g[0] + "-") === 0 && !panier[id]; });
    if (!items.length) return;
    html += '<h3>' + g[1] + '</h3><ul class="acc-liste">';
    items.forEach(function (id) {
      const p = produits[id];
      html += '<li><button type="button" data-acc="' + id + '" aria-label="Ajouter ' + p.nom + ' (' + formaterPrix(p.prix) + ')">' +
        '<img src="' + p.image + '" alt="" width="64" height="80"><span>' + p.nom.replace(/^(Bracelet|Coque) /, "") + '</span><strong>+ ' + formaterPrix(p.prix) + '</strong></button></li>';
    });
    html += "</ul>";
  });
  const aUnPack = Object.keys(panier).some(function (id) { return id.indexOf("pack") === 0; });
  const autres = ["film", "etui"].filter(function (id) { return !panier[id] && !(aUnPack && id === "etui"); });
  if (autres.length) {
    html += '<h3>Et aussi</h3><ul class="acc-liste">';
    autres.forEach(function (id) {
      const p = produits[id];
      html += '<li><button type="button" data-acc="' + id + '" aria-label="Ajouter ' + p.nom + ' (' + formaterPrix(p.prix) + ')">' +
        '<img src="' + p.image + '" alt="" width="64" height="80"><span>' + p.nom + '</span><strong>+ ' + formaterPrix(p.prix) + '</strong></button></li>';
    });
    html += "</ul>";
  }
  zone.hidden = !(aUneMontre && html);
  zone.innerHTML = aUneMontre && html ? '<h2>Complétez votre montre</h2>' + html : "";
}

function afficherPanier() {
  listeLignes.innerHTML = "";
  let total = 0;
  let mensuel = 0;
  let nombreArticles = 0;

  for (const id in panier) {
    const produit = infoProduit(id);
    const quantite = panier[id];
    total += prixVente(produit.prix) * quantite;
    mensuel += produit.mensuel * quantite;
    nombreArticles += quantite;

    let detailPrix = formaterPrix(prixVente(produit.prix));
    if (produit.mensuel > 0) {
      detailPrix += " + " + formaterPrix(produit.mensuel) + " / mois";
    }

    const ligne = document.createElement("li");
    ligne.className = "ligne";
    // Un pack montre le produit ET son étui : la photo de la montre avec, devant, la photo de l'étui
    const estPack = id.indexOf("pack") === 0;
    const photoLigne = estPack
      ? '<div class="ligne-duo"><img src="' + produit.image + '" alt="" width="64" height="64" data-secours="' + produit.secours + '">' +
        '<img src="images/etui.svg" alt="Étui de protection" class="ligne-duo-etui" width="40" height="52"></div>'
      : '<img src="' + produit.image + '" alt="" width="64" height="64" data-secours="' + produit.secours + '">';
    ligne.innerHTML =
      photoLigne +
      '<div>' +
        '<div class="ligne-nom">' + produit.nom + '</div>' +
        (estPack ? '<div class="ligne-detail">Montre + étui de protection</div>' : '') +
        '<div class="ligne-prix">' + detailPrix + '</div>' +
        '<div class="quantite">' +
          '<button aria-label="Moins" data-moins="' + id + '">−</button>' +
          '<span>' + quantite + '</span>' +
          '<button aria-label="Plus" data-plus="' + id + '">+</button>' +
        '</div>' +
      '</div>' +
      '<button class="ligne-retirer" data-retirer="' + id + '">Retirer</button>';
    listeLignes.appendChild(ligne);

    // Image de secours pour les photos du panier aussi
    const image = ligne.querySelector("img");
    image.addEventListener("error", function () {
      if (image.src.indexOf(image.dataset.secours) === -1) image.src = image.dataset.secours;
    });
  }

  elementTotal.textContent = formaterPrix(total);
  compteur.textContent = nombreArticles;

  // La ligne "Puis chaque mois" n'apparaît que s'il y a un forfait dans le panier
  ligneMensuel.hidden = mensuel === 0;
  elementMensuel.textContent = formaterPrix(mensuel);

  afficherSuggestionsAccessoires();

  const vide = nombreArticles === 0;
  messageVide.hidden = !vide;
  zoneBas.hidden = vide;
  if (vide) formulaire.hidden = true;
}

// 6) Ouvrir / fermer le tiroir
function ouvrirPanier() {
  if (!tiroir.classList.contains("ouvert")) {
    tiroir.classList.add("entree");                       // les lignes arrivent l'une après l'autre
    setTimeout(function () { tiroir.classList.remove("entree"); }, 900);
  }
  tiroir.classList.add("ouvert");
  tiroir.setAttribute("aria-hidden", "false");
  fondNoir.hidden = false;
}

function fermerPanier() {
  tiroir.classList.remove("ouvert");
  tiroir.setAttribute("aria-hidden", "true");
  fondNoir.hidden = true;
}

// 7) Les clics
document.getElementById("ouvrir-panier").addEventListener("click", ouvrirPanier);
document.getElementById("fermer-panier").addEventListener("click", fermerPanier);
fondNoir.addEventListener("click", fermerPanier);

document.addEventListener("keydown", function (evenement) {
  if (evenement.key === "Escape") fermerPanier();
});

// Bouton "Ajouter au panier" : on regarde quelle formule est cochée sur la carte du produit.
document.querySelectorAll("[data-ajouter]").forEach(function (bouton) {
  bouton.addEventListener("click", function () {
    const base = bouton.dataset.ajouter;                                  // "repere" ou "lien"
    const choix = document.querySelector('input[name="offre-' + base + '"]:checked');
    volerVersPanier(bouton);                                              // petite animation
    const couleur = document.querySelector('input[name="couleur-' + base + '"]:checked');
    const champGrave = document.getElementById("grave-" + base);
    const grave = champGrave ? nettoyerTexte(champGrave.value) : "";
    ajouter(base + (choix ? choix.value : "") + (couleur && couleur.value ? "@" + couleur.value : "") + (grave ? "~" + encodeURIComponent(grave) : ""));   // ex. "horizon-abo@bleu~Leo"
  });
});

// Animation : la photo de la montre "vole" vers le bouton Panier quand on l'ajoute.
function volerVersPanier(bouton) {
  if (moinsAnim || !Element.prototype.animate) return;
  const photo = bouton.closest(".produit, .accessoire") && bouton.closest(".produit, .accessoire").querySelector("img.photo, .produit-photo img");
  if (!photo) return;
  const depart = photo.getBoundingClientRect();
  const arrivee = document.getElementById("ouvrir-panier").getBoundingClientRect();
  const copie = photo.cloneNode();
  copie.removeAttribute("id");
  copie.setAttribute("aria-hidden", "true");
  copie.style.cssText = "position:fixed;z-index:90;pointer-events:none;border-radius:12px;object-fit:cover;" +
    "left:" + depart.left + "px;top:" + depart.top + "px;width:" + depart.width + "px;height:" + depart.height + "px;";
  document.body.appendChild(copie);
  const dx = arrivee.left + arrivee.width / 2 - (depart.left + depart.width / 2);
  const dy = arrivee.top + arrivee.height / 2 - (depart.top + depart.height / 2);
  const anim = copie.animate([
    { transform: "translate(0,0) scale(1)", opacity: 1 },
    { transform: "translate(" + dx + "px," + dy + "px) scale(0.06)", opacity: 0.4 }
  ], { duration: 650, easing: "cubic-bezier(0.5, 0, 0.8, 0.4)" });
  anim.onfinish = function () { copie.remove(); };
}

// Effet de lumière qui suit la souris sur les cartes (la position est passée au CSS)
if (!moinsAnim) {
  document.querySelectorAll(".produit, .carte-texte").forEach(function (carte) {
    carte.addEventListener("mousemove", function (e) {
      const r = carte.getBoundingClientRect();
      carte.style.setProperty("--mx", (e.clientX - r.left) + "px");
      carte.style.setProperty("--my", (e.clientY - r.top) + "px");
    });
  });
}

document.getElementById("tiroir-acc").addEventListener("click", function (evenement) {
  const bouton = evenement.target.closest("[data-acc]");
  if (bouton) ajouter(bouton.dataset.acc);
});

listeLignes.addEventListener("click", function (evenement) {
  const cible = evenement.target;
  if (cible.dataset.plus) changerQuantite(cible.dataset.plus, 1);
  if (cible.dataset.moins) changerQuantite(cible.dataset.moins, -1);
  if (cible.dataset.retirer) retirer(cible.dataset.retirer);
});

document.getElementById("btn-commander").addEventListener("click", function () {
  confirmation.hidden = true;
  formulaire.hidden = false;
  formulaire.scrollIntoView({ behavior: "smooth" });
});

// Envoi du formulaire : la commande est seulement simulée.
formulaire.addEventListener("submit", function (evenement) {
  evenement.preventDefault();
  const nom = document.getElementById("nom").value;
  let message = "Merci " + nom + ", votre commande de " + elementTotal.textContent + " est enregistrée.";
  if (!ligneMensuel.hidden) {
    message += " Le forfait de " + elementMensuel.textContent + " par mois est inclus.";
  }
  document.getElementById("message-confirmation").textContent = message;

  try {   // le stock baisse (sur cet appareil) pour chaque produit commandé
    const local = JSON.parse(localStorage.getItem("kidloc-admin") || "{}");
    const stock = Object.assign({}, REGLAGES.stock, local.stock);
    Object.keys(panier).forEach(function (id) {
      const base = id.split(/[~@]/)[0].replace(/-abo$/, "");
      const physiques = base === "pack" ? ["pack", "horizon", "etui"] : [base];
      physiques.forEach(function (k) {
        if (stock[k] !== undefined && stock[k] !== null && stock[k] !== "") stock[k] = Math.max(0, Number(stock[k]) - panier[id]);
      });
    });
    local.stock = stock;
    localStorage.setItem("kidloc-admin", JSON.stringify(local));
  } catch (e) {}
  try {   // démonstration : la commande est notée sur cet appareil (visible dans l'espace admin du même navigateur)
    const liste = JSON.parse(localStorage.getItem("kidloc-commandes") || "[]");
    const lignes = Object.keys(panier).map(function (id) {
      const base = id.split(/[~@]/)[0];
      const p = produits[base];
      return (p ? p.nom : base) + " × " + panier[id];
    }).join(", ");
    liste.push({ id: Date.now().toString(36), date: new Date().toISOString(), client: nom, email: (document.getElementById("email") || {}).value || "", articles: lignes, total: elementTotal.textContent, statut: "Nouvelle", origine: "site" });
    localStorage.setItem("kidloc-commandes", JSON.stringify(liste));
  } catch (e) {}
  panier = {};
  sauvegarder();
  afficherPanier();
  formulaire.reset();
  formulaire.hidden = true;
  confirmation.hidden = false;
});

afficherPanier();


// 8) (L'écran d'accueil « Découvrir la boutique » a été supprimé : le site s'ouvre directement.)


// 9) EFFET 3D : la photo du haut s'incline légèrement en suivant la souris.
//    Seulement si l'appareil a une souris et que les animations ne sont pas réduites.
const photoHeros = document.querySelector(".heros-photo");
const aSouris = window.matchMedia("(hover: hover)").matches;

if (photoHeros && aSouris && !moinsAnim) {
  photoHeros.addEventListener("mousemove", function (evenement) {
    const zone = photoHeros.getBoundingClientRect();
    // Position de la souris entre -0.5 (bord gauche/haut) et +0.5 (bord droit/bas)
    const x = (evenement.clientX - zone.left) / zone.width - 0.5;
    const y = (evenement.clientY - zone.top) / zone.height - 0.5;
    photoHeros.style.transform =
      "perspective(900px) rotateY(" + (x * 10) + "deg) rotateX(" + (-y * 10) + "deg) scale(1.02)";
  });
  photoHeros.addEventListener("mouseleave", function () {
    photoHeros.style.transform = "";      // retour à la position normale
  });
}


// 10) APPARITION AU DÉFILEMENT : chaque bloc se révèle quand il entre dans l'écran.
if (!moinsAnim && "IntersectionObserver" in window) {
  const cibles = ".section h2, .intro-section, .produit, .carte-texte, .fonctions li, .trois > div, " +
                 ".reassurance-grille > div, .tableau-defile, .conteneur-etroit details, .forfait > *, " +
                 ".appel-final-contenu, .liste-large li, .confiance-carte, .retour-bloc";

  const observateur = new IntersectionObserver(function (entrees) {
    entrees.forEach(function (entree) {
      if (!entree.isIntersecting) return;
      const element = entree.target;
      element.classList.add("visible");
      observateur.unobserve(element);
      // Une fois l'animation finie, on retire les classes pour ne pas gêner les effets de survol
      setTimeout(function () {
        element.classList.remove("reveal", "visible");
        element.style.transitionDelay = "";
      }, 1200);
    });
  }, { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });

  document.querySelectorAll(cibles).forEach(function (element) {
    // Les éléments d'un même groupe arrivent l'un après l'autre (effet d'escalier)
    const rang = Array.prototype.indexOf.call(element.parentNode.children, element);
    element.style.transitionDelay = Math.min(rang, 4) * 90 + "ms";
    element.classList.add("reveal");
    observateur.observe(element);
  });
}

// 11) BARRE DE PROGRESSION et EN-TÊTE QUI SE RÉDUIT au défilement
const barre = document.getElementById("progression");
const entete = document.querySelector(".entete");

function auDefilement() {
  const haut = window.scrollY;
  const total = document.documentElement.scrollHeight - window.innerHeight;
  barre.style.transform = "scaleX(" + (total > 0 ? haut / total : 0) + ")";
  entete.classList.toggle("defile", haut > 20);
}
window.addEventListener("scroll", auDefilement, { passive: true });
auDefilement();


// =========================================================
// 12) L'ASSISTANT VIRTUEL
// Ce n'est PAS une intelligence artificielle : il cherche des mots-clés dans la
// question et renvoie une réponse écrite à l'avance (dans la liste "connaissances").
// Pour ajouter une réponse : ajoute un bloc { mots: [...], reponse: "..." } à la liste.
// =========================================================
const prixForfaitTexte = formaterPrix(PRIX_FORFAIT);

const connaissances = [
  { mots: ["couleur", "couleurs", "bracelet", "accessoire"], poids: 14,
    reponse: "La Kidloc Explorer existe en deux couleurs : bleu et rose. Choisissez la couleur sur la carte de la montre ou sur sa fiche. Nous proposons aussi du verre trempé (7 €) et un étui de protection (12 €)." },
  { mots: ["promo", "black friday", "reduction", "solde", "remise", "code promo", "offre"], poids: 15,
    reponse: PROMO.actif ? "Black Friday : −" + Math.round(PROMO.taux * 100) + " % sur la Kidloc Explorer (" + tarif(produits.horizon.prix) + "), jusqu\'au 30 novembre. Le prix affiché est déjà remisé, aucun code n\'est nécessaire." : "L'offre Black Friday est terminée. Les prix affichés sont les prix normaux." },

  { mots: ["bonjour", "salut", "coucou", "hello", "bonsoir"],
    reponse: "Bonjour ! Je suis l'assistant virtuel de Kidloc. Posez-moi vos questions sur nos montres, les prix, la livraison ou le forfait." },

  { mots: ["prix", "tarif", "combien", "cout", "coute", "cher"],
    reponse: "La Kidloc Explorer coûte " + tarif(produits.horizon.prix) + ". En option, le forfait mensuel est à " + prixForfaitTexte + " par mois." },

  { mots: ["4g", "sms", "gps", "puce", "message", "appel", "appeler", "joindre", "parler", "sos", "photo", "camera", "ecran"], poids: 14,
    reponse: "La Kidloc Explorer (" + tarif(produits.horizon.prix) + ") a une puce 4G, le GPS pour voir où est votre enfant en temps réel et l'envoi de SMS avec les contacts que vous avez autorisés. Elle existe en bleu et en rose.",
    action: { texte: "Ajouter Kidloc Explorer au panier", id: "horizon" } },

  { mots: ["age", "ans", "maternelle", "primaire", "college", "difference", "comparer", "choisir", "quelle montre", "conseil", "recommande", "laquelle", "meilleur"], poids: 12,
    reponse: "Nous proposons une seule montre : la Kidloc Explorer (" + tarif(produits.horizon.prix) + "), avec puce 4G, SMS et GPS, en bleu ou rose. Elle convient aux enfants qui peuvent la porter au poignet et utiliser de simples messages.",
    action: { texte: "Ajouter Kidloc Explorer au panier", id: "horizon" } },

  { mots: ["livraison", "livrer", "expedi", "frais de port", "delai", "recevoir"],
    reponse: "Les frais et délais de livraison ne sont pas encore définis sur cette boutique de démonstration." },

  { mots: ["retour", "rembours", "retractation", "echange", "renvoyer", "changer d'avis"],
    reponse: "Vous disposez de 14 jours après réception pour retourner votre montre." },

  { mots: ["forfait", "abonnement", "mensuel", "sim", "par mois", "cout du forfait", "coute le forfait", "prix du forfait", "tarif du forfait", "combien par mois"],
    reponse: "Le forfait mensuel assure la connexion de la montre pour qu'elle envoie sa position à votre téléphone. Il coûte " + prixForfaitTexte + " par mois. Vous choisissez « Montre + forfait mensuel » ou « Montre seule » sur chaque fiche produit." },

  { mots: ["appli", "application", "carte", "zone", "localis", "position", "historique", "trajet", "gps", "suivre"],
    reponse: "Depuis l'application sur votre smartphone, vous voyez la position de votre enfant sur la carte, vous définissez des zones de sécurité (école, maison…) avec des alertes à l'arrivée et au départ, et vous retrouvez l'historique de ses trajets." },

  { mots: ["donnee", "vie privee", "confidential", "securite", "rgpd", "securise", "pirat"],
    reponse: "Sur la vie privée, nos engagements : la position de votre enfant n'est visible que par vous, vos données ne sont jamais vendues, vous pouvez supprimer votre compte et vos données, et aucun contact inconnu ne peut joindre la montre." },

  { mots: ["internet", "reseaux", "navigateur", "jeu", "jeux", "youtube", "tiktok", "ecran"],
    reponse: "Non : pas de navigateur, pas de réseaux sociaux, pas de jeux en ligne. La montre sert à rassurer, pas à occuper." },

  { mots: ["install", "configur", "demarrer", "mise en route", "utiliser", "fonctionne", "marche"],
    reponse: "C'est simple : 1) vous installez l'application, 2) vous associez la montre et la mettez au poignet de votre enfant, 3) vous réglez les zones et les contacts. Un guide de démarrage est fourni dans la boîte." },

  { mots: ["commander", "commande", "panier", "payer", "paiement", "acheter", "achat"],
    reponse: "Cliquez sur « Ajouter au panier » sur la montre de votre choix, ouvrez le panier, puis « Commander » et remplissez vos coordonnées. Attention : ce site est une démonstration, aucun paiement n'est réellement effectué." },

  { mots: ["fictif", "faux", "vraie boutique", "reel", "reelle", "demo", "entrainement"],
    reponse: "C'est un site d'entraînement : la boutique est fictive, la commande est simulée et aucun paiement n'est effectué." },

  { mots: ["ia ", "robot", "humain", "vraie personne", "bot", "intelligence"],
    reponse: "Je suis un assistant virtuel automatique : je réponds à partir des informations de ce site, mais je ne suis ni une personne, ni une intelligence artificielle libre. Si ma réponse ne convient pas, reformulez avec d'autres mots." },

  { mots: ["contact", "telephone", "email", "mail", "adresse", "service client", "conseiller"],
    reponse: "Le service client de Kidloc est assuré par cet assistant virtuel, disponible jour et nuit. Posez-moi votre question sur les montres, les prix, le forfait, les retours ou l'application." },

  { mots: ["merci", "super", "parfait", "ok"],
    reponse: "Avec plaisir ! N'hésitez pas si vous avez une autre question." }
];

const suggestionsDepart = [
  "Quelle montre choisir ?",
  "Combien coûte le forfait ?",
  "Quels sont les délais de livraison ?",
  "Y a-t-il une promo ?"
];

const elChat = document.getElementById("chat");
const elChatBouton = document.getElementById("chat-ouvrir");
const elMessages = document.getElementById("chat-messages");
const elSuggestions = document.getElementById("chat-suggestions");
const elFormChat = document.getElementById("chat-form");
const elTexte = document.getElementById("chat-texte");
let chatInitialise = false;

// Met en minuscules et enlève les accents : "Écran" devient "ecran"
function simplifier(texte) {
  return " " + texte.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "") + " ";
}

// Cherche la réponse qui contient le plus de mots-clés de la question
function trouverReponse(question) {
  const phrase = simplifier(question);
  let meilleure = null;
  let meilleurScore = 0;
  connaissances.forEach(function (bloc) {
    let score = 0;
    bloc.mots.forEach(function (mot) {
      if (phrase.indexOf(mot) !== -1) score += mot.length;   // un mot long compte plus
    });
    if (score > 0 && bloc.poids) score += bloc.poids;       // certains blocs sont prioritaires
    if (score > meilleurScore) {
      meilleurScore = score;
      meilleure = bloc;
    }
  });
  return meilleure;
}

function ajouterBulle(texte, type) {
  const bulle = document.createElement("div");
  bulle.className = "bulle " + (type === "moi" ? "bulle-moi" : "bulle-bot");
  bulle.textContent = texte;        // textContent : le texte tapé ne peut pas casser la page
  elMessages.appendChild(bulle);
  elMessages.scrollTop = elMessages.scrollHeight;
}

function afficherSuggestions(liste) {
  elSuggestions.innerHTML = "";
  liste.forEach(function (texte) {
    const bouton = document.createElement("button");
    bouton.type = "button";
    bouton.className = "suggestion";
    bouton.textContent = texte;
    bouton.addEventListener("click", function () { poserQuestion(texte); });
    elSuggestions.appendChild(bouton);
  });
}

function repondre(question) {
  // Petite animation "l'assistant écrit..." avant la réponse
  const ecrit = document.createElement("div");
  ecrit.className = "bulle bulle-bot ecrit";
  ecrit.innerHTML = "<i></i><i></i><i></i>";
  elMessages.appendChild(ecrit);
  elMessages.scrollTop = elMessages.scrollHeight;

  setTimeout(function () {
    ecrit.remove();
    const bloc = trouverReponse(question);
    if (bloc) {
      ajouterBulle(bloc.reponse, "bot");
      if (bloc.action) {
        const bouton = document.createElement("button");
        bouton.className = "bulle-action";
        bouton.textContent = bloc.action.texte;
        bouton.addEventListener("click", function () {
          ajouter(bloc.action.id);          // ajoute la montre au panier
        });
        elMessages.appendChild(bouton);
      }
      afficherSuggestions(["Voir les prix", "Quelle est la différence entre les montres ?", "Comment passer commande ?"]);
    } else {
      ajouterBulle("Je n'ai pas bien compris. Je peux vous renseigner sur les prix, la livraison, le forfait, l'application, la vie privée ou le choix de la montre.", "bot");
      afficherSuggestions(suggestionsDepart);
    }
    elMessages.scrollTop = elMessages.scrollHeight;
  }, 700);
}

function poserQuestion(texte) {
  ajouterBulle(texte, "moi");
  elSuggestions.innerHTML = "";
  repondre(texte);
}

function ouvrirChat() {
  elChat.hidden = false;
  elChatBouton.hidden = true;
  elChatBouton.setAttribute("aria-expanded", "true");
  if (!chatInitialise) {
    chatInitialise = true;
    ajouterBulle("Bonjour ! Je suis l'assistant virtuel de Kidloc. Je réponds à vos questions sur les montres, les prix, la livraison et le forfait. Que voulez-vous savoir ?", "bot");
    afficherSuggestions(suggestionsDepart);
  }
  elTexte.focus();
}

function fermerChat() {
  elChat.hidden = true;
  elChatBouton.hidden = false;
  elChatBouton.setAttribute("aria-expanded", "false");
}

elChatBouton.addEventListener("click", ouvrirChat);
document.getElementById("chat-fermer").addEventListener("click", fermerChat);

elFormChat.addEventListener("submit", function (evenement) {
  evenement.preventDefault();
  const texte = elTexte.value.trim();
  if (texte === "") return;
  elTexte.value = "";
  poserQuestion(texte);
});


// 12) VIDÉOS EN BOUCLE : on les met en pause si le visiteur a demandé de réduire les animations.
document.querySelectorAll("video").forEach(function (video) {
  if (moinsAnim) {
    video.removeAttribute("autoplay");
    video.pause();
  }
});


// 13) GRAND TITRE : on découpe le titre en mots pour les faire monter un par un.
const titreHeros = document.querySelector(".heros h1");
if (titreHeros && !moinsAnim) {
  const mots = titreHeros.textContent.trim().split(" ");
  titreHeros.textContent = "";
  mots.forEach(function (mot, i) {
    const cadre = document.createElement("span");
    cadre.className = "mot";
    const interieur = document.createElement("span");
    interieur.textContent = mot;
    interieur.style.animationDelay = (i * 0.09) + "s";
    cadre.appendChild(interieur);
    titreHeros.appendChild(cadre);
    if (i < mots.length - 1) titreHeros.appendChild(document.createTextNode(" "));
  });
}

// On lance directement l'animation d'arrivée du haut de page.
document.querySelector(".heros").classList.add("entree");

// 14) Le bouton de discussion fait un petit rebond au bout de quelques secondes pour attirer l'oeil.
setTimeout(function () {
  if (!moinsAnim && elChat.hidden) {
    elChatBouton.classList.add("salut");
    setTimeout(function () { elChatBouton.classList.remove("salut"); }, 1000);
  }
}, 8000);


// =========================================================
// 15) LA BARRE DE RECHERCHE
// Elle cherche dans une petite liste (montres et rubriques du site).
// Pour ajouter une page à la recherche : ajoute une ligne { titre, type, cible, mots }.
// =========================================================
const indexRecherche = [
  { titre: "Couleurs des montres", type: "Rubrique", cible: "#montres", mots: "couleur couleurs bracelet corail menthe bleu jaune rose choisir" },
  { titre: "Kidloc Explorer · " + formaterPrix(prixVente(produits.horizon.prix)), type: "Montre", cible: "#montre-horizon", mots: "horizon explorer kidloc explorer kidloc 4g montre 4g sms gps puce localisation messages bleu rose 55" },
  { titre: "Pack Explorer + étui · " + formaterPrix(prixVente(produits.pack.prix)), type: "Pack", cible: "#pack", mots: "pack montre etui offre lot economie 65 99 kidloc explorer protection" },
  { titre: "Black Friday", type: "Promo", cible: "#montres", mots: "black friday promo promotion reduction solde remise 5 offre" },
  { titre: "Forfait mensuel", type: "Prix", cible: "#montres",   mots: "forfait abonnement mensuel sim connexion mois prix" },
  { titre: "Comment ça marche", type: "Rubrique", cible: "#appli", mots: "comment marche application appli carte zone securite historique trajet installer" },
  { titre: "Pourquoi une montre", type: "Rubrique", cible: "#pourquoi", mots: "pourquoi telephone ecran reseaux sociaux vie privee donnees controle" },
    { titre: "Retours sous 14 jours", type: "Question", cible: "#faq", mots: "retour retourner rembourser echange 14 jours" },
  { titre: "Questions fréquentes", type: "Rubrique", cible: "#faq", mots: "questions faq aide age installation fictive boutique" }
];

const formRecherche = document.getElementById("recherche");
const champRecherche = document.getElementById("recherche-texte");
const listeResultats = document.getElementById("resultats");
let positionActive = -1;

function chercher(texte) {
  const mots = simplifier(texte).trim().split(/\s+/).filter(Boolean);
  if (mots.length === 0) return indexRecherche.slice(0, 6);          // champ vide : on propose les montres
  return indexRecherche.filter(function (entree) {
    const base = simplifier(entree.titre + " " + entree.mots);
    return mots.every(function (mot) { return base.indexOf(mot) !== -1; });   // tous les mots doivent être trouvés
  }).slice(0, 6);
}

function afficherResultats() {
  const resultats = chercher(champRecherche.value);
  listeResultats.innerHTML = "";
  positionActive = -1;
  if (resultats.length === 0) {
    const vide = document.createElement("li");
    vide.className = "aucun";
    vide.textContent = "Aucun résultat. Essayez « prix », « livraison » ou « appel ».";
    listeResultats.appendChild(vide);
  }
  resultats.forEach(function (entree) {
    const ligne = document.createElement("li");
    ligne.setAttribute("role", "option");
    const lien = document.createElement("a");
    lien.href = entree.cible;
    const titre = document.createElement("strong");
    titre.textContent = entree.titre;
    const type = document.createElement("small");
    type.textContent = entree.type;
    lien.appendChild(titre);
    lien.appendChild(type);
    lien.addEventListener("click", function () { aller(entree.cible); });
    ligne.appendChild(lien);
    listeResultats.appendChild(ligne);
  });
  listeResultats.hidden = false;
  champRecherche.setAttribute("aria-expanded", "true");
}

function fermerResultats() {
  listeResultats.hidden = true;
  champRecherche.setAttribute("aria-expanded", "false");
}

// Après un clic : on ferme la liste et on fait clignoter l'élément trouvé
function aller(cible) {
  fermerResultats();
  champRecherche.value = "";
  champRecherche.blur();
  const element = document.querySelector(cible);
  if (element && cible.indexOf("produit-") !== -1) {
    element.classList.add("surligne");
    setTimeout(function () { element.classList.remove("surligne"); }, 1800);
  }
}

champRecherche.addEventListener("focus", afficherResultats);
champRecherche.addEventListener("input", afficherResultats);

// Flèches haut/bas, Entrée et Échap au clavier
champRecherche.addEventListener("keydown", function (evenement) {
  const liens = listeResultats.querySelectorAll("a");
  if (evenement.key === "ArrowDown" || evenement.key === "ArrowUp") {
    evenement.preventDefault();
    if (liens.length === 0) return;
    positionActive = (positionActive + (evenement.key === "ArrowDown" ? 1 : -1) + liens.length) % liens.length;
    liens.forEach(function (lien, i) { lien.classList.toggle("actif", i === positionActive); });
  } else if (evenement.key === "Enter") {
    evenement.preventDefault();
    const choisi = liens[positionActive >= 0 ? positionActive : 0];
    if (choisi) {
      choisi.click();
      location.hash = choisi.getAttribute("href");
    }
  } else if (evenement.key === "Escape") {
    fermerResultats();
    champRecherche.blur();
  }
});

formRecherche.addEventListener("submit", function (evenement) { evenement.preventDefault(); });

// Clic en dehors de la barre : on ferme la liste
document.addEventListener("click", function (evenement) {
  if (!formRecherche.contains(evenement.target)) fermerResultats();
});


// =========================================================
// 16) LES FICHES PRODUIT (description, étoiles, avis)
// Quand l'adresse devient "#montre-repere", on cache la page d'accueil et on
// construit la fiche de la montre. Le bouton "Retour" du navigateur fonctionne.
//
// ATTENTION : les avis ci-dessous sont des EXEMPLES écrits pour la démonstration.
// Sur une vraie boutique, on ne montre que les avis de vrais clients.
// =========================================================
const fiches = {
  horizon: {
    nom: "Kidloc Explorer", prix: 54.99, image: "images/photos/bleu-trois-quarts.jpg", secours: "images/photos/bleu-trois-quarts.jpg",
    accroche: "Puce 4G, SMS et GPS : la montre qui garde le lien",
    description: [
      "Kidloc Explorer est une montre simple et complète pour les enfants. Sa puce 4G la garde connectée, et le GPS indique à tout moment où se trouve votre enfant sur la carte de l'application.",
      "Votre enfant peut échanger des SMS avec les contacts que vous avez autorisés, et personne d'autre ne peut le joindre. Elle existe en deux couleurs : bleu et rose."
    ],
    pointsForts: [
      ["Localisation précise", "GPS, Wi-Fi et 4G combinés, avec une mise à jour toutes les 1 à 5 minutes (réglable)."],
      ["Zones de sécurité", "Jusqu'à 5 zones (école, maison, grands-parents…) avec une alerte à l'arrivée et au départ."],
      ["Contacts maîtrisés", "20 contacts autorisés au maximum. Les numéros inconnus sont bloqués."],
      ["Prête pour la récré", "Résistante aux éclaboussures (IP65), bracelet en silicone souple hypoallergénique."],
      ["Autonomie", "Jusqu'à 3 jours, avec une charge d'environ 2 h par câble USB magnétique."]
    ],
    boite: ["1 montre Kidloc Explorer (bleu ou rose)", "1 câble de charge USB magnétique", "Accès à l'application pour les parents (iPhone et Android)"],
    caracteristiques: [["Puce 4G intégrée", "Oui"], ["Localisation GPS en temps réel", "Oui"], ["SMS avec contacts autorisés", "Oui"], ["Application pour les parents", "Incluse"], ["Couleurs", "Bleu, rose"]],
    technique: [
      {"groupe": "Localisation", "lignes": [["Positionnement", "GPS, Wi-Fi et 4G"], ["Localisation en temps réel", "Oui"], ["Fréquence de mise à jour", "Toutes les 1 à 5 minutes (réglable)"], ["Historique des trajets", "30 jours"], ["Zones de sécurité", "5 zones avec alertes arrivée / départ"]]},
      {"groupe": "Communication", "lignes": [["Puce 4G", "Oui"], ["Réseau", "4G (LTE), carte SIM (forfait mensuel en option)"], ["SMS", "Oui, avec les contacts autorisés"], ["Contacts autorisés", "20 maximum"], ["Contacts inconnus", "Bloqués"], ["Wi-Fi", "Oui"], ["Bluetooth", "5.0"]]},
      {"groupe": "Écran", "lignes": [["Taille", "1,4 pouce"], ["Type", "Tactile couleur"], ["Luminosité", "Réglable"], ["Verre", "Protection anti-rayures"]]},
      {"groupe": "Batterie", "lignes": [["Capacité", "500 mAh"], ["Autonomie", "Jusqu'à 3 jours"], ["Charge", "Câble USB magnétique (fourni)"], ["Temps de charge", "Environ 2 h"]]},
      {"groupe": "Construction", "lignes": [["Résistance à l'eau", "Éclaboussures (IP65)"], ["Boîtier", "Plastique renforcé"], ["Bracelet", "Silicone souple, hypoallergénique"], ["Dimensions", "42 × 36 × 13 mm"], ["Poids", "42 g"], ["Couleurs", "Bleu, rose"]]},
      {"groupe": "Application pour les parents", "lignes": [["Compatibilité", "iPhone (iOS) et Android"], ["Fonctions", "Carte en direct, zones de sécurité, historique, SMS, réglage des contacts"], ["Comptes parents", "Plusieurs parents peuvent suivre la montre"], ["Mises à jour", "Gratuites"]]},
      {"groupe": "Sécurité et données", "lignes": [["Position de l'enfant", "Visible uniquement par les parents autorisés"], ["Chiffrement", "Données chiffrées pendant le transfert"], ["Revente des données", "Jamais"], ["Suppression", "Sur simple demande"]]},
      {"groupe": "Garantie et service", "lignes": [["Garantie", "3 mois : réparation ou remplacement"], ["Retours", "14 jours après réception"], ["Service client", "Assistant virtuel 24 h/24"]]}
    ],
    avis: [
      { nom: "Laura", note: 5, titre: "Simple et rassurante", texte: "Je vois où est mon fils sur la carte et on s'écrit des petits SMS. C'est exactement ce qu'il nous fallait." },
      { nom: "Karim", note: 4, titre: "Bon rapport qualité-prix", texte: "La 4G fonctionne bien et la montre est facile à régler. La version bleue est très jolie." },
      { nom: "Élodie", note: 5, titre: "Ma fille adore la rose", texte: "Elle la porte tous les jours. Je reçois sa position quand elle sort de l'école." },
      { nom: "Pierre", note: 3, titre: "Correct", texte: "Elle fait ce qui est annoncé. J'aurais aimé une autonomie un peu plus longue." },
      { nom: "Chloé", note: 5, titre: "Top", texte: "Facile à utiliser, même pour moi." }
    ]
  },
};

const elFiche = document.getElementById("fiche");
const elPrincipal = document.getElementById("haut");
const titreInitial = document.title;

// Protège le texte tapé par les visiteurs avant de l'afficher dans la page
function echapper(texte) {
  return String(texte).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
function nombreFr(n) {
  return n.toLocaleString("fr-FR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}
// Les 5 étoiles se colorent selon la note (voir la classe .etoiles dans style.css)
function etoiles(note) {
  return '<span class="etoiles" style="--note:' + note + '" role="img" aria-label="Note de ' + nombreFr(note) + ' sur 5">★★★★★</span>';
}

// Les avis laissés par les visiteurs sont gardés dans leur navigateur.
function lireAvisClients(cle) {
  try { return JSON.parse(localStorage.getItem("avis-kidloc-" + cle)) || []; } catch (erreur) { return []; }
}
function sauverAvisClients(cle, liste) {
  try { localStorage.setItem("avis-kidloc-" + cle, JSON.stringify(liste)); } catch (erreur) {}
}
function statsAvis(cle) {
  const exemples = fiches[cle].avis.map(function (a) { return Object.assign({ exemple: true }, a); });
  const clients = lireAvisClients(cle).map(function (a) { return Object.assign({ exemple: false }, a); });
  const avis = exemples.concat(clients);
  const somme = avis.reduce(function (total, a) { return total + a.note; }, 0);
  return { avis: avis, total: avis.length, moyenne: avis.length ? somme / avis.length : 0, clients: clients.length };
}

// Étoiles et nombre d'avis sous chaque montre de la page d'accueil
function majNotesCartes() {
  document.querySelectorAll("[data-note]").forEach(function (zone) {
    const s = statsAvis(zone.dataset.note);
    zone.innerHTML = etoiles(s.moyenne) + "<span>" + nombreFr(s.moyenne) + " · " + s.total +
      (s.clients === 0 ? " avis d'exemple" : " avis") + "</span>";
  });
}


// ============================================================
// FICHES PRODUIT DES ACCESSOIRES (bracelets et coques) : adresses #accessoire-bracelet et #accessoire-coque
// ============================================================

// Chiffres d'EXEMPLE pour la démonstration (ventes et date de mise en vente).
// Sur une vraie boutique, ils doivent venir de vraies statistiques : ne jamais afficher de faux chiffres.
const infosProduits = {
  horizon: { ventes: 710,  depuis: "septembre 2025" },
  coque:   { ventes: 1380, depuis: "juin 2025" },
  film:    { ventes: 2420, depuis: "mars 2025" },
  etui:    { ventes: 410,  depuis: "novembre 2025" },
};
function htmlInfosProduit(cle) {
  const i = infosProduits[cle];
  if (!i) return "";                          // produit récent : aucun chiffre de ventes affiché
  return '<p class="fiche-infos"><span><strong>' + i.ventes.toLocaleString("fr-FR") + '</strong> vendus</span>' +
         '<span>Mis en vente en <strong>' + i.depuis + '</strong></span>' +
         '<em>Chiffres d\'exemple</em></p>';
}

const couleursAccessoires = [
  { cle: "corail", nom: "Corail",       hex: "#ee7a5c" },
  { cle: "menthe", nom: "Menthe",       hex: "#7fd0b3" },
  { cle: "bleu",   nom: "Bleu ciel",    hex: "#6aa9e9" },
  { cle: "jaune",  nom: "Jaune soleil", hex: "#f4c542" },
  { cle: "rose",   nom: "Rose",         hex: "#f19ac0" },
  { cle: "nuit",   nom: "Bleu nuit",    hex: "#2c4262" }
];

const fichesAccessoires = {
  film: {
    unique: true, titre: "Verre trempé (lot de 3)", pluriel: "Verre trempé", prix: 7,
    accroche: "Trois verres trempés pour protéger l'écran des chocs et des rayures.",
    description: ["Le film se colle sur l'écran en quelques secondes et protège des rayures du quotidien.", "Le lot contient trois films : un à poser, deux de rechange."],
    caracteristiques: [["Contenu", "3 verres trempés (exemple)"], ["Matière", "Verre trempé (exemple)"], ["Pose", "Autocollant, sans bulles"], ["Compatibilité", "Montres Kidloc (exemple)"]],
    avis: [
      { nom: "Marion", note: 5, titre: "Trois, c'est malin", texte: "Le premier a déjà pris des rayures à la place de l'écran. J'ai pu le remplacer." },
      { nom: "Yanis", note: 4, titre: "Facile à poser", texte: "Je n'ai eu aucune bulle en suivant le tuto." },
      { nom: "Claire", note: 4, titre: "Bon rapport qualité-prix", texte: "Pour 7 €, on est tranquille pendant des mois." }
    ],
    garanties: ["Garantie de 3 mois", "Retours sous 14 jours", "3 verres par lot"]
  },
  etui: {
    unique: true, titre: "Étui de protection", pluriel: "Étui de protection", prix: 12,
    images: [
      { src: "images/photos/etui-noir.jpg", alt: "Écrin noir rigide avec coussin, ouvert et fermé", legende: "Écrin noir" },
      { src: "images/photos/etui-gamme.jpg", alt: "Écrins rigides en plusieurs coloris : orange, rouge, noir et vert", legende: "Plusieurs coloris" },
      { src: "images/photos/etui-studio.jpg", alt: "Étui de protection Kidloc bleu nuit avec fermeture éclair", legende: "L'étui" },
      { src: "images/photos/etui-contenu.jpg", alt: "L'étui Kidloc avec la montre qui dépasse", legende: "Tout se range dedans" },
      { src: "images/photos/etui-details.jpg", alt: "Étui Kidloc : fermeture éclair, tissu rembourré, pour le cartable et le voyage", legende: "Protégée partout" }
    ],
    accroche: "Pour la protéger dans le sac, en voyage ou à la maison.",
    description: ["L'étui à fermeture éclair protège la montre dans le cartable, en voyage ou en colonie.", "Il est assez grand pour la montre, le bracelet de rechange et le câble."],
    caracteristiques: [["Matière", "Tissu rembourré (exemple)"], ["Fermeture", "Fermeture éclair"], ["Rangement", "Montre, bracelet et câble"], ["Couleur", "Bleu nuit"]],
    avis: [
      { nom: "Samira", note: 5, titre: "Parfait pour les vacances", texte: "Tout tient dedans : montre, câble, bracelet de rechange." },
      { nom: "Louis", note: 4, titre: "Solide", texte: "Il a survécu à un été de camp scout." },
      { nom: "Élise", note: 4, titre: "Pratique", texte: "Un peu petit pour deux montres, mais c'est fait pour une." }
    ],
    garanties: ["Garantie de 3 mois", "Retours sous 14 jours", "Fermeture éclair"]
  },
  coque: {
    titre: "Coque de protection", prix: 9, pluriel: "Coques de protection",
    accroche: "Pour les chutes, les jeux et les cours de récré : l'écran reste protégé.",
    description: [
      "La coque entoure la montre d'un cadre souple qui absorbe les chocs. L'écran et le bouton restent accessibles.",
      "Elle se pose et se retire facilement, et elle existe en six couleurs."
    ],
    caracteristiques: [["Matière", "TPU souple (exemple)"], ["Protection", "Chocs et rayures"], ["Ouvertures", "Écran et bouton"], ["Compatibilité", "Montres Kidloc (exemple)"], ["Couleurs", "6 au choix"]],
    avis: [
      { nom: "Sophie", note: 5, titre: "La montre a survécu à la récré", texte: "Une chute sur le bitume le premier jour : l'écran n'a rien. La coque a servi à quelque chose." },
      { nom: "Karim", note: 4, titre: "Bien ajustée", texte: "Elle se pose facilement et l'écran reste bien accessible. Un peu épaisse, mais c'est le principe." },
      { nom: "Léa", note: 5, titre: "Assortie au bracelet", texte: "J'ai pris la même couleur que le bracelet, ça fait très bien. Mon fils adore." },
      { nom: "Thomas", note: 3, titre: "Correcte", texte: "Elle protège bien mais s'est un peu salie au bout d'un mois. Un coup d'éponge et c'est reparti." }
    ],
    garanties: ["Garantie de 3 mois", "Retours sous 14 jours", "Se pose et se retire facilement"]
  }
};

fiches.horizon.prix = prixReglage("horizon", fiches.horizon.prix);
fichesAccessoires.film.prix = prixReglage("film", fichesAccessoires.film.prix);
fichesAccessoires.etui.prix = prixReglage("etui", fichesAccessoires.etui.prix);
remplacerImages(fiches);
remplacerImages(fichesAccessoires);

// ============================================================
// GALERIE D'IMAGES des fiches produit : on fait défiler les images (souris, doigt, flèches ou points)
// ============================================================
function htmlGalerie(images) {
  // images : liste de { src, alt, secours? }
  return '<div class="galerie">' +
    '<div class="galerie-piste" tabindex="0" aria-label="Photos du produit, faites défiler">' +
      images.map(function (im, i) {
        return '<div class="galerie-slide">' + (im.legende ? '<span class="galerie-legende">' + im.legende + "</span>" : "") + '<img src="' + im.src + '" alt="' + im.alt + '"' + (im.secours ? ' data-secours="' + im.secours + '"' : "") + (i === 0 ? ' id="galerie-premiere"' : ' loading="lazy"') + "></div>";
      }).join("") +
    "</div>" +
    '<button type="button" class="galerie-zoom" aria-label="Agrandir la photo"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.500" cy="10.500" r="6.500"/><path d="M15.500 15.500L21 21M10.500 7.500v6M7.500 10.500h6"/></svg></button>' +
    '<button type="button" class="galerie-fleche galerie-prec" aria-label="Image précédente">‹</button>' +
    '<button type="button" class="galerie-fleche galerie-suiv" aria-label="Image suivante">›</button>' +
    '<div class="galerie-points">' + images.map(function (im, i) { return '<button type="button" class="galerie-point" aria-label="Image ' + (i + 1) + '"></button>'; }).join("") + "</div>" +
  "</div>";
}

function activerGalerie(racine) {
  const piste = racine.querySelector(".galerie-piste");
  if (!piste) return null;
  const points = racine.querySelectorAll(".galerie-point");
  const slides = piste.children;
  function index() { return Math.round(piste.scrollLeft / piste.clientWidth); }
  function aller(i) {
    const n = Math.max(0, Math.min(slides.length - 1, i));
    piste.scrollTo({ left: n * piste.clientWidth, behavior: moinsAnim ? "auto" : "smooth" });
  }
  function maj() {
    const i = index();
    points.forEach(function (p, k) { p.classList.toggle("actif", k === i); });
    racine.querySelector(".galerie-prec").disabled = i === 0;
    racine.querySelector(".galerie-suiv").disabled = i === slides.length - 1;
  }
  piste.addEventListener("scroll", maj, { passive: true });
  racine.querySelector(".galerie-prec").addEventListener("click", function () { aller(index() - 1); });
  racine.querySelector(".galerie-suiv").addEventListener("click", function () { aller(index() + 1); });
  points.forEach(function (p, k) { p.addEventListener("click", function () { aller(k); }); });
  // Image de secours si une photo manque
  racine.querySelectorAll("img[data-secours]").forEach(function (image) {
    image.addEventListener("error", function () {
      if (image.src.indexOf(image.dataset.secours) === -1) image.src = image.dataset.secours;
    });
  });
  maj();
  return { aller: aller };
}

function rendreFicheAccessoire(type) {
  const f = fichesAccessoires[type];
  const estMontreAdulte = type === "adulte";
  const autreType = type === "film" ? "etui" : (type === "etui" ? "film" : "etui");
  const autre = fichesAccessoires[autreType];
  const unique = !!f.unique;
  const pastilles = couleursAccessoires.map(function (c, i) {
    return '<label class="pastille-couleur"><input type="radio" name="acc-couleur" value="' + c.cle + '"' + (i === 0 ? " checked" : "") + '>' +
           '<span style="background:' + c.hex + '"></span><em>' + c.nom + "</em></label>";
  }).join("");
  const lignes = f.caracteristiques.map(function (l) { return '<tr><th scope="row">' + l[0] + "</th><td>" + l[1] + "</td></tr>"; }).join("");
  const avisListe = f.avis || [];
  const moyenneAcc = avisListe.length ? Math.round(avisListe.reduce(function (t, a) { return t + a.note; }, 0) / avisListe.length * 10) / 10 : 0;
  const avisAcc = avisListe.map(function (a) {
    return '<article class="avis"><div class="avis-entete">' + etoiles(a.note) + "<strong>" + echapper(a.nom) + '</strong><span class="etiquette-avis">Avis d\'exemple</span></div>' +
           "<h3>" + echapper(a.titre) + "</h3><p>" + echapper(a.texte) + "</p></article>";
  }).join("");

  elFiche.innerHTML =
    '<div class="conteneur">' +
      (estMontreAdulte ? '<a class="fiche-retour" href="#montres-adulte">← Retour aux montres</a>' : '<a class="fiche-retour" href="#accessoires">← Retour aux accessoires</a>') +
      '<div class="fiche-haut">' +
        '<div class="fiche-photo">' + (f.images ? htmlGalerie(f.images) : unique ? '<img id="acc-photo" src="images/' + type + '.svg" alt="' + f.titre + '">' : htmlGalerie(couleursAccessoires.map(function (c) { return { src: "images/" + type + "-" + c.cle + ".svg", alt: f.titre + " " + c.nom }; }))) + '</div>' +
        "<div>" +
          '<h1 class="fiche-titre" id="acc-titre">' + f.titre + (unique ? "" : " Corail") + "</h1>" +
          '<p class="fiche-accroche">' + f.accroche + "</p>" +
          (avisListe.length ? '<div class="fiche-note">' + etoiles(moyenneAcc) + "<strong>" + nombreFr(moyenneAcc) + '</strong> <a href="#" class="lien-avis">' + avisListe.length + " avis d'exemple</a></div>" : "") +
          htmlInfosProduit(type) +
          '<p class="fiche-prix">' + htmlPrix(f.prix) + "</p>" +
          (unique ? "" : '<fieldset class="offres"><legend>Couleur : <strong id="acc-couleur-nom">Corail</strong></legend><div class="pastilles-couleur">' + pastilles + "</div></fieldset>") +
          '<button class="btn btn-principal btn-large" id="acc-ajouter">Ajouter au panier</button>' +
          '<ul class="fiche-garanties">' + f.garanties.map(function (g) { return "<li>" + g + "</li>"; }).join("") + "</ul>" +
        "</div>" +
      "</div>" +
      '<div class="fiche-bloc fiche-colonnes">' +
        '<div class="fiche-texte"><h2>Description</h2>' + f.description.map(function (p) { return "<p>" + p + "</p>"; }).join("") + "</div>" +
        '<div><h2>Caractéristiques</h2><table class="fiche-table"><tbody>' + lignes + "</tbody></table>" +
        '<p class="petit">Valeurs d\'exemple : à remplacer par les données du vrai produit.</p></div>' +
      "</div>" +
      (avisListe.length ? '<div class="fiche-bloc" id="avis"><h2>Avis et notes</h2>' +
        '<p class="avis-info">Ces avis sont des <strong>exemples écrits pour la démonstration</strong>. Sur une vraie boutique, seuls les avis de vrais clients doivent être affichés.</p>' +
        '<div class="avis-liste">' + avisAcc + "</div></div>" : "") +
      '<div class="fiche-bloc"><h2>' + (estMontreAdulte ? "Pour votre enfant" : "À associer") + '</h2><div class="fiche-autres">' +
        (estMontreAdulte ? "" : '<a class="fiche-autre" href="#accessoire-' + autreType + '"><strong>' + autre.pluriel + "</strong><span>" + formaterPrix(autre.prix) + " · " + autre.accroche + "</span></a>") +
        '<a class="fiche-autre" href="#montres"><strong>La montre Kidloc Explorer</strong><span>Kidloc Explorer · 54,99 € · SMS, GPS et puce 4G</span></a>' +
      "</div></div>" +
    "</div>";

  const lienAvis = elFiche.querySelector(".lien-avis");
  if (lienAvis) lienAvis.addEventListener("click", function (e) {
    e.preventDefault();
    document.getElementById("avis").scrollIntoView({ behavior: "smooth" });
  });
  const galerieAcc = (unique && !f.images) ? null : activerGalerie(elFiche);
  elFiche.querySelectorAll('input[name="acc-couleur"]').forEach(function (radio, rang) {
    radio.addEventListener("change", function () {
      const c = couleursAccessoires.filter(function (x) { return x.cle === radio.value; })[0];
      if (galerieAcc) galerieAcc.aller(rang);
      document.getElementById("acc-titre").textContent = f.titre + " " + c.nom;
      document.getElementById("acc-couleur-nom").textContent = c.nom;
    });
  });
  document.getElementById("acc-ajouter").addEventListener("click", function () {
    const choix = elFiche.querySelector('input[name="acc-couleur"]:checked');
    ajouter(unique ? type : type + "-" + choix.value);
  });
}

// Petite icône SVG (utilisée dans les blocs de confiance des fiches)
function iconeSvg(d) {
  return '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + "</svg>";
}
const ICONES = {
  carte: '<rect x="3" y="6" width="18" height="13" rx="2.5"/><path d="M3 10h18M7 15h4"/>',
  bouclier: '<path d="M12 3l7 3v5c0 4.5-3 8.2-7 10-4-1.8-7-5.5-7-10V6z"/><path d="M9 12l2 2 4-4"/>',
  retour: '<path d="M4 12a8 8 0 1 0 3-6.2"/><path d="M4 4v4h4"/>',
  aide: '<path d="M4 14v-2a8 8 0 0 1 16 0v2"/><rect x="3" y="14" width="4" height="6" rx="1.5"/><rect x="17" y="14" width="4" height="6" rx="1.5"/>',
  boite: '<path d="M3 7l9-4 9 4-9 4z"/><path d="M3 7v10l9 4 9-4V7M12 11v10"/>',
  cadenas: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'
};

function rendreFiche(cle) {
  const f = fiches[cle];
  const s = statsAvis(cle);

  const barres = [5, 4, 3, 2, 1].map(function (n) {
    const nb = s.avis.filter(function (a) { return a.note === n; }).length;
    const pct = s.total ? (nb / s.total) * 100 : 0;
    return '<div class="avis-barre"><span>' + n + ' ★</span><i><b style="width:' + pct + '%"></b></i><span>' + nb + "</span></div>";
  }).join("");

  const avisHtml = s.avis.map(function (a) {
    return '<article class="avis"><div class="avis-entete">' + etoiles(a.note) +
      "<strong>" + echapper(a.nom) + "</strong>" +
      '<span class="etiquette-avis' + (a.exemple ? "" : " vous") + '">' + (a.exemple ? "Avis d'exemple" : "Votre avis") + "</span></div>" +
      "<h3>" + echapper(a.titre) + "</h3><p>" + echapper(a.texte) + "</p></article>";
  }).join("");

  const caracteristiques = f.caracteristiques.map(function (ligne) {
    return "<tr><th scope=\"row\">" + ligne[0] + "</th><td>" + ligne[1] + "</td></tr>";
  }).join("");

  const technique = f.technique.map(function (g) {
    return '<div class="technique-groupe"><h3>' + g.groupe + '</h3><table class="fiche-table"><tbody>' +
      g.lignes.map(function (l) { return "<tr><th scope=\"row\">" + l[0] + "</th><td>" + l[1] + "</td></tr>"; }).join("") +
      "</tbody></table></div>";
  }).join("");

  const autres = Object.keys(fiches).filter(function (autre) { return autre !== cle; }).map(function (autre) {
    return '<a class="fiche-autre" href="#montre-' + autre + '"><strong>' + fiches[autre].nom + "</strong><span>" + formaterPrix(prixVente(fiches[autre].prix)) + " · " + fiches[autre].accroche + "</span></a>";
  }).join("");

  elFiche.innerHTML =
    '<div class="conteneur">' +
      '<a class="fiche-retour" href="#montres">← Retour aux montres</a>' +
      '<div class="fiche-haut">' +
        '<div class="fiche-photo"><span class="badge-promo" data-promo="' + f.prix + '"></span>' + htmlGalerie(diapositivesFiche(f.nom, "bleu")) + '</div>' +
        "<div>" +
          '<h1 class="fiche-titre">' + f.nom + "</h1>" +
          '<p class="fiche-accroche">' + f.accroche + "</p>" +
          '<div class="fiche-note">' + etoiles(s.moyenne) + "<strong>" + nombreFr(s.moyenne) + '</strong> <a href="#" class="lien-avis">' + s.total + (s.clients === 0 ? " avis d'exemple" : " avis") + "</a></div>" +
          htmlInfosProduit(cle) +
          '<p class="fiche-prix">' + htmlPrix(f.prix) + "</p>" +
          '<fieldset class="offres"><legend>Couleur : <strong id="fiche-couleur-nom">Bleu</strong></legend><div class="pastilles-couleur">' + htmlPastillesMontre(cle, "fiche-") + "</div></fieldset>" +
          '<div class="grave-champ"><label for="grave-fiche">Personnaliser : prénom gravé au dos <small>(facultatif, gratuit, 10 lettres max.)</small></label><input type="text" id="grave-fiche" maxlength="10" placeholder="Ex. : Léo" autocomplete="off"></div>' +
          '<fieldset class="offres"><legend>Votre formule</legend>' +
            '<label class="offre"><input type="radio" name="fiche-offre" value="" checked><span>Montre seule<small>' + formaterPrix(prixVente(f.prix)) + "</small></span></label>" +
            '<label class="offre"><input type="radio" name="fiche-offre" value="-abo"><span>Montre + forfait mensuel<small>' + formaterPrix(prixVente(f.prix)) + " puis " + prixForfaitTexte + " / mois</small></span></label>" +
          "</fieldset>" +
          '<button class="btn btn-principal btn-large" id="fiche-ajouter">Ajouter au panier</button>' +
          '<p class="fiche-liens"><a href="#" class="lien-technique">Voir la fiche technique</a></p>' + '<ul class="fiche-garanties"><li>Garantie de 3 mois</li><li>Retours sous 14 jours</li><li>Application pour les parents incluse</li></ul>' +
          '<ul class="fiche-confiance">' +
            "<li>" + iconeSvg(ICONES.carte) + "<span>Paiement sécurisé</span></li>" +
            "<li>" + iconeSvg(ICONES.bouclier) + "<span>Garantie 3 mois</span></li>" +
            "<li>" + iconeSvg(ICONES.retour) + "<span>Retours 14 jours</span></li>" +
            "<li>" + iconeSvg(ICONES.aide) + "<span>Aide 24 h/24</span></li>" +
          "</ul>" +
        "</div>" +
      "</div>" +

      '<div class="fiche-bloc fiche-colonnes">' +
        '<div class="fiche-texte"><h2>Description</h2>' + f.description.map(function (p) { return "<p>" + p + "</p>"; }).join("") + "</div>" +
        "<div><h2>Caractéristiques</h2><table class=\"fiche-table\"><tbody>" + caracteristiques + "</tbody></table></div>" +
      "</div>" +

      (f.pointsForts ? '<div class="fiche-bloc fiche-colonnes fiche-details">' +
        '<div><h2>Les points forts</h2><dl class="points-forts">' + f.pointsForts.map(function (l) { return "<div><dt>" + l[0] + "</dt><dd>" + l[1] + "</dd></div>"; }).join("") + "</dl></div>" +
        '<div><h2>Dans la boîte</h2><ul class="dans-la-boite">' + f.boite.map(function (l) { return "<li>" + l + "</li>"; }).join("") + "</ul>" +
        '<p class="petit">Valeurs indicatives pour la démonstration : elles seront remplacées par les données exactes du fabricant.</p></div>' +
      "</div>" : "") +

      '<div class="fiche-bloc" id="technique"><h2>Fiche technique</h2>' +
        '<p class="avis-info">Valeurs <strong>indicatives pour la démonstration</strong>. Sur une vraie boutique, elles doivent être remplacées par les données exactes du fabricant.</p>' +
        '<div class="technique-grille">' + technique + "</div></div>" +

      '<div class="fiche-bloc fiche-promesses"><h2>Acheter en confiance</h2><div class="promesses-grille">' +
        '<div class="promesse">' + iconeSvg(ICONES.boite) + "<h3>Dans la boîte</h3><p>La montre, son câble de charge, un guide de démarrage et une notice de sécurité.</p></div>" +
        '<div class="promesse">' + iconeSvg(ICONES.bouclier) + "<h3>Garantie de 3 mois</h3><p>Une montre défectueuse est réparée ou remplacée, sans discussion.</p></div>" +
        '<div class="promesse">' + iconeSvg(ICONES.retour) + "<h3>Retours sous 14 jours</h3><p>Vous changez d'avis ? Vous nous renvoyez la montre et vous êtes remboursé.</p></div>" +
        '<div class="promesse">' + iconeSvg(ICONES.cadenas) + "<h3>Données protégées</h3><p>La position de votre enfant n'est visible que par vous. Jamais revendue.</p></div>" +
        '<div class="promesse">' + iconeSvg(ICONES.carte) + "<h3>Paiement sécurisé</h3><p>Vos coordonnées bancaires sont chiffrées et ne sont pas conservées par la boutique.</p></div>" +
        '<div class="promesse">' + iconeSvg(ICONES.aide) + '<h3>Une aide à tout moment</h3><p>Notre assistant répond 24 h/24. <a href="#" class="lien-chat">Lui poser une question</a></p></div>' +
      "</div>" +
      '<p class="avis-info">Engagements donnés à titre d\'exemple : à confirmer et à publier dans les conditions de vente de la vraie boutique.</p></div>' +

      '<div class="fiche-bloc"><h2>Questions sur cette montre</h2><div class="faq-fiche">' +
        "<details><summary>Quel téléphone faut-il pour l'application ?</summary><p>L'application fonctionne sur iPhone et sur Android. Seuls les parents l'utilisent : l'enfant n'a pas besoin de téléphone.</p></details>" +
        "<details><summary>Faut-il une carte SIM ?</summary><p>Oui, la montre utilise la 4G. Vous pouvez ajouter notre forfait mensuel à la commande, ou utiliser votre propre carte SIM compatible.</p></details>" +
        "<details><summary>Qui peut écrire à mon enfant ?</summary><p>Uniquement les contacts que vous avez autorisés dans l'application. Les numéros inconnus sont bloqués.</p></details>" +
        "<details><summary>Que se passe-t-il si la montre est défectueuse ?</summary><p>Elle est réparée ou remplacée pendant les 3 mois de garantie.</p></details>" +
        "<details><summary>Puis-je retourner la montre ?</summary><p>Oui, pendant 14 jours après réception.</p></details>" +
      "</div></div>" +

      '<div class="fiche-bloc" id="avis">' +
        "<h2>Avis et notes</h2>" +
        '<div class="avis-resume"><div><div class="avis-moyenne">' + nombreFr(s.moyenne) + "<small> / 5</small></div>" + etoiles(s.moyenne) +
          '<p class="petit">' + s.total + " avis</p></div>" +
          '<div class="avis-barres">' + barres + "</div></div>" +
        '<p class="avis-info">Ces avis sont des <strong>exemples écrits pour la démonstration</strong>. Sur une vraie boutique, seuls les avis de vrais clients doivent être affichés. Les avis que vous ajoutez ci-dessous restent dans votre navigateur.</p>' +
        '<div class="avis-liste">' + avisHtml + "</div>" +
        '<form class="avis-form" id="avis-form">' +
          "<h3>Donner mon avis</h3>" +
          '<label for="avis-nom">Votre prénom</label><input type="text" id="avis-nom" maxlength="30" required>' +
          '<label for="avis-note">Votre note</label><select id="avis-note"><option value="5">5 étoiles</option><option value="4">4 étoiles</option><option value="3">3 étoiles</option><option value="2">2 étoiles</option><option value="1">1 étoile</option></select>' +
          '<label for="avis-titre">Titre</label><input type="text" id="avis-titre" maxlength="60" required>' +
          '<label for="avis-texte">Votre avis</label><textarea id="avis-texte" maxlength="400" required></textarea>' +
          '<button type="submit" class="btn btn-principal">Publier mon avis</button>' +
        "</form>" +
      "</div>" +

      (autres ? '<div class="fiche-bloc"><h2>Les autres montres</h2><div class="fiche-autres">' + autres + "</div></div>" : "") +
    "</div>";

  majPrixPage();
  activerGalerie(elFiche);

  // Image de secours si la photo manque
  elFiche.querySelectorAll("img[data-secours]").forEach(function (image) {
    image.addEventListener("error", function () {
      if (image.src.indexOf(image.dataset.secours) === -1) image.src = image.dataset.secours;
    });
    if (image.complete && image.naturalWidth === 0) image.src = image.dataset.secours;
  });

  // Le lien "N avis" fait défiler jusqu'aux avis, sans changer de page
  elFiche.querySelector(".lien-avis").addEventListener("click", function (evenement) {
    evenement.preventDefault();
    document.getElementById("avis").scrollIntoView({ behavior: "smooth" });
  });

  elFiche.querySelector(".lien-technique").addEventListener("click", function (evenement) {
    evenement.preventDefault();
    document.getElementById("technique").scrollIntoView({ behavior: "smooth" });
  });

  // Bouton "Ajouter au panier" : on regarde quelle formule est cochée
  document.getElementById("fiche-ajouter").addEventListener("click", function () {
    const choix = elFiche.querySelector('input[name="fiche-offre"]:checked');
    const couleur = elFiche.querySelector('input[name="fiche-couleur-' + cle + '"]:checked');
    const champGrave = document.getElementById("grave-fiche");
    const grave = champGrave ? nettoyerTexte(champGrave.value) : "";
    ajouter(cle + (choix ? choix.value : "") + (couleur && couleur.value ? "@" + couleur.value : "") + (grave ? "~" + encodeURIComponent(grave) : ""));
  });
  // Changement de couleur : on remplace TOUTE la galerie par les photos de la couleur choisie
  elFiche.querySelectorAll('input[name="fiche-couleur-' + cle + '"]').forEach(function (radio) {
    radio.addEventListener("change", function () {
      document.getElementById("fiche-couleur-nom").textContent = nomCouleur(radio.value);
      const zone = elFiche.querySelector(".fiche-photo");
      zone.querySelector(".galerie").outerHTML = htmlGalerie(diapositivesFiche(f.nom, radio.value));
      activerGalerie(zone);
    });
  });

  // Formulaire d'avis
  document.getElementById("avis-form").addEventListener("submit", function (evenement) {
    evenement.preventDefault();
    const liste = lireAvisClients(cle);
    liste.push({
      nom: document.getElementById("avis-nom").value.trim(),
      note: Number(document.getElementById("avis-note").value),
      titre: document.getElementById("avis-titre").value.trim(),
      texte: document.getElementById("avis-texte").value.trim()
    });
    sauverAvisClients(cle, liste);
    rendreFiche(cle);
    document.getElementById("avis").scrollIntoView();
  });
}

// Le "routeur" : selon l'adresse (#montre-lien, #montres...), on affiche la fiche ou la page d'accueil.
function afficherVue() {
  const accessoire = /^#accessoire-(film|etui)$/.exec(location.hash);
  if (accessoire) {
    rendreFicheAccessoire(accessoire[1]);
    elPrincipal.hidden = true;
    elFiche.hidden = false;
    document.title = fichesAccessoires[accessoire[1]].titre + " — Kidloc";
    window.scrollTo({ top: 0, behavior: "instant" });
    return;
  }
  const trouve = /^#montre-([a-z]+)$/.exec(location.hash);
  if (trouve && fiches[trouve[1]]) {
    rendreFiche(trouve[1]);
    elPrincipal.hidden = true;
    elFiche.hidden = false;
    document.title = fiches[trouve[1]].nom + " — Montre GPS pour enfant";
    window.scrollTo({ top: 0, behavior: "instant" });
    return;
  }
  const etaitFiche = !elFiche.hidden;
  elFiche.hidden = true;
  elPrincipal.hidden = false;
  document.title = titreInitial;
  majNotesCartes();
  if (etaitFiche) {
    let cible = null;
    try { cible = location.hash.length > 1 ? document.querySelector(location.hash) : null; } catch (erreur) {}
    (cible || elPrincipal).scrollIntoView();
  }
}
window.addEventListener("hashchange", afficherVue);
afficherVue();


// =========================================================
// 17) BLACK FRIDAY : prix barrés, pastilles "-5 %" et compte à rebours
// =========================================================
function majPrixPage() {
  // Prix des cartes, tuiles, tableau (data-prix="30" = prix normal en euros)
  document.querySelectorAll("[data-prix]").forEach(function (zone) {
    zone.innerHTML = htmlPrix(Number(zone.dataset.prix));
  });
  document.querySelectorAll("[data-prix-texte]").forEach(function (zone) {
    zone.textContent = formaterPrix(prixVente(Number(zone.dataset.prixTexte)));
  });
  // Pastille "-5 %" sur les photos
  document.querySelectorAll("[data-promo]").forEach(function (zone) {
    zone.textContent = "−" + Math.round(PROMO.taux * 100) + " %";
    zone.hidden = !enPromo(Number(zone.dataset.promo));
  });
  // "Dès 24 €" dans le haut de page
  const depuis = document.getElementById("depuis");
  if (depuis) depuis.textContent = formaterPrix(prixVente(produits.horizon.prix));
  const mention = document.getElementById("mention-promo");
  if (mention) mention.hidden = !PROMO.actif;
  document.getElementById("bf").hidden = !PROMO.actif;
  document.getElementById("bf-texte").textContent = "−" + Math.round(PROMO.taux * 100) + " % sur les montres à partir de " + PROMO.minimum + " €";
}

function zero(n) { return n < 10 ? "0" + n : String(n); }

function majCompteARebours() {
  const restant = PROMO.fin - Date.now();
  if (restant <= 0) {
    if (PROMO.actif) {                 // l'offre vient de se terminer : on remet les prix normaux
      PROMO.actif = false;
      majPrixPage();
      afficherPanier();
      afficherVue();
    }
    return;
  }
  const s = Math.floor(restant / 1000);
  const jours = Math.floor(s / 86400);
  const heures = Math.floor((s % 86400) / 3600);
  const minutes = Math.floor((s % 3600) / 60);
  document.getElementById("bf-compte").textContent =
    "Fin dans " + jours + " j " + zero(heures) + " h " + zero(minutes) + " min " + zero(s % 60) + " s";
}

majPrixPage();
majCompteARebours();
setInterval(majCompteARebours, 1000);


// ============================================================
// 13) EFFETS "GRANDE MARQUE" : texte qui s'allume, chiffres qui comptent, haut de page qui s'efface
// ============================================================

// a) La phrase-manifeste : chaque mot s'allume quand on descend dans la page.
(function () {
  const texte = document.getElementById("manifeste-texte");
  if (!texte) return;
  const mots = texte.textContent.trim().split(/\s+/);
  texte.textContent = "";
  const spans = mots.map(function (mot) {
    const s = document.createElement("span");
    s.className = "m";
    s.textContent = mot + " ";
    texte.appendChild(s);
    return s;
  });
  if (moinsAnim) { spans.forEach(function (s) { s.classList.add("on"); }); return; }
  function maj() {
    const r = texte.getBoundingClientRect();
    const h = window.innerHeight;
    // 0 quand le texte entre en bas de l'écran, 1 quand il arrive vers le haut
    const p = Math.min(1, Math.max(0, (h * 0.85 - r.top) / (h * 0.55 + r.height * 0.5)));
    const n = Math.round(p * spans.length);
    spans.forEach(function (s, i) { s.classList.toggle("on", i < n); });
  }
  window.addEventListener("scroll", maj, { passive: true });
  window.addEventListener("resize", maj);
  maj();
})();

// b) Les chiffres comptent de 0 jusqu'à leur valeur quand ils apparaissent.
(function () {
  const nombres = document.querySelectorAll("[data-compte]");
  if (!nombres.length) return;
  function compter(el) {
    const cible = Number(el.dataset.compte);
    if (moinsAnim || cible === 0) { el.textContent = cible; return; }
    const debut = performance.now();
    const duree = 1400;
    (function pas(t) {
      const x = Math.min(1, (t - debut) / duree);
      el.textContent = Math.round(cible * (1 - Math.pow(1 - x, 3)));   // ralentit à la fin
      if (x < 1) requestAnimationFrame(pas);
    })(debut);
  }
  if (!("IntersectionObserver" in window)) return;
  const obs = new IntersectionObserver(function (entrees) {
    entrees.forEach(function (e) {
      if (e.isIntersecting) { compter(e.target); obs.unobserve(e.target); }
    });
  }, { threshold: 0.6 });
  nombres.forEach(function (el) { el.textContent = "0"; obs.observe(el); });
})();

// c) Le texte du haut glisse et s'efface doucement quand on commence à descendre.
(function () {
  if (moinsAnim) return;
  const texte = document.querySelector(".heros-texte");
  if (!texte) return;
  let attente = false;
  window.addEventListener("scroll", function () {
    if (attente) return;
    attente = true;
    requestAnimationFrame(function () {
      const y = Math.min(window.scrollY, 600);
      texte.style.transform = "translateY(" + (y * 0.18) + "px)";
      texte.style.opacity = String(1 - y / 900);
      attente = false;
    });
  }, { passive: true });
})();


// 14) EFFET D'ONDE AU CLIC sur les boutons (un rond clair grandit depuis le point cliqué)
document.addEventListener("click", function (e) {
  if (moinsAnim) return;
  const bouton = e.target.closest(".btn");
  if (!bouton) return;
  const r = bouton.getBoundingClientRect();
  const taille = Math.max(r.width, r.height);
  const onde = document.createElement("span");
  onde.className = "onde-clic";
  onde.style.width = onde.style.height = taille + "px";
  onde.style.left = (e.clientX - r.left - taille / 2) + "px";
  onde.style.top = (e.clientY - r.top - taille / 2) + "px";
  if (getComputedStyle(bouton).position === "static") bouton.style.position = "relative";
  bouton.style.overflow = "hidden";
  bouton.appendChild(onde);
  setTimeout(function () { onde.remove(); }, 650);
});


// 15) TÉLÉPHONE QUI S'INCLINE avec la souris (effet 3D)
(function () {
  const scene = document.getElementById("appli-scene");
  if (!scene || moinsAnim || !window.matchMedia("(hover: hover)").matches) return;
  const zone = document.getElementById("appli");
  zone.addEventListener("mousemove", function (e) {
    const r = scene.getBoundingClientRect();
    const x = (e.clientX - (r.left + r.width / 2)) / (window.innerWidth / 2);   // -1 à 1
    const y = (e.clientY - (r.top + r.height / 2)) / (window.innerHeight / 2);
    scene.style.transform = "rotateY(" + (x * 14) + "deg) rotateX(" + (-y * 8) + "deg)";
  });
  zone.addEventListener("mouseleave", function () { scene.style.transform = ""; });
})();

// 16) BOUTONS "MAGNÉTIQUES" du haut de page : ils suivent légèrement la souris
(function () {
  if (moinsAnim || !window.matchMedia("(hover: hover)").matches) return;
  document.querySelectorAll(".heros .btn").forEach(function (bouton) {
    bouton.addEventListener("mousemove", function (e) {
      const r = bouton.getBoundingClientRect();
      const dx = (e.clientX - (r.left + r.width / 2)) * 0.18;
      const dy = (e.clientY - (r.top + r.height / 2)) * 0.28;
      bouton.style.translate = dx + "px " + dy + "px";
    });
    bouton.addEventListener("mouseleave", function () { bouton.style.translate = ""; });
  });
})();


// 17) Les liens "Lui poser une question" ouvrent l'assistant virtuel
document.querySelectorAll(".lien-chat").forEach(function (lien) {
  lien.addEventListener("click", function (e) {
    e.preventDefault();
    if (elChatBouton) elChatBouton.click();
  });
});


// 18) Ligne de confiance sous chaque montre de la page d'accueil
document.querySelectorAll(".produit .produit-infos").forEach(function (infos) {
  const p = document.createElement("p");
  p.className = "produit-confiance";
  p.textContent = "Garantie de 3 mois · Retours sous 14 jours";
  infos.appendChild(p);
});


// 19) PASTILLES DE COULEUR sur les cartes des montres : la photo change quand on choisit une couleur
document.querySelectorAll(".produit").forEach(function (carte) {
  const bouton = carte.querySelector("[data-ajouter]");
  const photo = carte.querySelector(".produit-photo img.photo");
  if (!bouton || !photo || !imageModele[bouton.dataset.ajouter]) return;
  const modele = bouton.dataset.ajouter;
  const bloc = document.createElement("fieldset");
  bloc.className = "offres couleurs-montre";
  bloc.innerHTML = '<legend>Couleur : <strong class="couleur-nom">Bleu</strong></legend><div class="pastilles-couleur">' + htmlPastillesMontre(modele) + "</div>";
  const bas = carte.querySelector(".produit-bas");
  bas.parentNode.insertBefore(bloc, bas);
  // Personnalisation : prénom gravé au dos de la montre (facultatif)
  const grav = document.createElement("div");
  grav.className = "grave-champ";
  grav.innerHTML = '<label for="grave-' + modele + '">Prénom gravé au dos <small>(facultatif, gratuit)</small></label><input type="text" id="grave-' + modele + '" maxlength="10" placeholder="Ex. : Léo" autocomplete="off">';
  bas.parentNode.insertBefore(grav, bas);
  const origine = photo.getAttribute("src");
  const secoursOrigine = photo.dataset.secours;
  bloc.addEventListener("change", function () {
    const choix = bloc.querySelector("input:checked").value;
    bloc.querySelector(".couleur-nom").textContent = nomCouleur(choix);
    changerPhotoEnFondu(photo, choix ? imageCouleur(modele, choix) : origine);
    if (!choix && secoursOrigine) photo.dataset.secours = secoursOrigine;
  });
});


// La photo change de couleur en fondu : l'ancienne s'estompe, la nouvelle se charge, puis réapparaît.
function changerPhotoEnFondu(photo, nouvelleSource) {
  if (moinsAnim) { photo.src = nouvelleSource; return; }
  photo.classList.add("photo-change");
  const suivante = new Image();
  const afficher = function () {
    photo.src = nouvelleSource;
    requestAnimationFrame(function () { photo.classList.remove("photo-change"); });
  };
  suivante.onload = suivante.onerror = afficher;
  setTimeout(function () { suivante.src = nouvelleSource; }, 140);   // laisse finir l'estompage
}

// 21) EFFETS À LA SOURIS : photos qui s'inclinent en 3D, fond du haut qui suit le curseur
(function () {
  if (moinsAnim || !window.matchMedia("(hover: hover)").matches) return;

  // Les photos des montres s'inclinent vers la souris (la carte reste en place)
  document.querySelectorAll(".produit-photo, .fiche-photo, .accessoire-photo").forEach(function (zone) {
    zone.style.transformStyle = "preserve-3d";
    zone.addEventListener("mousemove", function (e) {
      const r = zone.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5;
      const y = (e.clientY - r.top) / r.height - 0.5;
      zone.style.transition = "transform 0.08s ease-out";
      zone.style.transform = "perspective(800px) rotateY(" + (x * 8) + "deg) rotateX(" + (-y * 8) + "deg)";
    });
    zone.addEventListener("mouseleave", function () {
      zone.style.transition = "transform 0.4s ease";
      zone.style.transform = "";
    });
  });

  // Les taches de couleur du haut de page se déplacent doucement avec la souris
  const heros = document.querySelector(".heros");
  if (heros) {
    heros.addEventListener("mousemove", function (e) {
      const r = heros.getBoundingClientRect();
      heros.style.setProperty("--px", ((e.clientX - r.left) / r.width - 0.5).toFixed(3));
      heros.style.setProperty("--py", ((e.clientY - r.top) / r.height - 0.5).toFixed(3));
    });
  }
})();

// 12) INCLINAISON 3D de la montre quand la souris bouge sur sa photo (pédagogique : on calcule un angle à partir de la position)
if (!moinsAnim) {
  document.querySelectorAll(".produit-vedette .produit-photo").forEach(function (zone) {
    const img = zone.querySelector(".photo");
    if (!img) return;
    zone.addEventListener("mousemove", function (e) {
      const r = zone.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5;   // de -0,5 à +0,5
      const y = (e.clientY - r.top) / r.height - 0.5;
      img.style.transform = "perspective(600px) rotateY(" + x * 18 + "deg) rotateX(" + -y * 18 + "deg) scale(1.05)";
    });
    zone.addEventListener("mouseleave", function () { img.style.transform = ""; });
  });
}

// 13) COMPTEUR QUI DÉFILE : les chiffres de la forme data-compte="710" montent de 0 à la valeur quand ils apparaissent
(function () {
  const elements = document.querySelectorAll("[data-compte]");
  if (!elements.length || moinsAnim || !("IntersectionObserver" in window)) return;
  const obs = new IntersectionObserver(function (entrees) {
    entrees.forEach(function (en) {
      if (!en.isIntersecting) return;
      const el = en.target, fin = Number(el.dataset.compte), debut = performance.now();
      obs.unobserve(el);
      (function pas(t) {
        const p = Math.min((t - debut) / 1400, 1);
        el.textContent = Math.round(fin * (1 - Math.pow(1 - p, 3))).toLocaleString("fr-FR");
        if (p < 1) requestAnimationFrame(pas);
      })(debut);
    });
  });
  elements.forEach(function (el) { obs.observe(el); });
})();


// 14) DIAPORAMA DU HAUT : les photos défilent toutes seules (toutes les 4 s), les points permettent de choisir.
// Si le visiteur a demandé « réduire les animations », il n'y a pas de défilement automatique.
(function () {
  const diapo = document.querySelector(".heros-diapo");
  if (!diapo) return;
  const images = diapo.querySelectorAll("img");
  const zonePoints = diapo.querySelector(".diapo-points");
  let courant = 0, minuteur = null;
  function afficher(n) {
    courant = (n + images.length) % images.length;
    images.forEach(function (im, k) { im.classList.toggle("actif", k === courant); });
    zonePoints.querySelectorAll("button").forEach(function (p, k) { p.classList.toggle("actif", k === courant); });
  }
  images.forEach(function (im, k) {
    const p = document.createElement("button");
    p.type = "button";
    p.setAttribute("aria-label", "Photo " + (k + 1));
    p.addEventListener("click", function () { afficher(k); lancer(); });
    zonePoints.appendChild(p);
  });
  function lancer() {
    clearInterval(minuteur);
    if (!moinsAnim) minuteur = setInterval(function () { afficher(courant + 1); }, 4000);
  }
  diapo.addEventListener("mouseenter", function () { clearInterval(minuteur); });
  diapo.addEventListener("mouseleave", lancer);
  afficher(0);
  lancer();
})();


// 25) BARRE D'ACHAT SUR TÉLÉPHONE : une fois la fiche de la montre dépassée, un bouton « Ajouter au panier » reste en bas de l'écran.
(function () {
  const barre = document.getElementById("barre-achat");
  const produit = document.getElementById("produit-horizon");
  const boutonProduit = produit && produit.querySelector("[data-ajouter]");
  if (!barre || !boutonProduit) return;
  const prix = produit.querySelector(".produit-prix");
  const prixBarre = document.getElementById("barre-prix");
  let visible = false;

  function mettreAJour() {
    const depasse = produit.getBoundingClientRect().bottom < 80;   // la fiche est sortie par le haut
    const doitMontrer = depasse && !tiroir.classList.contains("ouvert") && window.matchMedia("(max-width: 800px)").matches;
    if (doitMontrer === visible) return;
    visible = doitMontrer;
    const prixFinal = prix && (prix.querySelector(".prix-promo") || prix);
    if (prixFinal) prixBarre.textContent = prixFinal.textContent.replace(/\s+/g, " ").trim();
    if (visible) { barre.hidden = false; requestAnimationFrame(function () { barre.classList.add("visible"); }); }
    else { barre.classList.remove("visible"); setTimeout(function () { if (!visible) barre.hidden = true; }, moinsAnim ? 0 : 300); }
    document.body.classList.toggle("avec-barre-achat", visible);
  }

  document.getElementById("barre-bouton").addEventListener("click", function () { boutonProduit.click(); });
  window.addEventListener("scroll", mettreAJour, { passive: true });
  window.addEventListener("resize", mettreAJour);
  new MutationObserver(mettreAJour).observe(tiroir, { attributes: true, attributeFilter: ["class"] });
  mettreAJour();
})();


// 26) DÉMO DE LA CARTE : Léo se déplace (souris, doigt ou flèches) et l'alerte se déclenche quand il sort de la zone.
(function () {
  const zone = document.getElementById("demo-zone");
  const leo = document.getElementById("demo-leo");
  const carte = document.getElementById("demo-carte");
  const etat = document.getElementById("demo-etat");
  if (!zone || !leo) return;
  const centre = { x: 110 / 300, y: 85 / 180 };         // centre de la zone, en proportion de la carte
  const rayon = 52 / 300;                                  // rayon de la zone, en proportion de la largeur
  let x = 0.367, y = 0.47;                                 // position de Léo (0 à 1)

  function placer() {
    leo.style.left = (x * 100) + "%";
    leo.style.top = (y * 100) + "%";
    const l = zone.clientWidth, h = zone.clientHeight;
    const dx = (x - centre.x) * l, dy = (y - centre.y) * h;
    const dehors = Math.sqrt(dx * dx + dy * dy) > rayon * l;
    const etaitDehors = carte.classList.contains("dehors");
    carte.classList.toggle("dehors", dehors);
    if (dehors !== etaitDehors) {
      etat.textContent = dehors ? "Alerte : Léo vient de quitter la zone « École »." : "Léo est dans la zone « École ».";
    }
  }
  function deplacer(clientX, clientY) {
    const r = zone.getBoundingClientRect();
    x = Math.min(0.97, Math.max(0.03, (clientX - r.left) / r.width));
    y = Math.min(0.95, Math.max(0.05, (clientY - r.top) / r.height));
    placer();
  }
  leo.addEventListener("pointerdown", function (e) { leo.setPointerCapture(e.pointerId); e.preventDefault(); });
  leo.addEventListener("pointermove", function (e) { if (leo.hasPointerCapture(e.pointerId)) deplacer(e.clientX, e.clientY); });
  leo.addEventListener("keydown", function (e) {
    const pas = 0.04, touches = { ArrowLeft: [-pas, 0], ArrowRight: [pas, 0], ArrowUp: [0, -pas], ArrowDown: [0, pas] };
    if (!touches[e.key]) return;
    e.preventDefault();
    x = Math.min(0.97, Math.max(0.03, x + touches[e.key][0]));
    y = Math.min(0.95, Math.max(0.05, y + touches[e.key][1]));
    placer();
  });
  window.addEventListener("resize", placer);
})();


// 27) RETOUR EN HAUT : le bouton apparaît quand on a bien descendu la page.
(function () {
  const bouton = document.getElementById("haut-page");
  if (!bouton) return;
  window.addEventListener("scroll", function () {
    const montrer = window.scrollY > 900;
    if (montrer && bouton.hidden) bouton.hidden = false;
    requestAnimationFrame(function () { bouton.classList.toggle("visible", montrer); });
  }, { passive: true });
  bouton.addEventListener("click", function () { window.scrollTo({ top: 0, behavior: moinsAnim ? "auto" : "smooth" }); });
})();


// 28) PARTAGER LA BOUTIQUE : le menu de partage du téléphone, sinon on copie le lien.
(function () {
  const bouton = document.getElementById("partager");
  if (!bouton) return;
  bouton.addEventListener("click", function () {
    const donnees = { title: document.title, text: "Kidloc : montre GPS 4G pour enfants", url: location.href.split("#")[0] };
    if (navigator.share) { navigator.share(donnees).catch(function () {}); return; }
    if (navigator.clipboard) {
      navigator.clipboard.writeText(donnees.url).then(function () {
        bouton.textContent = "Lien copié";
        setTimeout(function () { bouton.textContent = "Partager la boutique"; }, 2000);
      }).catch(function () {});
    }
  });
})();


// ============================================================
// 29) ZOOM SUR LES PHOTOS : un clic (ou la loupe) ouvre la photo en grand.
//     Dans la visionneuse : clic = zoom, flèches = photo suivante, Échap = fermer.
// ============================================================
(function () {
  let boite = null, liste = [], pos = 0, dernierFocus = null;

  function creer() {
    boite = document.createElement("div");
    boite.className = "visionneuse";
    boite.id = "visionneuse";
    boite.setAttribute("role", "dialog");
    boite.setAttribute("aria-modal", "true");
    boite.setAttribute("aria-label", "Photo agrandie");
    boite.hidden = true;
    boite.innerHTML =
      '<button type="button" class="vis-bouton vis-fermer" aria-label="Fermer">×</button>' +
      '<button type="button" class="vis-bouton vis-prec" aria-label="Photo précédente">‹</button>' +
      '<button type="button" class="vis-bouton vis-suiv" aria-label="Photo suivante">›</button>' +
      '<div class="vis-cadre"><img alt=""></div>' +
      '<p class="vis-legende" aria-live="polite"></p>';
    document.body.appendChild(boite);
    boite.addEventListener("click", function (e) {
      if (e.target.closest(".vis-fermer") || e.target === boite || e.target.classList.contains("vis-cadre")) fermer();
      else if (e.target.closest(".vis-prec")) aller(pos - 1);
      else if (e.target.closest(".vis-suiv")) aller(pos + 1);
      else if (e.target.tagName === "IMG") basculerZoom(e);
    });
  }

  function aller(i) {
    pos = Math.max(0, Math.min(liste.length - 1, i));
    const cadre = boite.querySelector(".vis-cadre"), img = cadre.querySelector("img");
    boite.classList.remove("zoome");
    img.src = liste[pos].src;
    img.alt = liste[pos].alt;
    cadre.scrollTo(0, 0);
    boite.querySelector(".vis-legende").textContent = (liste[pos].legende ? liste[pos].legende + " · " : "") + (pos + 1) + " / " + liste.length + " · touchez la photo pour zoomer";
    boite.querySelector(".vis-prec").hidden = pos === 0;
    boite.querySelector(".vis-suiv").hidden = pos === liste.length - 1;
  }

  function basculerZoom(e) {
    const cadre = boite.querySelector(".vis-cadre"), img = cadre.querySelector("img");
    if (boite.classList.contains("zoome")) {
      boite.classList.remove("zoome");
      cadre.scrollTo(0, 0);
      return;
    }
    const r = img.getBoundingClientRect();
    const fx = (e.clientX - r.left) / r.width, fy = (e.clientY - r.top) / r.height;
    boite.classList.add("zoome");
    cadre.scrollLeft = fx * img.offsetWidth - cadre.clientWidth / 2;
    cadre.scrollTop = fy * img.offsetHeight - cadre.clientHeight / 2;
  }

  function ouvrir(galerie, rang) {
    if (!boite) creer();
    liste = Array.prototype.map.call(galerie.querySelectorAll(".galerie-slide"), function (sl) {
      const img = sl.querySelector("img"), leg = sl.querySelector(".galerie-legende");
      return { src: img.currentSrc || img.src, alt: img.alt, legende: leg ? leg.textContent : "" };
    });
    if (!liste.length) return;
    dernierFocus = document.activeElement;
    boite.hidden = false;
    document.body.style.overflow = "hidden";
    aller(rang);
    boite.querySelector(".vis-fermer").focus();
  }

  function fermer() {
    if (!boite || boite.hidden) return;
    boite.hidden = true;
    boite.classList.remove("zoome");
    document.body.style.overflow = "";
    if (dernierFocus && dernierFocus.focus) dernierFocus.focus();
  }

  document.addEventListener("click", function (e) {
    const galerie = e.target.closest && e.target.closest(".galerie");
    if (!galerie || e.target.closest(".galerie-fleche, .galerie-point")) return;
    const piste = galerie.querySelector(".galerie-piste");
    if (e.target.closest(".galerie-zoom") || e.target.closest(".galerie-slide img")) {
      ouvrir(galerie, Math.round(piste.scrollLeft / piste.clientWidth));
    }
  });

  document.addEventListener("keydown", function (e) {
    if (!boite || boite.hidden) return;
    if (e.key === "Escape") fermer();
    else if (e.key === "ArrowLeft") aller(pos - 1);
    else if (e.key === "ArrowRight") aller(pos + 1);
    else if (e.key === "Tab") {
      const b = Array.prototype.filter.call(boite.querySelectorAll("button"), function (x) { return !x.hidden; });
      const premier = b[0], dernier = b[b.length - 1];
      if (e.shiftKey && document.activeElement === premier) { e.preventDefault(); dernier.focus(); }
      else if (!e.shiftKey && document.activeElement === dernier) { e.preventDefault(); premier.focus(); }
    }
  });
})();


// ---- Newsletter (démo : rien n'est envoyé) et apparition douce des blocs ----
(function () {
  const f = document.getElementById("newsletter");
  if (f) f.addEventListener("submit", function (e) {
    e.preventDefault();
    document.getElementById("nl-msg").textContent = "Merci ! (démonstration : aucune adresse n'est enregistrée)";
    f.reset();
  });
  const cibles = document.querySelectorAll(".avis-carte, .confiance-carte, .comparatif, .chiffres-grille > div");
  if (!("IntersectionObserver" in window)) return;
  const obs = new IntersectionObserver(function (liste) {
    liste.forEach(function (x) { if (x.isIntersecting) { x.target.classList.add("visible"); obs.unobserve(x.target); } });
  }, { threshold: 0.15 });
  cibles.forEach(function (c) { c.classList.add("revele"); obs.observe(c); });
})();


// ---- Accès caché à l'espace administrateur : 5 clics rapides sur le logo du pied de page, ou Ctrl+Maj+A ----
(function () {
  const logo = document.querySelector(".logo-pied");
  let clics = 0, minuteur;
  if (logo) logo.addEventListener("click", function () {
    clics++; clearTimeout(minuteur);
    minuteur = setTimeout(function () { clics = 0; }, 1500);
    if (clics >= 5) { clics = 0; location.href = "admin.html"; }
  });
  document.addEventListener("keydown", function (e) {
    if (e.ctrlKey && e.shiftKey && (e.key === "A" || e.key === "a")) { e.preventDefault(); location.href = "admin.html"; }
  });
})();
